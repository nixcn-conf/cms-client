# M4 — Admin Events (Design Spec)

Status: **Draft** — 2026-04-15. Fourth feature milestone (after M1 Foundation, M1.5 Test Infrastructure, M2 Profile, M3 Events). Adds the admin-facing events surface: list, create/edit/delete, and the event-detail subpages (agenda CRUD + DnD, attendance table, stats cards).

## Goal

Ship the admin events feature for users at permission level Lv30 (`PARTY_EVENT_HOLDER`) and above. Admins manage their own events (Lv30) or all events (Lv40 `OFFICIAL_ADMIN`) at `/admin/events`. Each event gets four subpages — edit, agenda, attendance, stats — navigated by a hybrid tab bar (DaisyUI tabs visually, real sub-routes under the hood). Introduces `bytemd` as a markdown editor for event descriptions and `svelte-dnd-action` for agenda reordering.

## Non-goals

- **Check-in QR flow.** The attendance subpage lists attendees but does not trigger check-in. That is M6.
- **Agenda public schedule (user-facing).** The `/events/[eventId]` detail page's agenda display is deferred — M4 ships the admin-side agenda management only.
- **User / permissions admin.** `/admin/users` and permission-level editing are M5.
- **Global stats dashboard.** `/admin/stats` with charts is M5. M4 ships per-event stat cards only — no charting library yet.
- **Avatar upload.** Out of scope project-wide for now.
- **Pagination on the admin event list.** The same `limit=50, offset=0` strategy from M3 applies. Add pagination if the list actually grows.
- **Soft-delete / archive.** Delete is permanent (`deleteEventDelete`). No recovery UI.

## Architecture

### Route group structure

```
src/routes/(app)/
├── (admin)/                              ← new route group
│   ├── +layout.server.ts                ← Lv30+ permission gate
│   └── events/
│       ├── +page.server.ts              ← load: getEventList (own or all)
│       ├── +page.svelte                 ← admin event list
│       ├── new/
│       │   ├── +page.server.ts          ← action: ?/create → postEventCreate
│       │   └── +page.svelte             ← event form (create mode)
│       └── [eventId]/
│           ├── +layout.server.ts        ← load: getEventInfo (shared)
│           ├── +layout.svelte           ← tab bar: 编辑 / 议程 / 出席 / 统计
│           ├── +page.server.ts          ← actions: ?/update, ?/delete
│           ├── +page.svelte             ← edit tab (event form, edit mode)
│           ├── agenda/
│           │   ├── +page.server.ts      ← load: getAgendaList; actions: ?/create, ?/update, ?/delete, ?/reorder
│           │   └── +page.svelte         ← DnD list + inline edit dialogs
│           ├── attendance/
│           │   ├── +page.server.ts      ← load: getEventAttendance
│           │   └── +page.svelte         ← attendee table (read-only)
│           └── stats/
│               ├── +page.server.ts      ← load: getEventStats
│               └── +page.svelte         ← four stat cards (read-only)
└── events/ ...                          ← user-facing (unchanged)
```

The outer `(app)/+layout.server.ts` already gates unauthenticated access. The `(admin)` layout adds a second layer — Lv30+ only.

### Permission gate

```ts
// (app)/(admin)/+layout.server.ts
import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user || locals.user.permission_level < 30) {
		error(403, '权限不足');
	}
};
```

All routes under `(admin)/` inherit this check. No per-route duplication.

### Admin event list load

```ts
// (app)/(admin)/events/+page.server.ts
export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventList({ client: api, query: { offset: 0, limit: 50 } })
	);
	// Lv30 sees only own events; Lv40 sees all.
	// Ownership filtering is done by the backend based on the access token —
	// no client-side filtering needed.
	return { events: result.data?.items ?? [] };
};
```

The backend returns only the caller's own events for Lv30 holders. Lv40 admins receive the full list. The client renders whatever the server returns.

### Event detail shared load

