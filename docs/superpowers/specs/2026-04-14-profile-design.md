# M2 — Profile (Design Spec)

Status: **Draft** — 2026-04-14. Second feature milestone (after M1 Foundation + M1.5 Test Infrastructure). Adds the `/profile` (own) and `/profile/[userId]` (other) routes — the first user-facing CRUD surface in the rewrite.

## Goal

Ship the user profile feature: view + edit own profile at `/profile`, view (only) any other user's profile at `/profile/[userId]`. Everyone — including admins — uses the same view-only mode for other users; admin profile-editing is explicitly out of scope for the entire rewrite (the React reference's `patchUserUpdateByUserId` is not being ported).

## Non-goals

- **Admin cross-edit.** No route or component calls `patchUserUpdateByUserId`. M5's admin scope is limited to permission-level changes via a different endpoint.
- **Bio editing.** The `bio` field exists on the SDK type but is markdown-encoded; deferred to **M4** along with the markdown editor library decision (`bytemd` / `marked` candidates).
- **Avatar upload.** URL input only — backend has no upload endpoint, the React reference also uses URL input.
- **DiceBear / generated avatar fallback.** Initial-letter `avatar-placeholder` (matching the M1 navbar) is sufficient.
- **Permission badge color encoding.** A single `badge-soft badge-primary` for everyone; we don't tier the badge color per level.
- **Social links.** Backend doesn't expose them.

## Architecture

### Routes

```
src/routes/(app)/profile/
├── +page.server.ts         # redirect-only: /profile → /profile/<own_user_id>
├── [userId]/
│   ├── +page.server.ts     # the real profile page — load + update action
│   └── +page.svelte        # renders ProfileCard; edit surface gated by isSelf
```

`/profile/[userId]` is the single canonical URL for every profile — own and other. The bare `/profile` route only exists as a convenience redirect so the nav entry can stay short and id-free. Matches the copy-link output (clicking your own copy-link opens the same URL you already see in the address bar when viewing your profile).

The `(app)` route group already gates anonymous access (M1 redirects to `/authorize`). `secondaryNav` in `src/lib/nav.ts` keeps `/profile` as its target — the entry stays stable regardless of who's logged in; the redirect handles the per-user resolution.

### Shared component

`src/lib/components/ProfileCard.svelte` takes `{ user, editable, form? }`:

- Renders the avatar, name block, permission badge.
- View mode: meta rows (email / username / public-flag) + edit button when `editable`.
- Edit mode (only when `editable`): superforms-bound form with field inputs, cancel + save.

