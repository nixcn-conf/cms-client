# M3 — Events (Design Spec)

Status: **Draft** — 2026-04-14. Third feature milestone (after M1 Foundation, M1.5 Test Infrastructure, M2 Profile). Adds the user-facing events surface: list with tab filter, event detail, and the join flow (simple + KYC).

## Goal

Ship the user-facing events feature: browse all events at `/events` (with an "已加入" tab filter), view event details at `/events/[eventId]`, and join events — either directly (confirm dialog + server action) or via the KYC identity-verification state machine (`prompt → methodSelection → pending → success/failed`).

## Non-goals

- **`/joined-events` route.** The React reference redirects it to `/events`. We skip the route entirely — the "已加入" tab on `/events` covers the use case.
- **Agenda sections.** 活动日程 (public schedule) and 我的议程 (personal agenda / submission dialog) are deferred to M4, when admin-side agenda management also lands.
- **Check-in QR flow.** The "签到" button renders with its correct enabled/disabled state (M3), but the QR dialog is M6. A tooltip or disabled state communicates this to users.
- **Event pagination.** Load `limit=50, offset=0` — sufficient for the foreseeable future. Add URL-param pagination later if the list actually grows.
- **NicknameNeeded dialog.** Present in the React reference's events list but not in scope for M3.
- **Admin event CRUD.** M4.

## Architecture

### Routes

```
src/routes/(app)/
├── events/
│   ├── +page.server.ts       # load: getEventList(offset=0, limit=50)
│   ├── +page.svelte          # tab switcher + EventCard grid
│   └── [eventId]/
│       ├── +page.server.ts   # load: getEventInfo + optional getEventGuide
│       │                     # actions: join, kycSession
│       └── +page.svelte      # event detail + join/KYC dialog
└── kyc-status/
    └── +server.ts            # POST: proxies postKycQuery → {status}
```

The `(app)` group's `+layout.server.ts` already gates anonymous access — no per-route auth check needed.

### Event list load

```ts
// (app)/events/+page.server.ts
export const load = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventList({ client: api, query: { offset: 0, limit: 50 } })
	);
	return { events: result.data?.items ?? [] };
};
```

### Event detail load

```ts
// (app)/events/[eventId]/+page.server.ts
export const load = async (event) => {
	const api = createApiClient(event);
	const eventData = await loadSdk(() =>
		getEventInfo({ client: api, query: { event_id: event.params.eventId } })
	);
	const ev = eventData.data!;

	const descriptionHtml = ev.description
		? marked.parse(Buffer.from(ev.description, 'base64').toString('utf-8'))
		: null;

	let attendanceGuideHtml: string | null = null;
	if (ev.is_joined) {
		const guide = await callSdk(() =>
			getEventGuide({ client: api, query: { event_id: event.params.eventId } })
		);
		if (isOk(guide)) {
			const raw = unwrapOk(guide).data?.attendance_guide;
			attendanceGuideHtml = raw ? marked.parse(Buffer.from(raw, 'base64').toString('utf-8')) : null;
		}
		// guide failure is non-fatal — page still renders without the card
	}

	return { ev, descriptionHtml, attendanceGuideHtml };
};
```

404 on event detail → `loadSdk` throws SvelteKit `error(404, '该活动不存在或已被删除。')`.

### Event detail actions

```ts
export const actions = {
	// Simple join (no KYC)
	join: async (event) => {
		const fd = await event.request.formData();
		const event_id = fd.get('event_id') as string;
		const kyc_id = (fd.get('kyc_id') as string) || undefined;
		const api = createApiClient(event);
		const result = await callSdk(() => postEventJoin({ client: api, body: { event_id, kyc_id } }));
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
		return {};
	},

	// KYC session creation
	kycSession: async (event) => {
		const fd = await event.request.formData();
		const method = fd.get('method') as 'cnrid' | 'passport';
		const identity =
			method === 'cnrid'
				? { type: 'cnrid', name: fd.get('name'), cnrid: fd.get('cnrid') }
				: { type: 'passport', passportId: fd.get('passportId') };

		const api = createApiClient(event);
		const result = await callSdk(() =>
			postKycSession({
				client: api,
				body: {
					type: method,
					identity: btoa(JSON.stringify(identity))
				}
			})
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
		const { status, kyc_id, redirect_uri } = unwrapOk(result).data!;
		return { status, kycId: kyc_id, redirectUri: redirect_uri };
	}
};
```