```ts
// (app)/(admin)/events/[eventId]/+layout.server.ts
export const load: LayoutServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventInfo({ client: api, query: { event_id: event.params.eventId } })
	);
	// Decode markdown fields for the edit form
	const ev = result.data!;
	const description = ev.description ? Buffer.from(ev.description, 'base64').toString('utf-8') : '';
	const attendanceGuide = ev.attendance_guide
		? Buffer.from(ev.attendance_guide, 'base64').toString('utf-8')
		: '';
	return { ev, description, attendanceGuide };
};
```

All four subpages receive `ev`, `description`, and `attendanceGuide` from the layout load. The edit tab uses `description`/`attendanceGuide` to seed bytemd; the other tabs ignore them.

### Event create/update actions

```ts
// new/+page.server.ts — create action
export const actions = {
	create: async (event) => {
		const form = await superValidate(event.request, zod(eventSchema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		const body = encodeEventBody(form.data);

		// Lv30 cannot set type='official'; enforce server-side
		if (event.locals.user!.permission_level < 40) {
			body.type = 'party';
		}

		const result = await callSdk(() => postEventCreate({ client: api, body }));
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);

		const newId = unwrapOk(result).data!.event_id;
		redirect(303, `/app/admin/events/${newId}`);
	}
};

// [eventId]/+page.server.ts — update + delete actions
export const actions = {
	update: async (event) => {
		const form = await superValidate(event.request, zod(eventSchema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		const encoded = encodeEventBody(form.data);
		const body = {
			event_id: event.params.eventId,
			...encoded,
			// Lv30 cannot change event type — strip the field entirely
			...(event.locals.user!.permission_level < 40 ? { type: undefined } : {})
		};

		const result = await callSdk(() => patchEventUpdate({ client: api, body }));
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	delete: async (event) => {
		const api = createApiClient(event);
		const result = await callSdk(() =>
			deleteEventDelete({ client: api, body: { event_id: event.params.eventId } })
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
		redirect(303, '/app/admin/events');
	}
};
```

`encodeEventBody` is a small helper that maps the Zod camelCase schema to the API's snake_case fields and base64-encodes markdown content:

```ts
function encodeEventBody(data: EventFormData) {
	return {
		name: data.name,
		subtitle: data.subtitle,
		start_time: data.start_time,
		end_time: data.end_time,
		quota: data.quota,
		type: data.type,
		enable_kyc: data.enable_kyc,
		is_agenda_published: data.is_agenda_published,
		thumbnail: data.thumbnail || undefined,
		description: data.description ? Buffer.from(data.description).toString('base64') : undefined,
		attendance_guide: data.attendanceGuide
			? Buffer.from(data.attendanceGuide).toString('base64')
			: undefined
	};
}
```

### Agenda actions

```ts
// agenda/+page.server.ts
export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getAgendaList({ client: api, query: { event_id: event.params.eventId } })
	);
	return { items: result.data?.items ?? [] };
};

export const actions = {
	// Create: validate agendaItemSchema → postAgendaSubmit({ event_id, ...fields })
	// On error: setError(form, '', message). On success: return { form } (page invalidates).
	create: async (event) => {
		const form = await superValidate(event.request, zod(agendaItemSchema));
		if (!form.valid) return fail(400, { form });
		const api = createApiClient(event);
		const result = await callSdk(() =>
			postAgendaSubmit({ client: api, body: { event_id: event.params.eventId, ...form.data } })
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	// Update: validate agendaItemSchema → patchAgendaUpdate({ agenda_id, ...fields })
	// agenda_id comes from a hidden input in the edit dialog form.
	update: async (event) => {
		const fd = await event.request.formData();
		const agenda_id = fd.get('agenda_id') as string;
		const form = await superValidate(fd, zod(agendaItemSchema));
		if (!form.valid) return fail(400, { form });
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaUpdate({ client: api, body: { agenda_id, ...form.data } })
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	// Delete: read agenda_id from formData → see attention point re: delete endpoint.
	delete: async (event) => {
		const fd = await event.request.formData();
		const agenda_id = fd.get('agenda_id') as string;
		const api = createApiClient(event);
		// If no deleteAgendaItem endpoint exists, use patchAgendaUpdate with a deletion flag.
		// Verify against SDK types at implementation time.
		const result = await callSdk(() =>
			patchAgendaUpdate({ client: api, body: { agenda_id, deleted: true } })
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
	},

	reorder: async (event) => {
		// read JSON ids array from formData → patchAgendaSchedule
		const fd = await event.request.formData();
		const items = JSON.parse(fd.get('items') as string);
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaSchedule({ client: api, body: { event_id: event.params.eventId, items } })
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
	}
};
```