Internal `$state mode: 'view' | 'edit'`. Cancel is client-only — flips `mode` back, no server roundtrip. When `editable` is false (viewing another user's id), the component never renders the edit button and the `form` prop is not passed.

### Schema + helpers

`src/lib/schemas/profile.ts`:

```ts
export const profileSchema = z.object({
	username: z
		.string()
		.trim()
		.min(3, '用户名至少 3 个字符')
		.max(32, '用户名最长 32 个字符')
		.regex(/^[a-zA-Z0-9_]+$/, '用户名只能包含字母、数字和下划线'),
	nickname: z.string().trim().max(64).optional(),
	subtitle: z.string().trim().max(128).optional(),
	avatar: z
		.string()
		.trim()
		.max(512)
		.regex(/^(https?:\/\/|$)/, '头像必须是 http(s) 链接')
		.optional(),
	allowPublic: z.boolean().default(false)
});
```

`username` is required (always present on the user record) — client-side rules are reasonable defaults; the backend's actual constraints (real min/max, allowed chars, reserved names) override at submit time and surface as field-level errors.

camelCase on the client; the action layer maps `allowPublic` → `allow_public` when calling `patchUserUpdate`. The backend's `ServiceUserUserInfoUpdateData` is fully snake_case with all fields optional (verified at `src/lib/api/types.gen.ts:301`).

`src/lib/permissions.ts` exports `permissionLabel(level: number): string` with the mapping ported from `~/Projects/cms-client/src/lib/permissions.ts`:

| Level | Label        |
| ----- | ------------ |
| 0     | 封禁         |
| 5     | 受限         |
| 10    | 普通用户     |
| 15    | 开发者       |
| 20    | 签到管理员   |
| 30    | 社区活动主办 |
| 40    | 官方管理员   |
| 50    | 系统管理员   |

Unknown levels fall back to `Lv{n}`.

### Data flow

**Bare redirect `/profile/+page.server.ts`:**

```ts
import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';

export const load = (event) => {
	const userId = event.locals.user?.user_id;
	if (!userId) redirect(302, resolve('/authorize')); // belt-and-suspenders; the (app) guard handles this first
	redirect(302, resolve('/profile/[userId]', { userId }));
};
```

No `+page.svelte` for this route — the load function always redirects.

**Canonical route `/profile/[userId]/+page.server.ts`:**

```ts
const isSelf = params.userId === event.locals.user?.user_id;
const api = createApiClient(event);

const sdkCall = isSelf
	? () => getUserInfo({ client: api })
	: () => getUserInfoByUserId({ client: api, path: { userId: params.userId } });

const res = await loadSdk(sdkCall);
const user = res.data;

const form = isSelf
	? await superValidate(
			{
				username: user.username,
				nickname: user.nickname,
				subtitle: user.subtitle,
				avatar: user.avatar,
				allowPublic: user.allow_public
			},
			zod(profileSchema)
		)
	: undefined;

return { user, isSelf, form };
```

**`update` action (same file — only self can edit):**

```ts
export const actions = {
	update: async (event) => {
		const { params, request, locals } = event;
		if (params.userId !== locals.user?.user_id) {
			error(403, '无权修改他人资料');
		}
		const form = await superValidate(request, zod(profileSchema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchUserUpdate({
				client: api,
				body: {
					username: form.data.username,
					nickname: form.data.nickname,
					subtitle: form.data.subtitle,
					avatar: form.data.avatar,
					allow_public: form.data.allowPublic
				}
			})
		);
		if (isErr(result)) {
			const msg = unwrapErr(result).message;
			const field = /用户名|username/i.test(msg) ? 'username' : '';
			return setError(form, field, msg);
		}
		return { form };
	}
};
```

Superforms auto-invalidates → `load` re-runs → fresh user data renders in view mode.

The `isSelf` server-side check on `update` is the only authorization gate — the action URL (`?/update`) is the same regardless of which profile is being viewed, so an attacker on `/profile/<someone_else>` attempting to POST to `?/update` gets a 403 server-side. The client-side edit button is also gated on `isSelf` (from the page data).

### Typography system (introduced in M2, adopted app-wide)

M1 shipped with system sans + DaisyUI defaults. M2 introduces a three-face type system and retrofits it across the two M1 auth pages so consistency holds from M2 onward.

**Faces:**

- **`Fraunces`** (variable, italic cuts) — display serif. Page titles, section labels, meta-row labels, permission-badge level numeral. Installed via `@fontsource-variable/fraunces`.
- **`IBM Plex Sans`** — body sans. Default for all prose, form inputs, button labels. Replaces the system font fallback. Installed via `@fontsource/ibm-plex-sans`.
- **`IBM Plex Mono`** — identifiers. Email addresses, usernames, user IDs, timestamps, permission-badge text prefix. Installed via `@fontsource/ibm-plex-mono`.
- **Chinese fallback chain:** `Noto Sans SC` / `Noto Serif SC` so the mixed-script weight stays even. Installed via `@fontsource/noto-sans-sc` and `@fontsource/noto-serif-sc`.

**Wiring:** fonts imported at `src/app.html` head (self-hosted via `@fontsource*` imports from `src/routes/+layout.svelte` or a CSS `@import` in `src/routes/layout.css` — implementation decides). Tailwind gets three font-family utilities via the DaisyUI 5 custom theme extension (`--font-display`, `--font-sans`, `--font-mono`) mapped to the three faces.

**Retrofit scope:** `src/routes/authorize/+page.svelte` and `src/routes/magic-link-sent/+page.svelte` — their `card-title`s get the display serif; no other structural changes. The navbar (`src/routes/(app)/+layout.svelte`) keeps its current DaisyUI avatar idiom; only the brand wordmark picks up the display face.

### UI (DaisyUI 5 idioms + M2 type system)

Polished from context7-fetched DaisyUI docs in the brainstorm, with distinctive moves from the `/tmp/profile-mockup.html` study that landed as approved. The card uses the project's standard `card card-border bg-base-100 shadow-xl` shell with `card-body gap-6`.

**Distinctive treatments** (documented here so implementation doesn't drift back to DaisyUI defaults):

- **Page title** (`个人资料`) — display serif, italic, `text-2xl`, low letter-spacing. Accompanied by a mono uppercase subtitle (`PROFILE · VIEW` or `PROFILE · EDIT`) at `text-xs opacity-60 tracking-widest`.
- **Permission badge** — custom bordered pill (NOT `badge-soft`). Structure: `<span>` container with `inline-flex items-baseline gap-1 border border-primary/40 text-primary rounded-[--radius-field] px-2 py-1`. Inside, the level numeral (`Lv30`) in display-serif italic at `text-sm`, followed by the label (`社区活动主办`) in mono-uppercase at `text-xs tracking-widest`. This is the **one distinctive accent** used nowhere else in M2.
- **Meta-row labels** (`邮箱`, `用户名`, `公开资料`) — display serif italic at `text-sm opacity-60`. Values stay in body sans; `email` and `username` values use mono.
- **Copy-profile-link affordance (view mode only)** — replaces the instinct to display the raw `user_id` UUID. A mono uppercase button (`复制主页链接`) with a small link icon, `border border-dashed border-base-300`, anchored in the `card-actions` row opposite the Edit button. On click, writes `${origin}/app/profile/${user_id}` to the clipboard via `navigator.clipboard.writeText(...)`; label swaps to `已复制` for 1.5s and the border flips to `solid border-success/50 text-success`, then reverts. Edit mode shows a mono `未保存的更改` caption in the same slot instead (no copy action while editing).
- **Field labels in edit mode** — display serif italic at `text-sm opacity-60`. Overrides the default DaisyUI `label` text.
- **Toggle caption** (for `allow_public`) — mono `text-xs opacity-60` `ALLOW_PUBLIC` tag anchored right-aligned in the toggle row. Identifier-style tag reinforces "this flag has a backend key".
- **Section divider** (`基本资料`) — label in display serif italic at `text-sm opacity-60`, followed by a full-width `1px` hairline (`border-b border-base-300`) extending to the right edge of the card body. Used once per card; no standalone `<hr />` elsewhere.
- **Avatar ring (when avatar URL set)** — double ring: `ring-2 ring-primary ring-offset-2 ring-offset-base-100`. Placeholder avatar (initial letter) uses the display serif.
- **Grain overlay (optional, deferred)** — the mockup uses a 4% SVG noise overlay for atmosphere. Nice-to-have; implement in M7 polish if we miss it, not blocking for M2.

The card shell, `card-actions`, `btn btn-primary`/`btn btn-ghost`, `alert alert-error alert-soft`, `fieldset` + `<label class="input">` composite inputs, and `toggle toggle-primary` remain standard DaisyUI per the project's conventions.

**Full markup reference:** the approved mockup at `/tmp/profile-mockup.html` is the canonical visual reference. Svelte markup sketch below captures the key structure with Tailwind utilities pointing at the M2 type system. Classes prefixed `font-display` / `font-sans` / `font-mono` map to Fraunces / IBM Plex Sans / IBM Plex Mono via the Tailwind theme extension.

**Header row:**

```svelte
<div class="grid grid-cols-[auto_1fr] items-start gap-6">
	{#if user.avatar}
		<div class="avatar">
			<div class="w-24 rounded-full ring-2 ring-primary ring-offset-2 ring-offset-base-100">
				<img src={user.avatar} alt={user.nickname ?? user.email} />
			</div>
		</div>
	{:else}
		<div class="avatar avatar-placeholder">
			<div class="w-24 rounded-full bg-base-300 text-base-content ring-1 ring-base-300/60">
				<span class="font-display text-4xl">{initial}</span>
			</div>
		</div>
	{/if}

	<div class="flex min-w-0 flex-col gap-1.5 pt-2">
		<div class="flex flex-wrap items-baseline gap-3">
			<h2 class="truncate font-display text-3xl tracking-tight">
				{user.nickname || user.username || user.email}
			</h2>
			<span
				class="inline-flex items-baseline gap-1.5 rounded-[--radius-field] border border-primary/40 px-2 py-1 text-primary"
			>
				<span class="font-display text-sm italic">Lv{user.permission_level}</span>
				<span class="font-mono text-xs tracking-widest uppercase"
					>{permissionLabel(user.permission_level)}</span
				>
			</span>
		</div>
		{#if user.subtitle}
			<p class="font-sans text-sm text-base-content/60 italic">{user.subtitle}</p>
		{/if}
	</div>
</div>
```

**Section divider + view-mode meta:**

```svelte
<p class="flex items-center gap-3 font-display text-sm text-base-content/60 italic">
	基本资料
	<span class="h-px flex-1 bg-base-300"></span>
</p>

<dl class="grid grid-cols-[auto_1fr] gap-x-10 gap-y-4">
	<dt class="pt-0.5 font-display text-sm text-base-content/60 italic">邮箱</dt>
	<dd class="font-mono text-sm break-all">{user.email}</dd>

	<dt class="pt-0.5 font-display text-sm text-base-content/60 italic">用户名</dt>
	<dd class="font-mono text-sm">{user.username}</dd>

	<dt class="pt-0.5 font-display text-sm text-base-content/60 italic">公开资料</dt>
	<dd>
		<span class="badge badge-soft {user.allow_public ? 'badge-success' : 'badge-ghost'}">
			{user.allow_public ? '已公开' : '未公开'}
		</span>
	</dd>
</dl>
```

**Copy-link + actions row (view mode):**

```svelte
<script lang="ts">
	let copied = $state(false);
	const profileUrl = $derived(
		`${page.url.origin}${resolve('/profile/[userId]', { userId: user.user_id })}`
	);
	async function copyProfileLink() {
		await navigator.clipboard.writeText(profileUrl);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="flex items-center justify-between gap-4 border-t border-base-300 pt-5">
	<button
		type="button"
		onclick={copyProfileLink}
		class="inline-flex items-center gap-1.5 rounded-[--radius-field] border border-dashed border-base-300 px-2.5 py-1.5 font-mono text-xs tracking-widest text-base-content/60 uppercase transition hover:border-solid hover:text-base-content"
		class:border-solid={copied}
		class:border-success={copied}
		class:text-success={copied}
	>
		<Link class="size-3" />
		{copied ? '已复制' : '复制主页链接'}
	</button>
	{#if editable}
		<button class="btn btn-primary" onclick={() => (mode = 'edit')}>
			<Pencil class="size-4" />编辑
		</button>
	{/if}
</div>
```

The resolved URL format is `${origin}/app/profile/<uuid>` — shareable with anyone; target users hit the 403/public gating on `/profile/[userId]`. `user_id` is a UUID string (per `src/lib/api/types.gen.ts:297`), so the raw value is never displayed — the copy action is the only surface for it.

**Edit mode** (same header as view mode, then form; cancel flips `mode` back):

```svelte
<form method="POST" action="?/update" use:enhance class="flex flex-col gap-5">
	{#if $errors._errors?.length}
		<div class="alert alert-soft alert-error">{$errors._errors.join('; ')}</div>
	{/if}

	<p class="flex items-center gap-3 font-display text-sm text-base-content/60 italic">
		基本资料
		<span class="h-px flex-1 bg-base-300"></span>
	</p>

	<div class="flex flex-col gap-1.5">
		<label for="username" class="font-display text-sm text-base-content/60 italic">用户名</label>
		<label class="input w-full" class:input-error={$errors.username}>
			<span class="opacity-60">@</span>
			<input
				id="username"
				class="grow"
				name="username"
				bind:value={$form.username}
				minlength="3"
				maxlength="32"
			/>
		</label>
		{#if $errors.username}
			<p class="font-mono text-xs tracking-wider text-error">{$errors.username}</p>
		{:else}
			<p class="font-mono text-xs tracking-wider text-base-content/60">
				3–32 字符，仅字母数字下划线
			</p>
		{/if}
	</div>

	<!-- nickname, subtitle, avatar follow the same pattern:
       display-serif label + composite label.input + mono helper/error line. -->

	<div class="flex items-center gap-3 border-y border-dashed border-base-300 py-3">
		<input
			type="checkbox"
			class="toggle toggle-primary"
			id="allowPublic"
			name="allowPublic"
			bind:checked={$form.allowPublic}
		/>
		<label for="allowPublic" class="cursor-pointer font-sans text-sm">允许其他人查看我的资料</label>
		<span class="ml-auto font-mono text-xs tracking-widest text-base-content/60">ALLOW_PUBLIC</span>
	</div>

	<div class="flex items-center justify-between gap-4 border-t border-base-300 pt-3">
		<span class="font-mono text-xs tracking-widest text-base-content/60 uppercase"
			>未保存的更改</span
		>
		<div class="flex gap-2">
			<button type="button" class="btn btn-ghost" onclick={() => (mode = 'view')}>取消</button>
			<button type="submit" class="btn btn-primary" disabled={$submitting}>
				{#if $submitting}<span class="loading loading-sm loading-spinner"></span>{/if}
				保存
			</button>
		</div>
	</div>
</form>
```

The avatar URL field includes a small live-preview `<img>` inline (e.g., as the composite input's leading element when the URL is set) that falls back to the initial-letter placeholder on parse failure or empty.

## Error handling

- **`load` failures** — `loadSdk` throws SvelteKit `error()`. Surfaces in the existing app-root `+error.svelte` (`src/routes/+error.svelte`).
  - 403 on `/profile/[userId]` (private profile) — surface "该用户未公开个人资料". The `loadSdk` catches the SDK error envelope; for the `[userId]` route we wrap with a try around `loadSdk` to detect 403 specifically and re-throw with the friendlier copy. All other statuses use `normalizeSdkError`'s message.
  - 404 — "用户不存在".
- **`update` action failures** — `callSdk` returns `Result`. On `Err`, `setError(form, '', msg)` puts the message into `$errors._errors`; the form re-renders in edit mode with the alert visible. Input values preserved by superforms.
- **Validation failures** — `superValidate` returns invalid → `fail(400, { form })`. Field-level errors render inline via `fieldset-label text-error`.
- **Auth failures** — handled by `createApiClient`'s 401 interceptor + `(app)` group guard. Nothing profile-specific.

## Testing

### Unit (Vitest)

- `src/lib/permissions.test.ts` — table test for every documented level mapping; fallback to `Lv{n}` for unknown.
- `src/lib/schemas/profile.test.ts` — `profileSchema` accepts a valid payload, rejects `data:` URI in `avatar`, rejects oversized `nickname`/`subtitle`, accepts empty optional fields.

### E2E (Playwright against M1.5 mock)

All tests `import { test, expect } from './helpers/fixtures'` so the auto-`mock.clear()` and `loggedInUser` fixture are available. Per the M1.5 convention, every endpoint a test hits is overridden inline.

```ts
// View mode renders correctly
test('own profile renders in view mode', async ({ page, loggedInUser }) => {
	await page.goto('/app/profile');
	await expect(page.getByText(loggedInUser.email)).toBeVisible();
	await expect(page.getByText('普通用户')).toBeVisible();
	await expect(page.getByRole('button', { name: /编辑/ })).toBeVisible();
});

// Validation: username collision error maps to the username field
test('username-taken error renders on the username field', async ({ page, loggedInUser }) => {
	await page.goto('/app/profile');
	await page.getByRole('button', { name: /编辑/ }).click();
	await page.getByLabel('用户名').fill('alice2');

	await mock.override('PATCH', '/user/update', {
		status: 409,
		body: { status: 409, msg: '用户名已被使用' }
	});
	await page.getByRole('button', { name: /保存/ }).click();

	// Field-level error, not a top-level alert
	await expect(page.getByText('用户名已被使用')).toBeVisible();
	// Form stays in edit mode
	await expect(page.getByLabel('用户名')).toBeVisible();
});

// Validation surfaces inline error
test('rejects non-http avatar', async ({ page, loggedInUser }) => {
	await page.goto('/app/profile');
	await page.getByRole('button', { name: /编辑/ }).click();
	await page.getByLabel('头像 URL').fill('data:image/png;base64,xxx');
	await page.getByRole('button', { name: /保存/ }).click();
	await expect(page.getByText('头像必须是 http(s) 链接')).toBeVisible();
});

// Mutation: chain overrides + assert PATCH body
test('editing nickname re-renders + sends correct PATCH body', async ({ page, loggedInUser }) => {
	await page.goto('/app/profile');
	await page.getByRole('button', { name: /编辑/ }).click();
	await page.getByLabel('昵称').fill('Bob');

	await mock.override('PATCH', '/user/update', { status: 200, body: { status: 200 } });
	await mock.override('GET', '/user/info', {
		status: 200,
		body: { status: 200, data: { ...loggedInUser, nickname: 'Bob' } }
	});
	await page.getByRole('button', { name: /保存/ }).click();

	await expect(page.getByText('Bob')).toBeVisible();
	const patches = await mock.requests({ method: 'PATCH', path: '/user/update' });
	expect(patches).toHaveLength(1);
	expect(patches[0].body).toMatchObject({ nickname: 'Bob' });
});

// /profile → /profile/<own_id> convenience redirect
test('visiting /profile redirects to canonical /profile/<own_id>', async ({
	page,
	loggedInUser
}) => {
	await page.goto('/app/profile');
	await expect(page).toHaveURL(new RegExp(`/app/profile/${loggedInUser.user_id}$`));
});

// Other public profile renders view-only
test('other public profile renders view-only', async ({ page, loggedInUser }) => {
	await mock.override('GET', '/user/info/42', {
		status: 200,
		body: {
			status: 200,
			data: {
				user_id: '42',
				email: 'bob@test.local',
				username: 'bob',
				nickname: 'Bob',
				permission_level: 10,
				allow_public: true
			}
		}
	});
	await page.goto('/app/profile/42');
	await expect(page.getByText('Bob')).toBeVisible();
	await expect(page.getByRole('button', { name: /编辑/ })).toHaveCount(0);
});

// Other private profile shows friendly error
test('other private profile shows access-denied error', async ({ page, loggedInUser }) => {
	await mock.override('GET', '/user/info/99', {
		status: 403,
		body: { status: 403, msg: '该用户未公开个人资料' }
	});
	await page.goto('/app/profile/99');
	await expect(page.getByText('该用户未公开个人资料')).toBeVisible();
});
```

No component-level tests for `ProfileCard.svelte` — the E2E suite exercises it end-to-end; isolated component tests would duplicate coverage.

## Deliverables

1. **Typography system** — install `@fontsource-variable/fraunces`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`, `@fontsource/noto-sans-sc`, `@fontsource/noto-serif-sc`. Import from `src/routes/+layout.svelte` (or `src/routes/layout.css` via `@import`). Extend DaisyUI/Tailwind theme in `src/routes/layout.css` with three font-family utilities: `font-display` → Fraunces, `font-sans` → IBM Plex Sans, `font-mono` → IBM Plex Mono (each with the matching Noto SC fallback in the family declaration).
2. **M1 retrofit** — update `src/routes/authorize/+page.svelte` and `src/routes/magic-link-sent/+page.svelte` so their `card-title`s use `font-display` (Fraunces), and the navbar brand wordmark in `src/routes/(app)/+layout.svelte` does the same. No structural changes; purely a font-class swap.
3. `src/lib/permissions.ts` + `permissions.test.ts` — `permissionLabel(level)` helper + table tests.
4. `src/lib/schemas/profile.ts` + `profile.test.ts` — Zod schema + accept/reject tests.
5. `src/lib/components/ProfileCard.svelte` — shared view/edit component (see markup sketches in §UI).
6. `src/routes/(app)/profile/+page.server.ts` — bare convenience redirect `/profile` → `/profile/<locals.user.user_id>`. No `+page.svelte` file.
7. `src/routes/(app)/profile/[userId]/+page.server.ts` — canonical route: load (branching on `isSelf`: `getUserInfo` vs `getUserInfoByUserId`) + `update` action (403 when `params.userId !== locals.user.user_id`).
8. `src/routes/(app)/profile/[userId]/+page.svelte` — renders `ProfileCard` with `editable={isSelf}`. Page header uses `font-display` italic title + mono uppercase subtitle (`PROFILE · VIEW` or `PROFILE · EDIT`).
9. `tests/e2e/profile.spec.ts` — seven E2E tests above.
10. `docs/superpowers/overview.md` — flip M2 status to ✅ shipped, link spec + plan. Also add a one-line entry to the "Cross-cutting architecture (invariants)" list noting the M2-introduced type system.
11. (Cleanup) Delete `docs/superpowers/notes/2026-04-14-profile-brainstorm-notes.md` — superseded by this spec. Also delete `/tmp/profile-mockup.html` (or migrate to `docs/design-mockups/2026-04-14-profile.html` if worth keeping).

## Verification

- `pnpm check` clean (the existing M1 `authorize/+page.svelte` warning is fine).
- `pnpm lint` clean.
- `pnpm test:unit` — new permissions + schema tests pass alongside existing M1 unit tests.
- `pnpm test:e2e` — six new profile tests pass alongside the M1.5 auth tests, all offline against the mock. (Reminder: kill any standalone `pnpm dev` before running per the M1.5 gotcha.)
- Manual: navigate to `/profile`, verify view → edit → save → view re-renders with new nickname; verify navbar avatar reflects the updated avatar URL after save.

## Design rationale

**Why inline view/edit toggle (not modal, not separate route)?** SSR-idiomatic — one route, one server action, superforms handles client state cleanly. Modals are a React-SPA habit; server-rendered forms don't need them. A separate `/profile/edit` route would double the routing surface for no gain.

**Why no markdown editor for `bio` in M2?** The reference React project encodes bio as base64-wrapped markdown (`@uiw/react-md-editor`). Choosing the markdown editor library for the rewrite is an M4 decision (event body editing surfaces a richer requirement). M2 deliberately keeps `bio` out of scope rather than ship a tactical editor we'd rip out in M4.

**Why `permissionLabel` lives in our project (not imported from React reference)?** The reference's `getRoleLabel` is part of a React project that won't be build-coupled to us. Copying eight lines of zh-CN labels into our repo is cleaner than reaching across project boundaries. Future label changes happen in two places; that cost is small relative to the coupling alternative.

**Why `[userId]` redirects to `/profile` for self?** Avoids "two URLs for the same profile" split-brain. Also frees the non-`/[userId]` route to use `getUserInfo` (no id) which is the SDK's cleaner own-profile path.

**Why store cookies via the standard 401 interceptor (no profile-specific auth handling)?** Profile is a protected route just like every other `(app)` route; no reason it should re-implement auth. The existing M1 single-flight refresh handles staleness.

## Attention points

- **`patchUserUpdate` body is snake_case, all fields optional.** We always send all five fields (mapped from `allowPublic` → `allow_public`), even unchanged ones — tracking dirty state and building a partial body would be premature complexity for five fields. The backend's "undefined = leave unchanged" tolerance is only relevant if/when we move to dirty-tracking.
- **Username-collision error → field-level mapping is heuristic.** Backend errors are an opaque `{status, msg}` envelope; we match the `msg` against `/用户名|username/i` to decide whether to attach the error to `username` vs the top-level alert. If the backend later introduces a structured error code, switch to that — until then the heuristic is good enough and falls back safely (unknown messages still render in the top-level alert).
- **403-specific error copy on `/profile/[userId]`.** `loadSdk` normalizes errors; the route wraps it with a try to catch the 403 specifically and re-throw with "该用户未公开个人资料" instead of whatever the backend's `msg` was. Other statuses use the normalized message.
- **Live avatar preview should not break the layout when the URL is invalid.** Use an `onerror` handler on the preview `<img>` to fall back to the placeholder; or render the placeholder when `$form.avatar` is empty / fails the Zod regex client-side.
- **Permission badge is informational only.** It's never used for gating UI in M2 (admin features don't ship until M4–M5). Reading the badge from `permission_level` is straight rendering.
- **`avatar` field on the SDK type is optional**, so the form-init payload may pass `undefined`; superforms handles this (`avatar: user.avatar` becomes `''` after Zod processing). No special casing needed.
- **`secondaryNav` already contains `/profile`.** Don't re-add the entry; just verify the link is active when on the route (M1's nav-active logic already handles this).
- **`navbar` avatar already auto-updates** (M1 reads `data.user.avatar` from root `+layout.server.ts`). After the profile save, the root layout re-runs and the navbar reflects the new avatar — no profile-specific layout touch needed.
- **Cancel is client-only.** `mode = 'view'` is sufficient; no server action needed. Be careful not to discard unsaved form state if the user wants it back — losing it on Cancel is the expected behavior.
- **Mutation E2E pattern** is exactly what M1.5 was built for: pre/post override chain + `mock.requests` assertion. No new test infrastructure needed.

## Task breakdown (for writing-plans skill)

Rough outline; the implementation plan will decompose with exact code:

1. `permissions.ts` + Vitest table test.
2. `schemas/profile.ts` + Vitest accept/reject tests.
3. `ProfileCard.svelte` view-mode rendering (no edit yet) — visual smoke check via Storybook or a one-off route.
4. `ProfileCard.svelte` edit mode + form bindings.
5. `(app)/profile/+page.server.ts` load + update action.
6. `(app)/profile/+page.svelte` renders ProfileCard editable.
7. `(app)/profile/[userId]/+page.server.ts` load + self-redirect + 403 mapping.
8. `(app)/profile/[userId]/+page.svelte` renders ProfileCard view-only.
9. E2E `profile.spec.ts` — six tests.
10. Update `overview.md`; delete brainstorm notes file.