### KYC status endpoint

```ts
// (app)/kyc-status/+server.ts
export const POST: RequestHandler = async (event) => {
	const fd = await event.request.formData();
	const kyc_id = fd.get('kyc_id') as string;
	const api = createApiClient(event);
	const result = await callSdk(() => postKycQuery({ client: api, body: { kyc_id } }));
	if (isErr(result)) return json({ status: 'failed' });
	return json({ status: unwrapOk(result).data?.status ?? 'failed' });
};
```

Client polls this with `POST /app/kyc-status` (FormData, `kyc_id` field). Auth stays server-side throughout.

### KYC state machine

`src/lib/stores/kyc.svelte.ts` — a Svelte 5 factory function replacing Zustand. Uses a closure over `$state` variables and exposes getters; no class, no `this`. The polling `$effect` lives inside the factory so the component needs no `$effect` block of its own — Svelte ties the effect to the lifecycle of the component that calls `createKycState`.

```ts
import { base } from '$app/paths';
import { deserialize } from '$app/forms';
import { invalidateAll } from '$app/navigation';

type KycStage = 'prompt' | 'methodSelection' | 'pending' | 'success' | 'failed';

export function createKycState(eventId: string) {
	let stage = $state<KycStage>('prompt');
	let kycId = $state<string | null>(null);
	let open = $state(false);

	async function joinWithKyc() {
		const fd = new FormData();
		fd.set('event_id', eventId);
		fd.set('kyc_id', kycId!);
		const res = await fetch(`${base}/events/${eventId}?/join`, { method: 'POST', body: fd });
		const result = deserialize(await res.text());
		stage = result.type === 'success' ? 'success' : 'failed';
		if (result.type === 'success') await invalidateAll();
	}

	$effect(() => {
		if (stage !== 'pending') return;
		let stopped = false;

		(async () => {
			while (!stopped && stage === 'pending') {
				await new Promise((r) => setTimeout(r, 1000));
				if (stopped) return;
				try {
					const fd = new FormData();
					fd.set('kyc_id', kycId!);
					const res = await fetch(`${base}/kyc-status`, { method: 'POST', body: fd });
					const { status } = await res.json();
					if (status === 'success') {
						await joinWithKyc();
						return;
					}
					if (status === 'failed') {
						stage = 'failed';
						return;
					}
					// 'pending' → continue loop
				} catch {
					stage = 'failed';
					return;
				}
			}
		})();

		return () => {
			stopped = true;
		};
	});

	return {
		get stage() {
			return stage;
		},
		set stage(v: KycStage) {
			stage = v;
		},
		get kycId() {
			return kycId;
		},
		set kycId(v: string | null) {
			kycId = v;
		},
		get open() {
			return open;
		},
		setOpen(v: boolean) {
			open = v;
			if (v) {
				stage = 'prompt';
				kycId = null;
			}
		},
		joinWithKyc
	};
}
```

Component usage — `eventId` is baked in at creation time, `joinWithKyc` takes no arguments:

```svelte
<script>
	const { event } = $props();
	const kyc = createKycState(event.event_id);
</script>
```

One instance per component that renders a join dialog (`EventCard` on the list, the detail page). Not a singleton — each mount is isolated. The `use:enhance` kycSession callback calls `await kyc.joinWithKyc()` directly; so does the polling loop inside `createKycState`.

## Schemas

`src/lib/schemas/kyc.ts`:

```ts
export const cnridSchema = z.object({
	method: z.literal('cnrid'),
	name: z.string().trim().min(2, '姓名应至少 2 个字符').max(10, '姓名应不超过 10 个字符'),
	cnrid: z.string().length(18, '身份证号应为 18 位')
});

export const passportSchema = z.object({
	method: z.literal('passport'),
	passportId: z.string().length(9, '护照号应为 9 个字符')
});

export const kycSchema = z.discriminatedUnion('method', [cnridSchema, passportSchema]);
```

Client-side validation only (Zod in `<script>`) — the server action trusts the encoded identity blob, which the backend validates.

## UI components

### `EventCard.svelte`

Props: `event: ServiceEventEventListItems`. Located at `src/lib/components/EventCard.svelte`.