DnD drop on the client triggers `?/reorder` immediately. The `$state` array is updated optimistically; on error the page invalidates and reverts.

## Schemas

`src/lib/schemas/events.ts`:

```ts
export const eventSchema = z
	.object({
		name: z.string().min(1, '请填写活动名称'),
		subtitle: z.string().min(1, '请填写副标题'),
		start_time: z.string().datetime('请选择有效的开始时间'),
		end_time: z.string().datetime('请选择有效的结束时间'),
		quota: z.coerce.number().int().positive().optional(),
		type: z.enum(['official', 'party']),
		enable_kyc: z.boolean().default(false),
		is_agenda_published: z.boolean().default(false),
		thumbnail: z.string().url('请输入有效的图片 URL').optional().or(z.literal('')),
		description: z.string().optional(),
		attendanceGuide: z.string().optional()
	})
	.refine((d) => new Date(d.end_time) > new Date(d.start_time), {
		message: '结束时间必须晚于开始时间',
		path: ['end_time']
	});

export type EventFormData = z.infer<typeof eventSchema>;
```

`src/lib/schemas/agenda.ts`:

```ts
export const agendaItemSchema = z.object({
	title: z.string().min(1, '请填写议程标题'),
	description: z.string().optional(),
	start_time: z.string().datetime().optional(),
	end_time: z.string().datetime().optional(),
	is_published: z.boolean().default(false)
});
```

## UI components

### Sidebar nav addition

`(app)/+layout.svelte` renders the admin nav item conditionally:

```svelte
{#if data.user.permission_level >= 30}
	<li>
		<a href="{base}/admin/events" class="...">
			<Settings class="size-4" />
			<span class="is-drawer-close:hidden is-drawer-open:inline">管理活动</span>
		</a>
	</li>
{/if}
```

Placed below a `<li class="divider">` after the user-facing nav items.

### Event form component (`src/lib/components/EventForm.svelte`)

Shared between new and edit. Props: `form` (superforms data), `isEdit: boolean`, `userLevel: number`.

Visual sections:

**基本信息**: name, subtitle (DaisyUI `<label class="input">` pattern), start/end time (side by side), quota + type radio (side by side). `type` radio is disabled when `userLevel < 40`.

**设置**: enable_kyc checkbox, is_agenda_published checkbox, thumbnail URL input.

**内容**: two bytemd editors — 描述 and 参会指南. Each bound to a `$state` string; a hidden `<input type="hidden">` syncs the value into superforms.

**Action row**: "保存" `btn btn-primary btn-block` (shows `loading-spinner` while submitting). In edit mode: "删除活动" `btn btn-error btn-outline` at right, opens a bits-ui confirm dialog before firing `?/delete`.

### MarkdownEditor component

`src/lib/components/MarkdownEditor.svelte` — a plain textarea with an edit/preview tab switcher. `marked` (already installed from M3) renders the preview. The textarea always renders in the DOM (CSS-hidden on preview tab) so the form field is always present on submit. Uses `$bindable` for two-way binding.

```svelte
<script lang="ts">
	import { marked } from 'marked';

	let { value = $bindable(''), name, placeholder = '支持 Markdown 格式' } = $props();
	let tab = $state<'edit' | 'preview'>('edit');
	const preview = $derived(marked.parse(value, { async: false }) as string);
</script>

<!-- tab switcher, textarea (always in DOM), preview div -->
```

Parent usage in EventForm: `<MarkdownEditor name="description" bind:value={description} />`

### Admin event list page

Header matches M3 events list style:

```
管理活动                             ← font-sans font-semibold text-[1.75rem]
ADMIN · EVENTS                      ← font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35
```

Event rows as `card card-border` with: thumbnail thumbnail, name, subtitle, date range, type badge, join_count / quota. Action buttons: "编辑" (links to edit tab) and a delete shortcut (confirm dialog before firing). "新建活动" `btn btn-primary` in the header area.

### Event detail tab bar (`[eventId]/+layout.svelte`)

```svelte
<div role="tablist" class="tabs-border tabs">
	<a
		href="{base}/admin/events/{eventId}"
		role="tab"
		class="tab {isActive('edit') ? 'tab-active' : ''}">编辑</a
	>
	<a
		href="{base}/admin/events/{eventId}/agenda"
		role="tab"
		class="tab {isActive('agenda') ? 'tab-active' : ''}">议程</a
	>
	<a
		href="{base}/admin/events/{eventId}/attendance"
		role="tab"
		class="tab {isActive('attendance') ? 'tab-active' : ''}">出席</a
	>
	<a
		href="{base}/admin/events/{eventId}/stats"
		role="tab"
		class="tab {isActive('stats') ? 'tab-active' : ''}">统计</a
	>
</div>
<slot />
```

`isActive` compares `$page.url.pathname` to the tab's route segment.

### Agenda page

DnD list powered by `svelte-dnd-action`:

```svelte
<script>
	import { dndzone } from 'svelte-dnd-action';
	let items = $state(data.items);

	function handleDnd(e: CustomEvent) {
		items = e.detail.items;
	}

	async function handleDrop(e: CustomEvent) {
		items = e.detail.items;
		// POST ?/reorder with new order
		const fd = new FormData();
		fd.set('items', JSON.stringify(items.map((i) => i.agenda_id)));
		await fetch('?/reorder', { method: 'POST', body: fd });
	}
</script>

<ul use:dndzone={{ items }} on:consider={handleDnd} on:finalize={handleDrop}>
	{#each items as item (item.agenda_id)}
		<li>...</li>
	{/each}
</ul>
```

Each row shows: drag handle, title, time slot, status badge (已发布 / 待审核), edit icon, delete icon. Edit and create use bits-ui Dialog + `agendaItemSchema` superforms — same pattern as M3's KYC dialog.

### Attendance page

Plain `<table>` with columns: 用户名 (monospace), 报名时间, KYC (✓/✗), 签到 (✓/—). Header shows count summary badge. No pagination, no actions — read-only.

### Stats page

Four `stat` DaisyUI cards in a `grid-cols-2` grid: 已报名 (blue), KYC 通过率 (teal), 已签到 (orange), 议程提交 (purple). Each card: large number, label below. A small footer note: "最后更新：加载时 · 刷新页面获取最新数据".

## Error handling

- **Lv29 user hits any `/admin/...` route** → `(admin)/+layout.server.ts` throws `error(403)`; root `+error.svelte` renders.
- **Event not found** → `loadSdk` in layout throws `error(404, '该活动不存在或已被删除。')`.
- **Create/update failure** → `setError(form, '', message)` → inline `alert alert-error alert-soft` at form top.
- **Delete failure** → `fail(400, { message })` → inline alert in confirm dialog.
- **Agenda action failure** → `fail(400, { message })` → alert in the agenda dialog.
- **DnD reorder failure** → `invalidateAll()` after fetch error reverts to server state.
- **Attendance / stats load failure** → `loadSdk` throws; error page renders for that subpage only (tab bar stays visible via layout).

## Testing

### Unit (Vitest)

- `src/lib/schemas/events.test.ts` — valid payload passes; `end_time ≤ start_time` fails with path `['end_time']`; empty name fails; `thumbnail` accepts empty string and valid URL, rejects garbage.
- `src/lib/schemas/agenda.test.ts` — title required; optional fields pass when absent.