**Visual structure** — three zones separated by a dashed divider before the action row:

1. **Cover image zone** (`aspect-video`, `overflow-hidden`) — image with a `linear-gradient(to top, …/0.96 0%, …/0.3 55%, transparent)` overlay. Text overlaid at the bottom: event name (`font-sans font-semibold text-[0.9375rem] tracking-tight text-white`), date range in mono (`font-mono text-[0.575rem] tracking-widest text-white/55`). Type badge (`Official` / `Party`) pinned `top-2.5 right-2.5` — mono uppercase, `0.575rem`, `border rounded-[--radius-field]`, colored with `--secondary` / `--error` palette. Empty `thumbnail` → gradient placeholder div.

2. **Body zone** (`p-3 flex flex-col gap-2`) — subtitle (`text-[0.75rem] text-base-content/50 line-clamp-2`); status badge row (mono uppercase `0.575rem`, border-only pill, `gap-1.5`): `需要 KYC` (ShieldCheck, warning palette), `已报名` (Ticket, success palette), `进行中` (primary palette).

3. **Action zone** — `border-t border-dashed border-base-300/90 pt-2 flex gap-2`. Two equal-width buttons:

- Not joined → `btn btn-primary` "加入活动" + `btn btn-ghost` "活动详情" link.
- Joined, can check in → `btn btn-primary` "签到" (disabled, M6) + "活动详情".
- Joined, outside date range → disabled "未到签到时间" + "活动详情".
- Joined, checked in → disabled "已签到" + "活动详情".

### Events list page header

```
活动                          ← font-sans font-semibold text-[1.75rem] tracking-tight
EVENTS · BROWSE               ← font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35
```

Separated from the tabs by a `border-b border-base-300/70`.

Tab switcher: `tabs` with underline style — `border-b border-base-300/70`. Active tab: `border-b-2 border-primary text-base-content`. Inactive: `text-base-content/40`. The "已加入" tab carries a mono pill counter (`font-mono text-[0.58rem] bg-primary/12 text-primary border border-primary/28 rounded-full px-1.5`).

### Event detail page layout

Two-column on `lg` (`grid-cols-[1fr_290px]`), single column on mobile. Sidebar card is `sticky top-5`.

**Hero:** `rounded-[--radius-box] overflow-hidden`, `aspect-[16/7]`. Gradient: `linear-gradient(to top, oklch(20% 0.015 253 / 0.97) 0%, oklch(20% 0.015 253 / 0.52) 42%, transparent 100%)`. Title `font-sans font-semibold text-[1.875rem] tracking-tight text-white`, subtitle `text-[0.8125rem] text-white/65`. Badges (same mono pill style as EventCard) shown before the title in the overlay.

Markdown cards (`活动介绍`, `参会指南`) use `prose prose-sm dark:prose-invert max-w-none` — `@tailwindcss/typography` is already installed.

### KYC dialog panels (bits-ui `Dialog.Content max-w-md`)

Mapping from reference to DaisyUI/bits-ui — content identical to React reference:

**`prompt`** — Title "需要身份认证". Body: privacy policy paragraphs + three-item `<ul>` (AES-256 加密 / 仅用于本次活动 / 30 天内销毁). Footer: "下一步" `btn btn-primary`.

**`methodSelection`** — Title "选择身份认证模式". Two option cards (`grid-cols-2 gap-3`): 身份证 (`CreditCard` icon) and 护照 (`BookOpen` icon). Selected card: `border-primary bg-primary/5`. Selecting reveals the relevant form inline. Submit: "开始认证" `btn btn-primary`, disabled until valid and not pristine. The form `action` must be an **absolute path** — `{base}/events/{eventId}?/kycSession` — so it works from both the list page and the detail page. On `use:enhance` return: if `status === 'processing'` → `window.open(redirectUri, '_blank')` + set `kyc.stage = 'pending'`; if `status === 'success'` → call join directly.