### E2E (Playwright against mock)

All tests use the `loggedInUser` fixture (Lv30 by default) unless noted. A `superAdminUser` fixture (Lv40) is added in `tests/e2e/helpers/fixtures.ts`.

1. **Permission gate (Lv29)** — `GET /user/info` returns `permission_level: 29`; navigate to `/admin/events`; assert 403 error page.
2. **Admin list (Lv30, own events)** — `GET /event/list` returns two events owned by current user; assert both visible, "新建活动" button visible.
3. **Admin list (Lv40, all events)** — superAdminUser; `GET /event/list` returns events from multiple owners; assert all visible.
4. **Create event** — `POST /event/create` returns `{ event_id: 'new1' }`; fill form, submit; assert redirect to edit tab.
5. **Edit event** — `GET /event/info`, `PATCH /event/update` 200; mutate name, save; assert success (no error alert, form repopulates).
6. **Delete event** — `DELETE /event/delete` 200; click delete, confirm dialog, confirm; assert redirect to list.
7. **Agenda list renders** — `GET /agenda/list` returns three items; assert all visible with drag handles.
8. **Agenda create item** — `POST /agenda/submit` 200; open create dialog, fill title, save; assert new item in list.
9. **Agenda edit item** — `PATCH /agenda/update` 200; click edit on first item, change title, save; assert updated title.
10. **Agenda reorder** — `PATCH /agenda/schedule` 200; simulate drag (trigger finalize event); assert reorder action called with new order.
11. **Attendance tab** — `GET /event/attendance` returns 3 rows; assert table rows visible, check-in indicators correct.
12. **Stats tab** — `GET /event/stats` returns counts; assert four stat cards show correct numbers.

## New packages

- `svelte-dnd-action` — flip-based drag-and-drop for Svelte.
- `marked` — already installed from M3; no new install needed for markdown preview.

No charting library (deferred to M5).

## Deliverables

1. `pnpm add svelte-dnd-action` (`marked` already installed).
2. `src/lib/schemas/events.ts` + `events.test.ts`.
3. `src/lib/schemas/agenda.ts` + `agenda.test.ts`.
4. `src/routes/(app)/(admin)/+layout.server.ts` (Lv30+ gate).
5. `src/routes/(app)/(admin)/events/+page.server.ts` + `+page.svelte` (admin list).
6. `src/routes/(app)/(admin)/events/new/+page.server.ts` + `+page.svelte` (create form).
7. `src/routes/(app)/(admin)/events/[eventId]/+layout.server.ts` + `+layout.svelte` (shared load + tab bar).
8. `src/routes/(app)/(admin)/events/[eventId]/+page.server.ts` + `+page.svelte` (edit tab).
9. `src/routes/(app)/(admin)/events/[eventId]/agenda/+page.server.ts` + `+page.svelte`.
10. `src/routes/(app)/(admin)/events/[eventId]/attendance/+page.server.ts` + `+page.svelte`.
11. `src/routes/(app)/(admin)/events/[eventId]/stats/+page.server.ts` + `+page.svelte`.
12. `src/lib/components/EventForm.svelte` (shared form component).
13. Update `(app)/+layout.svelte` — add admin nav item (Lv30+ conditional).
14. `tests/e2e/admin-events.spec.ts` — 12 E2E tests.
15. Update `tests/e2e/helpers/fixtures.ts` — add `superAdminUser` fixture (Lv40).
16. `docs/superpowers/overview.md` — flip M4 status to ✅ shipped, link spec + plan.

## Attention points