**`pending`** — Title "等待身份认证结果". Body "认证页面已打开。正在等待认证服务器回传数据..." + large centered `span.loading.loading-spinner.loading-lg` (replacing React's `HashLoader`). No footer.

**`success`** — Title "成功". Body "已完成身份认证。" + large centered `<Check size={100} />`. Footer: "完成" `btn btn-primary` → close + `invalidateAll()`.

**`failed`** — Title "失败". Body "提交身份认证失败，请重试。" + large centered `<X size={100} />`. No footer — closing dialog resets stage to `prompt`.

### Simple join dialog

Title "加入活动". Body "是否确认要加入活动 {ev.name}？". Footer: `取消` (close, `btn btn-ghost`) + `加入` (`btn btn-primary`, shows `loading-spinner` while submitting). Form `method="POST" action="{base}/events/{eventId}?/join"` (absolute path — works from both list and detail page) with hidden `event_id` input.

## Error handling

- **Event list 500 / network** → `loadSdk` throws; root `+error.svelte` renders generic error.
- **Event detail 404** → `error(404, '该活动不存在或已被删除。')`.
- **Attendance guide failure** → `callSdk` (not `loadSdk`) — failure returns `null`; 参会指南 card simply doesn't render. Non-fatal.
- **`?/join` failure** → `fail(400, { message })` → inline `alert alert-error alert-soft` in join dialog.
- **`?/kycSession` failure** → same; error shown in method-selection form, stage stays at `methodSelection`.
- **`/app/kyc-status` error / network** → polling catch block sets `kyc.stage = 'failed'`.
- **Dialog closed mid-flow** → `$effect` cleanup sets `stopped = true`, loop exits. `setOpen(false)` resets stage to `prompt` for next open.

## Testing

### Unit (Vitest)

- `src/lib/stores/kyc.svelte.test.ts` — state transitions: `prompt → methodSelection`, `methodSelection → pending`, `pending → success`, `pending → failed`; `setOpen(false)` resets stage; `setOpen(true)` always starts at `prompt`.
- `src/lib/schemas/kyc.test.ts` — `cnridSchema` accepts valid / rejects short cnrid / rejects short name; `passportSchema` accepts valid / rejects wrong length; `kycSchema` discriminates correctly.

### E2E (Playwright against mock)

All tests import from `tests/e2e/helpers/fixtures`. Every endpoint overridden inline.

1. **Event list renders** — override `GET /event/list`; assert event names and tab labels visible.
2. **"已加入" tab filter** — list with one joined + one unjoined event; switch tab; assert only joined event visible.
3. **Event detail renders (joined)** — override `GET /event/info` (is_joined: true) + `GET /event/guide`; assert title, badges, attendance guide card.
4. **Simple join success** — detail page (not joined, enable_kyc: false); override `POST /event/join` 200; click "立即加入" → dialog → "加入"; assert "已报名" badge appears.
5. **Simple join error** — override `POST /event/join` 400 `{msg: '活动已满'}`; assert error alert in dialog.
6. **KYC prompt → method selection** — detail page (enable_kyc: true); click "立即加入"; assert "需要身份认证" title; click "下一步"; assert method cards visible.
7. **KYC success path (cnrid)** — fill 身份证 form; override `POST /kyc/session` returning `{status: 'success', kyc_id: 'k1'}`; override `POST /event/join` 200; submit; assert "成功" stage and "已报名" badge after dismiss.
8. **KYC processing → success via polling** — override `POST /kyc/session` returning `{status: 'processing', kyc_id: 'k1', redirect_uri: 'http://example.com'}`; override `POST /kyc/query` returning `{status: 'success'}` (the mock intercepts the backend call that `+server.ts` makes, not the SvelteKit route itself); override `POST /event/join` 200; assert "等待身份认证结果" stage then "成功".
9. **KYC failed** — override `POST /kyc/query` returning `{status: 'failed'}`; assert "失败" stage.

## New packages

- `dayjs` — date formatting in `EventCard` and event detail.
- `marked` + `@types/marked` — server-side base64 markdown → HTML.

`@tailwindcss/typography` is already installed (confirmed in `package.json`).

## Deliverables

1. `pnpm add dayjs marked` + `pnpm add -D @types/marked`.
2. `src/lib/schemas/kyc.ts` + `src/lib/schemas/kyc.test.ts`.
3. `src/lib/stores/kyc.svelte.ts` (`createKycState` factory function) + `src/lib/stores/kyc.svelte.test.ts`.
4. `src/lib/components/EventCard.svelte`.
5. `src/routes/(app)/events/+page.server.ts` + `+page.svelte`.
6. `src/routes/(app)/events/[eventId]/+page.server.ts` (load + `join` + `kycSession` actions) + `+page.svelte` (detail layout + both dialogs).
7. `src/routes/(app)/kyc-status/+server.ts` (POST proxy for `postKycQuery`).
8. `tests/e2e/events.spec.ts` — nine E2E tests.
9. `docs/superpowers/overview.md` — flip M3 status to ✅ shipped, link spec + plan.

## Attention points

- **`marked.parse()` returns `string | Promise<string>`** in marked v5+. Call with `{ async: false }` option or use `marked.parseInline` for inline-only content to get a synchronous string. Alternatively pin to marked v4 API (`marked(src)` is synchronous). Check the installed version and adapt accordingly.
- **base64 decode on the server** uses `Buffer.from(raw, 'base64').toString('utf-8')` (Node.js built-in). Do not use `atob` — it's browser-only and not available in SvelteKit server code.
- **`btoa` for KYC identity encoding** in `?/kycSession` action: Node 16+ has `btoa` globally, but prefer `Buffer.from(JSON.stringify(identity)).toString('base64')` for consistency with the decode side.
- **KYC polling cleanup is critical.** If the user closes the dialog mid-poll, the `$effect` cleanup must stop the loop. Verify the `stopped` flag is checked after every `await` in the loop.
- **`invalidateAll()` after successful join** re-runs the event detail load, which calls `getEventInfo` again and may also call `getEventGuide` (since `is_joined` is now true). Register both overrides in the relevant E2E tests.
- **`window.open` in KYC processing** may be blocked by popup blockers. The reference opens it unconditionally; we mirror that. No fallback needed for M3.
- **`?/join` is called both from the simple join dialog and programmatically from `joinWithKyc`** in the KYC flow. The hidden `event_id` input must be present in both call paths. In the programmatic path, append `event_id` to the FormData manually.
- **Join/KYC dialog appears on both the list and detail pages.** `EventCard` on `/events` also has "加入活动" — so form actions must use absolute paths (`{base}/events/{eventId}?/join`, `{base}/events/{eventId}?/kycSession`) rather than relative `?/action` syntax, which would resolve to the current page's actions. The `?/join` and `?/kycSession` actions live on `events/[eventId]/+page.server.ts`; absolute paths make them reachable from `/events` too. `invalidateAll()` after a list-page join re-fetches `getEventList` and the card updates in place.
- **Tab filter is client-only `$state`** — `is_joined` comes from the server-loaded list. If the user joins an event (action → `invalidateAll()`), the fresh load re-fetches the list and the filter state resets to `'all'`. This is expected behavior.
- **`prose dark:prose-invert`** requires `@tailwindcss/typography` to be wired into the Tailwind config. Verify it's listed in the `plugins` array in `tailwind.config.ts` (or equivalent DaisyUI 5 config location) — it's in `package.json` but may not be activated.
- **Event type badge** — the React reference uses `'official'` / `'party'` strings from `event.type`. Map: `official` → DaisyUI `badge-secondary`-equivalent; `party` → `badge-error`-equivalent (matching the React `destructive` variant).

## Design rationale

**Why tab filter instead of a separate `/joined-events` route?** The React reference redirects `joined-events` to `/events` — the join status is a view filter, not a fundamentally different page. A tab on `/events` is simpler (one route, one load) and matches user mental models better (the joined events are a subset of all events, not a separate list).

**Why server actions for `join` and `kycSession`, `+server.ts` for polling?** Server actions fit user-initiated form submissions — `use:enhance` integrates cleanly, SvelteKit handles invalidation. The polling loop is a background programmatic operation: it runs silently, is not triggered by a form submit, and needs plain JSON back (not SvelteKit's ActionResult format). A `+server.ts` endpoint returns clean JSON and avoids the `deserialize` dance in a tight loop.

**Why non-fatal attendance guide failure?** The guide requires `is_joined: true` and a separate API call. A transient failure shouldn't block the whole event detail page — the cover, description, and join action are the primary content. Silently omitting the guide card on failure is the right UX.

**Why no pagination?** Offset pagination adds URL param complexity and a second server load for little gain. A community events platform at this scale will not exceed 50 events meaningfully. Re-evaluate when it becomes a real constraint.