- **`marked.parse` return type.** In marked v5+, `marked.parse(src, { async: false })` returns `string` synchronously. Cast with `as string` to satisfy TypeScript. Do not call without the `{ async: false }` option or the return type becomes `string | Promise<string>`.
- **`patchAgendaSchedule` body shape.** The SDK types are the authoritative source. Check whether the endpoint expects `{ event_id, items: [{ agenda_id, start_time?, end_time? }] }` or a flat ordered array. Adapt `?/reorder` accordingly.
- **Agenda delete endpoint.** There is no `deleteAgendaItem` in the generated SDK. Verify whether `patchAgendaUpdate` accepts a `deleted: true` flag or whether there is an unlisted delete endpoint. If neither exists, hide the delete UI in the UI and note it as a backend gap.
- **`encodeEventBody` helper location.** Place it in `src/lib/server/events.ts` (server-only, uses `Buffer`) — not in a `.svelte` file or shared lib. Import from both `new/+page.server.ts` and `[eventId]/+page.server.ts`.
- **Lv30 `type` enforcement is server-side only.** The `type` radio is disabled in the UI for Lv30 users, but the server action must also strip or override `type` — UI-only guards are not security controls.
- **Tab active state detection.** `$page.url.pathname` for the edit tab is `/app/admin/events/[id]` (no trailing segment), while the other tabs have `/agenda`, `/attendance`, `/stats` suffixes. Use `endsWith` or an exact match helper — don't use `includes` (it would match the edit tab for all sub-routes).
- **Shared layout load re-runs on subpage navigation.** `getEventInfo` fires on every tab switch unless the layout is above the tab-level URL changes. SvelteKit only re-runs layout loads when their URL segment changes — so the `[eventId]` layout load runs once per eventId, not per tab. This is the intended behavior.
- **`svelte-dnd-action` Svelte 5.** Check the package's changelog for Svelte 5 support. If not yet compatible, use the `consider`/`finalize` event API on a plain `<ul>` with pointer-event listeners as a fallback.
- **`is_agenda_published` toggle.** When the admin publishes the agenda (`is_agenda_published: true`), the user-facing `/events/[eventId]` should reflect the change. M3's detail page already reads `is_agenda_published` from `getEventInfo` — the user just needs to reload. No real-time update needed.
- **`attendanceGuide` casing.** The API field is `attendance_guide` (snake_case); the Zod schema key uses camelCase `attendanceGuide` for superforms compatibility. The `encodeEventBody` helper maps `attendanceGuide → attendance_guide` before the API call.
- **`base` in admin tab links.** Use `base` from `$app/paths` in all `href` attributes — the app is mounted at `/app/`. Direct string concatenation is fine in server-side `redirect()` calls.

## Design rationale

**Why a nested `(admin)` route group instead of per-route guards?** A single permission check in `(admin)/+layout.server.ts` covers every admin route with one line of code. Per-route checks multiply with every new admin page and are easy to forget. The SvelteKit route group mechanism is the right abstraction here.

**Why hybrid tabs (real sub-routes) instead of query-param tabs?** Sub-routes give each tab a bookmarkable, shareable URL. They also let SvelteKit load only the data each tab needs — the attendance table doesn't load when the admin is on the stats tab. Query-param tabs load all data upfront or require client-side conditional fetching, both of which are worse.

**Why shared load in `[eventId]/+layout.server.ts` instead of each tab loading its own event info?** The edit tab and all read-only tabs need the event name (for the page title and breadcrumb). Loading it once in the layout and passing it down avoids duplicate `getEventInfo` calls on every tab switch. Each tab's `+page.server.ts` only loads the data specific to that tab.

**Why bytemd over a simple textarea + preview toggle?** Admins writing event descriptions need formatting confidence — a split-pane editor with live preview reduces errors and back-and-forth. The textarea + toggle approach was the conservative option, but given that description quality matters for user-facing events, the better editor is worth one dependency.

**Why no charting on the stats page?** `getEventStats` returns four scalars. Bar or donut charts would add a charting library (`layerchart`, `d3`, etc.) for four numbers. The same library will be needed for M5's global dashboard — deferring to M5 keeps M4 focused and lets the charting decision be made with more context about what M5 actually needs.

**Why `encodeEventBody` as a server-side helper?** Base64 encoding with `Buffer` is Node-only. Keeping the encode/decode logic in `$lib/server/` prevents accidental use in client code and makes it easy to test in isolation.
