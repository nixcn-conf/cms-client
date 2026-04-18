# M8 Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Foundation placeholder at `/` with a four-card bento-grid workbench dashboard, and add bio editing to the profile form (missed in M2).

**Architecture:** Single `GET /event/list` fetch (limit 50, asc) in `+page.server.ts`; all dashboard derivations (ongoing detection, upcoming slice, profile score) run server-side via pure functions extracted to `src/lib/workbench.ts`. Bio is stored as base64-encoded markdown on the backend — decode on read (load), encode on write (action), same pattern as M7 agenda descriptions.

**Tech Stack:** SvelteKit 5 runes, DaisyUI 5 dark theme, Tailwind CSS arbitrary values for custom teal accent `#5bb8a0`, `marked` (already installed), Vitest (unit tests), Playwright (E2E).

---

## File map

**Created:**

- `src/lib/workbench.ts` — pure derivation functions (testable in isolation)
- `src/lib/workbench.test.ts` — Vitest unit tests for the above
- `src/routes/(app)/+page.server.ts` — new workbench load function
- `src/lib/components/WorkbenchWelcome.svelte`
- `src/lib/components/WorkbenchCurrentEvent.svelte`
- `src/lib/components/WorkbenchUpcoming.svelte`
- `src/lib/components/WorkbenchProfile.svelte`
- `static/nixos.svg` — NixOS snowflake watermark asset
- `tests/e2e/workbench.spec.ts` — E2E tests for the dashboard

**Modified:**

- `src/lib/schemas/profile.ts` — add `bio` field
- `src/lib/schemas/profile.test.ts` — add bio validation tests
- `src/routes/(app)/profile/[userId]/+page.server.ts` — bio base64 decode (load) + encode (action)
- `src/lib/components/ProfileCard.svelte` — bio view (prose) + edit (MarkdownEditor)
- `src/routes/(app)/+page.svelte` — replace placeholder with bento grid
- `tests/e2e/profile.spec.ts` — add bio E2E tests

---

## Task 1: Bio schema — add `bio` field

**Files:**

- Modify: `src/lib/schemas/profile.ts`
- Modify: `src/lib/schemas/profile.test.ts`

- [ ] **Step 1: Add `bio` to the schema**

Replace the contents of `src/lib/schemas/profile.ts`:

```ts
import { z } from 'zod';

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
	bio: z.string().trim().max(500).optional(),
	allowPublic: z.boolean().default(false)
});

export type ProfileInput = z.infer<typeof profileSchema>;
```

- [ ] **Step 2: Add bio validation tests**

Append to `src/lib/schemas/profile.test.ts` (before the closing `}`):

```ts
test('accepts bio up to 500 chars', () => {
	const result = profileSchema.safeParse({
		username: 'alice',
		bio: 'a'.repeat(500)
	});
	expect(result.success).toBe(true);
});

test('rejects bio longer than 500 chars', () => {
	const result = profileSchema.safeParse({
		username: 'alice',
		bio: 'a'.repeat(501)
	});
	expect(result.success).toBe(false);
});

test('accepts undefined bio', () => {
	const result = profileSchema.safeParse({ username: 'alice' });
	expect(result.success).toBe(true);
	if (result.success) expect(result.data.bio).toBeUndefined();
});
```

- [ ] **Step 3: Run the schema unit tests**

```bash
pnpm test:unit src/lib/schemas/profile.test.ts
```

Expected: all tests pass (old tests still pass because `bio` is optional).

- [ ] **Step 4: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/schemas/profile.ts src/lib/schemas/profile.test.ts
git commit -m "feat(profile): add bio field to profileSchema (max 500 chars)

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 2: Profile load + action — base64 round-trip

**Files:**

- Modify: `src/routes/(app)/profile/[userId]/+page.server.ts`

The backend stores bio as base64-encoded markdown. On **load**: decode to utf-8, render to HTML for view mode, pre-fill the form with decoded text. On **action**: re-encode to base64 before calling `patchUserUpdate`.

- [ ] **Step 1: Update the load function**

Replace `src/routes/(app)/profile/[userId]/+page.server.ts` entirely:

```ts
import { error, fail } from '@sveltejs/kit';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { marked } from 'marked';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { setError, superValidate } from 'sveltekit-superforms';
import { getUserInfo, getUserInfoByUserId, patchUserUpdate } from '$lib/api';
import type { ServiceUserUserInfoData } from '$lib/api/types.gen';
import { createApiClient } from '$lib/server/api';
import { callSdk, loadSdk } from '$lib/server/errors';
import { profileSchema, type ProfileInput } from '$lib/schemas/profile';
import type { Actions, PageServerLoad } from './$types';

// profileSchema has optional fields that don't satisfy ZodObjectType's
// Record<string,unknown> index signature — same cast pattern as authorize page.
const schema = profileSchema as unknown as ZodObjectType;

export const load: PageServerLoad = async (event) => {
	const { params, locals } = event;
	const isSelf = params.userId === locals.user?.user_id;
	const api = createApiClient(event);

	try {
		const res = isSelf
			? await loadSdk(() => getUserInfo({ client: api }))
			: await loadSdk(() => getUserInfoByUserId({ client: api, path: { user_id: params.userId } }));

		const user = (res as { data?: ServiceUserUserInfoData }).data;
		if (!user) error(500, '用户信息缺失');

		// Decode base64 bio server-side. Buffer is Node.js built-in; atob is browser-only.
		// Wrap in try/catch: malformed base64 silently falls back to empty state.
		let bioDecoded = '';
		let bioHtml: string | null = null;
		if (user.bio) {
			try {
				bioDecoded = Buffer.from(user.bio, 'base64').toString('utf-8');
				bioHtml = String(await marked.parse(bioDecoded));
			} catch {
				// malformed base64 — treat as unset
			}
		}

		const form = isSelf
			? await superValidate(
					{
						username: user.username,
						nickname: user.nickname ?? '',
						subtitle: user.subtitle ?? '',
						avatar: user.avatar ?? '',
						bio: bioDecoded,
						allowPublic: user.allow_public ?? false
					} satisfies ProfileInput,
					zod(schema)
				)
			: undefined;

		return { user, isSelf, form, bioHtml };
	} catch (e) {
		// SvelteKit error() throws HttpError; rewrite 403/404 messages on the
		// [userId] route for friendlier copy. Re-throw anything else as-is.
		if (typeof e === 'object' && e !== null && 'status' in e) {
			const status = (e as { status: number }).status;
			if (status === 403) error(403, '该用户未公开个人资料');
			if (status === 404) error(404, '用户不存在');
		}
		throw e;
	}
};

export const actions: Actions = {
	update: async (event) => {
		const { params, request, locals } = event;
		if (params.userId !== locals.user?.user_id) {
			error(403, '无权修改他人资料');
		}
		const form = await superValidate(request, zod(schema));
		if (!form.valid) return fail(400, { form });

		const data = form.data as unknown as ProfileInput;
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchUserUpdate({
				client: api,
				body: {
					username: data.username,
					nickname: data.nickname,
					subtitle: data.subtitle,
					avatar: data.avatar,
					// Re-encode bio to base64 before sending to backend.
					// Empty/undefined bio sends undefined → backend clears the field.
					bio: data.bio ? Buffer.from(data.bio).toString('base64') : undefined,
					allow_public: data.allowPublic
				}
			})
		);

		if (isErr(result)) {
			const msg = unwrapErr(result).message;
			// Heuristic: username-taken errors come back as a generic envelope;
			// match by message substring so the error attaches to the username
			// field rather than the top-level alert banner.
			const field = /用户名|username/i.test(msg) ? 'username' : '';
			return setError(form, field, msg);
		}

		return { form };
	}
};
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors. The `satisfies ProfileInput` will now require `bio` to be present in the init object — it's there as `bioDecoded`.

- [ ] **Step 3: Commit**

```bash
git add src/routes/\(app\)/profile/\[userId\]/+page.server.ts
git commit -m "feat(profile): decode/encode bio base64 in load + action

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 3: ProfileCard — bio view and edit

**Files:**

- Modify: `src/lib/components/ProfileCard.svelte`

Replace the right-column skeleton with: (a) rendered bio HTML in view mode, (b) `MarkdownEditor` in edit mode.

- [ ] **Step 1: Update ProfileCard.svelte**

Replace the entire file:

```svelte
<script lang="ts">
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { Pencil, Link } from '@lucide/svelte';
	import { superForm, type SuperForm } from 'sveltekit-superforms';
	import MarkdownEditor from './MarkdownEditor.svelte';
	import type { ServiceUserUserInfoData } from '$lib/api';
	import { permissionLabel } from '$lib/permissions';
	import type { ProfileInput } from '$lib/schemas/profile';

	type Props = {
		user: ServiceUserUserInfoData;
		editable: boolean;
		form?: SuperForm<ProfileInput>;
		bioHtml: string | null;
		mode?: 'view' | 'edit';
	};

	let { user, editable, form, bioHtml, mode = $bindable('view') }: Props = $props();
	let copied = $state(false);

	const initial = $derived(
		(user.nickname ?? user.username ?? user.email).slice(0, 1).toUpperCase()
	);
	const profileUrl = $derived(`${page.url.origin}${base}/profile/${user.user_id}`);

	// Expose superforms stores at the script level so Svelte's $-prefix auto-subscription works.
	// These are only consumed in markup when mode === 'edit' && editable && form !== undefined.
	// Non-null cast is safe: the edit branch is only reached when form is defined (see {#if} guard).
	const formStore = $derived(form!.form);
	const errorsStore = $derived(form!.errors);
	const submittingStore = $derived(form!.submitting);

	// Local state for MarkdownEditor — initialized from the form store's current value at mount.
	// $formStore is auto-subscribed by the $ prefix; reading it in <script> gives the initial value.
	// Safe: bio is only rendered in edit mode, which requires form to be defined (form! cast is safe).
	let bio = $state($formStore?.bio ?? '');

	async function copyProfileLink() {
		await navigator.clipboard.writeText(profileUrl);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="card bg-base-100 shadow-xl card-border">
	<div class="card-body">
		<div class="flex flex-col gap-6 lg:flex-row lg:gap-8">
			<!-- Left column: avatar header + view/edit content -->
			<div class="flex flex-col gap-6 lg:w-max lg:shrink-0">
				<!-- Header: avatar + name block + permission badge -->
				<div class="grid grid-cols-[auto_1fr] items-start gap-6">
					{#if user.avatar}
						<div class="avatar">
							<div class="w-24 rounded-full ring-2 ring-primary ring-offset-2 ring-offset-base-100">
								<img src={user.avatar} alt={user.nickname ?? user.email} />
							</div>
						</div>
					{:else}
						<div class="avatar avatar-placeholder">
							<div class="w-24 rounded-full bg-base-300 text-base-content">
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
								class="inline-flex items-baseline gap-1.5 rounded-[var(--radius-field)] border border-primary/40 px-2 py-1 text-primary"
							>
								<span class="font-display text-sm">Lv{user.permission_level}</span>
								<span class="font-mono text-xs tracking-widest uppercase">
									{permissionLabel(user.permission_level)}
								</span>
							</span>
						</div>
						{#if user.subtitle}
							<p class="font-sans text-sm text-base-content/60">{user.subtitle}</p>
						{/if}
					</div>
				</div>

				{#if mode === 'view' || !editable || !form}
					<!-- View mode: meta block + actions row -->
					<p class="flex items-center gap-3 font-display text-sm text-base-content/60">
						基本资料
						<span class="h-px flex-1 bg-base-300"></span>
					</p>

					<dl class="grid grid-cols-[auto_1fr] gap-x-10 gap-y-4">
						<dt class="pt-0.5 font-display text-sm text-base-content/60">邮箱</dt>
						<dd class="font-mono text-sm break-all">{user.email}</dd>

						<dt class="pt-0.5 font-display text-sm text-base-content/60">用户名</dt>
						<dd class="font-mono text-sm">{user.username}</dd>

						<dt class="pt-0.5 font-display text-sm text-base-content/60">公开资料</dt>
						<dd>
							<span class="badge badge-soft {user.allow_public ? 'badge-success' : 'badge-ghost'}">
								{user.allow_public ? '已公开' : '未公开'}
							</span>
						</dd>
					</dl>

					<div class="flex items-center justify-between gap-4 border-t border-base-300 pt-5">
						<button
							type="button"
							onclick={copyProfileLink}
							class="inline-flex items-center gap-1.5 rounded-[var(--radius-field)] border border-dashed border-base-300 px-2.5 py-1.5 font-mono text-xs tracking-widest text-base-content/60 uppercase transition hover:border-solid hover:text-base-content"
							class:!border-solid={copied}
							class:!border-success={copied}
							class:!text-success={copied}
						>
							<Link class="size-3" />
							{copied ? '已复制' : '复制主页链接'}
						</button>
						{#if editable}
							<button type="button" class="btn btn-primary" onclick={() => (mode = 'edit')}>
								<Pencil class="size-4" />编辑
							</button>
						{/if}
					</div>
				{:else}
					<!-- Edit mode -->
					<form method="POST" action="?/update" use:form.enhance class="flex flex-col gap-5">
						{#if $errorsStore?._errors?.length}
							<div class="alert alert-soft alert-error">{$errorsStore._errors.join('; ')}</div>
						{/if}

						<p class="flex items-center gap-3 font-display text-sm text-base-content/60">
							基本资料
							<span class="h-px flex-1 bg-base-300"></span>
						</p>

						<div class="flex flex-col gap-1.5">
							<label for="username" class="font-display text-sm text-base-content/60">用户名</label>
							<label class="input w-full" class:input-error={$errorsStore.username}>
								<span class="opacity-60">@</span>
								<input
									id="username"
									class="grow"
									name="username"
									bind:value={$formStore.username}
									minlength="3"
									maxlength="32"
								/>
							</label>
							{#if $errorsStore.username}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.username}</p>
							{:else}
								<p class="font-mono text-xs tracking-wider text-base-content/60">
									3–32 字符，仅字母数字下划线
								</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1.5">
							<label for="nickname" class="font-display text-sm text-base-content/60">昵称</label>
							<label class="input w-full" class:input-error={$errorsStore.nickname}>
								<input
									id="nickname"
									class="grow"
									name="nickname"
									bind:value={$formStore.nickname}
									maxlength="64"
								/>
							</label>
							{#if $errorsStore.nickname}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.nickname}</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1.5">
							<label for="subtitle" class="font-display text-sm text-base-content/60">副标题</label>
							<label class="input w-full" class:input-error={$errorsStore.subtitle}>
								<input
									id="subtitle"
									class="grow"
									name="subtitle"
									bind:value={$formStore.subtitle}
									maxlength="128"
								/>
							</label>
							{#if $errorsStore.subtitle}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.subtitle}</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1.5">
							<label for="avatar" class="font-display text-sm text-base-content/60">头像 URL</label>
							<label class="input w-full" class:input-error={$errorsStore.avatar}>
								<Link class="size-4 opacity-50" />
								<input
									id="avatar"
									class="grow"
									name="avatar"
									type="url"
									placeholder="https://…"
									bind:value={$formStore.avatar}
								/>
							</label>
							{#if $errorsStore.avatar}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.avatar}</p>
							{:else}
								<p class="font-mono text-xs tracking-wider text-base-content/60">
									可选。粘贴一个 http(s) 图片链接。
								</p>
							{/if}
						</div>

						<div class="flex items-center gap-3 border-y border-dashed border-base-300 py-3">
							<input
								type="checkbox"
								id="allowPublic"
								name="allowPublic"
								class="toggle toggle-primary"
								bind:checked={$formStore.allowPublic}
							/>
							<label for="allowPublic" class="cursor-pointer font-sans text-sm">
								允许其他人查看我的资料
							</label>
							<span class="ml-auto font-mono text-xs tracking-widest text-base-content/60">
								ALLOW_PUBLIC
							</span>
						</div>

						<div class="flex items-center justify-between gap-4 border-t border-base-300 pt-3">
							<span class="font-mono text-xs tracking-widest text-base-content/60 uppercase">
								未保存的更改
							</span>
							<div class="flex gap-2">
								<button type="button" class="btn btn-ghost" onclick={() => (mode = 'view')}>
									取消
								</button>
								<button type="submit" class="btn btn-primary" disabled={$submittingStore}>
									{#if $submittingStore}
										<span class="loading loading-sm loading-spinner"></span>
									{/if}
									保存
								</button>
							</div>
						</div>
					</form>
				{/if}
			</div>

			<!-- Right column: bio -->
			<div
				class="relative min-h-48 flex-1 overflow-hidden rounded-[var(--radius-box)] border border-base-300"
			>
				{#if mode === 'edit' && editable && form}
					<div class="flex h-full flex-col gap-1.5 p-4">
						<p class="font-display text-sm text-base-content/60">个人简介</p>
						<MarkdownEditor
							name="bio"
							bind:value={bio}
							placeholder="支持 Markdown 格式，最多 500 字"
						/>
						{#if $errorsStore?.bio}
							<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.bio}</p>
						{/if}
					</div>
				{:else if bioHtml}
					<div class="prose prose-sm max-w-none p-5 dark:prose-invert">
						<!-- eslint-disable svelte/no-at-html-tags -->
						{@html bioHtml}
						<!-- eslint-enable svelte/no-at-html-tags -->
					</div>
				{:else}
					<p
						class="absolute inset-0 flex items-center justify-center text-sm text-base-content/30 italic"
					>
						暂无简介
					</p>
				{/if}
			</div>
		</div>
	</div>
</div>
```

- [ ] **Step 2: Update the profile page to pass `bioHtml`**

`src/routes/(app)/profile/[userId]/+page.svelte` — the `ProfileCard` call needs the new prop. Replace the file:

```svelte
<script lang="ts">
	import { superForm, type SuperForm } from 'sveltekit-superforms';
	import ProfileCard from '$lib/components/ProfileCard.svelte';
	import type { ProfileInput } from '$lib/schemas/profile';

	let { data } = $props();

	let mode = $state<'view' | 'edit'>('view');

	const form = data.form
		? (superForm(data.form, {
				dataType: 'form',
				resetForm: false,
				onUpdated: ({ form: f }) => {
					if (f.valid) mode = 'view';
				}
			}) as unknown as SuperForm<ProfileInput>)
		: undefined;
</script>

<div class="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
	<header class="flex items-baseline justify-between">
		<h1 class="font-display text-2xl tracking-tight">
			{data.isSelf ? '个人资料' : `${data.user.nickname || data.user.username} 的资料`}
		</h1>
		<span class="font-mono text-xs tracking-widest text-base-content/60 uppercase">
			PROFILE · {data.isSelf ? 'YOU' : 'OTHER'}
		</span>
	</header>

	<ProfileCard user={data.user} editable={data.isSelf} {form} bioHtml={data.bioHtml} bind:mode />
</div>
```

- [ ] **Step 3: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/components/ProfileCard.svelte src/routes/\(app\)/profile/\[userId\]/+page.svelte
git commit -m "feat(profile): add bio view + edit with Markdown toggle

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 4: Bio E2E tests

**Files:**

- Modify: `tests/e2e/profile.spec.ts`

- [ ] **Step 1: Write the bio E2E tests**

Append to `tests/e2e/profile.spec.ts`:

```ts
test('bio renders decoded markdown in view mode', async ({ page, loggedInUser }) => {
	const bioText = '这是我的**个人简介**。';
	const bioBase64 = Buffer.from(bioText).toString('base64');

	// Override GET /user/info to include a base64-encoded bio BEFORE navigating.
	// Last-writer-wins: this replaces the loggedInUser fixture's override.
	await mock.override('GET', '/user/info', {
		status: 200,
		body: { status: 200, data: { ...loggedInUser, bio: bioBase64 } }
	});

	await page.goto(`/app/profile/${loggedInUser.user_id}`);

	// Decoded content appears in the prose container (not raw base64)
	const prose = page.getByRole('main').locator('.prose');
	await expect(prose).toBeVisible();
	await expect(prose).toContainText('这是我的');
	// Markdown bold → <strong>
	await expect(prose.locator('strong')).toContainText('个人简介');
});

test('bio edit pre-fills with decoded text and re-encodes on save', async ({
	page,
	loggedInUser
}) => {
	const bioText = '初始简介内容';
	const bioBase64 = Buffer.from(bioText).toString('base64');

	await mock.override('GET', '/user/info', {
		status: 200,
		body: { status: 200, data: { ...loggedInUser, bio: bioBase64 } }
	});

	await page.goto(`/app/profile/${loggedInUser.user_id}`);
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: /编辑/ }).click();

	// Bio textarea pre-fills with decoded (plain text) value
	await expect(page.locator('textarea[name="bio"]')).toHaveValue(bioText);

	// Change the bio
	const newBio = '新的个人简介';
	await page.locator('textarea[name="bio"]').fill(newBio);

	await mock.override('PATCH', '/user/update', { status: 200, body: { status: 200 } });
	await mock.override('GET', '/user/info', {
		status: 200,
		body: {
			status: 200,
			data: { ...loggedInUser, bio: Buffer.from(newBio).toString('base64') }
		}
	});

	await page.getByRole('button', { name: /保存/ }).click();

	// PATCH body must contain re-encoded bio
	const patches = await mock.requests({ method: 'PATCH', path: '/user/update' });
	expect(patches).toHaveLength(1);
	expect(patches[0].body).toMatchObject({ bio: Buffer.from(newBio).toString('base64') });
});

test('no bio shows empty state placeholder', async ({ page, loggedInUser }) => {
	// loggedInUser fixture has no bio — default mock has no bio field
	await page.goto(`/app/profile/${loggedInUser.user_id}`);
	await expect(page.getByText('暂无简介')).toBeVisible();
});
```

- [ ] **Step 2: Run the profile E2E tests**

```bash
pnpm test:e2e -g 'bio'
```

Expected: 3 new tests pass.

- [ ] **Step 3: Run all profile E2E tests to catch regressions**

```bash
pnpm test:e2e --grep profile
```

Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add tests/e2e/profile.spec.ts
git commit -m "test(profile): E2E tests for bio view, edit, and empty state

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 5: NixOS snowflake SVG

**Files:**

- Create: `static/nixos.svg`

- [ ] **Step 1: Create the SVG asset**

Create `static/nixos.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="currentColor">
  <g transform="translate(50,50)">
    <!-- Three arms at 0°, 60°, 120° (opposite arms share each rect) -->
    <rect x="-3.5" y="-47" width="7" height="94" rx="3"/>
    <rect x="-3.5" y="-47" width="7" height="94" rx="3" transform="rotate(60)"/>
    <rect x="-3.5" y="-47" width="7" height="94" rx="3" transform="rotate(120)"/>
    <!-- Crossbars (upper) -->
    <rect x="-13" y="-32" width="26" height="4.5" rx="2"/>
    <rect x="-13" y="-32" width="26" height="4.5" rx="2" transform="rotate(60)"/>
    <rect x="-13" y="-32" width="26" height="4.5" rx="2" transform="rotate(120)"/>
    <!-- Crossbars (lower) -->
    <rect x="-13" y="27.5" width="26" height="4.5" rx="2"/>
    <rect x="-13" y="27.5" width="26" height="4.5" rx="2" transform="rotate(60)"/>
    <rect x="-13" y="27.5" width="26" height="4.5" rx="2" transform="rotate(120)"/>
    <!-- Arrow tips at each of 6 ends -->
    <polygon points="0,-48 -5.5,-39 5.5,-39"/>
    <polygon points="0,-48 -5.5,-39 5.5,-39" transform="rotate(60)"/>
    <polygon points="0,-48 -5.5,-39 5.5,-39" transform="rotate(120)"/>
    <polygon points="0,-48 -5.5,-39 5.5,-39" transform="rotate(180)"/>
    <polygon points="0,-48 -5.5,-39 5.5,-39" transform="rotate(240)"/>
    <polygon points="0,-48 -5.5,-39 5.5,-39" transform="rotate(300)"/>
  </g>
</svg>
```

- [ ] **Step 2: Commit**

```bash
git add static/nixos.svg
git commit -m "chore: add NixOS snowflake SVG watermark asset

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 6: Workbench derivation logic (TDD)

**Files:**

- Create: `src/lib/workbench.ts`
- Create: `src/lib/workbench.test.ts`

Pure functions; no SvelteKit or browser dependencies.

- [ ] **Step 1: Write the failing tests first**

Create `src/lib/workbench.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { deriveWorkbench, deriveProfileFields } from './workbench';
import type { ServiceEventEventListItems } from '$lib/api';

// Minimal event factory — only fields used by derivation logic
function mkEvent(overrides: Partial<ServiceEventEventListItems> = {}): ServiceEventEventListItems {
	return {
		event_id: 'evt-1',
		name: 'Test Event',
		subtitle: 'Test Venue',
		start_time: new Date(Date.now() + 3_600_000).toISOString(),
		end_time: new Date(Date.now() + 7_200_000).toISOString(),
		is_joined: true,
		is_checked_in: false,
		is_agenda_published: false,
		enable_kyc: false,
		type: 'party',
		...overrides
	};
}

const BASE = new Date('2026-05-10T15:00:00Z');

// Helper: time offsets relative to BASE
const past = (ms: number) => new Date(BASE.getTime() - ms).toISOString();
const future = (ms: number) => new Date(BASE.getTime() + ms).toISOString();

describe('deriveWorkbench', () => {
	it('returns zero/null/empty when no events', () => {
		const r = deriveWorkbench([], BASE);
		expect(r.joinedCount).toBe(0);
		expect(r.currentEvent).toBeNull();
		expect(r.upcomingEvents).toEqual([]);
	});

	it('counts only joined events', () => {
		const events = [
			mkEvent({ event_id: 'a', is_joined: true }),
			mkEvent({ event_id: 'b', is_joined: false })
		];
		expect(deriveWorkbench(events, BASE).joinedCount).toBe(1);
	});

	it('identifies an ongoing event (started, not yet ended)', () => {
		const ongoing = mkEvent({
			event_id: 'ongoing',
			start_time: past(3_600_000),
			end_time: future(3_600_000),
			is_joined: true
		});
		const r = deriveWorkbench([ongoing], BASE);
		expect(r.currentEvent?.event_id).toBe('ongoing');
		expect(r.currentEvent?.isOngoing).toBe(true);
	});

	it('falls back to nearest upcoming when no event is ongoing', () => {
		const upcoming = mkEvent({
			event_id: 'next',
			start_time: future(3_600_000),
			end_time: future(7_200_000),
			is_joined: true
		});
		const r = deriveWorkbench([upcoming], BASE);
		expect(r.currentEvent?.event_id).toBe('next');
		expect(r.currentEvent?.isOngoing).toBe(false);
	});

	it('currentEvent is null when all joined events are in the past', () => {
		const past_event = mkEvent({
			event_id: 'old',
			start_time: past(7_200_000),
			end_time: past(3_600_000),
			is_joined: true
		});
		expect(deriveWorkbench([past_event], BASE).currentEvent).toBeNull();
	});

	it('excludes currentEvent from upcomingEvents', () => {
		const events = [
			mkEvent({ event_id: 'a', start_time: future(1_000), end_time: future(3_600_000) }),
			mkEvent({ event_id: 'b', start_time: future(2_000), end_time: future(7_200_000) }),
			mkEvent({ event_id: 'c', start_time: future(3_000), end_time: future(10_800_000) }),
			mkEvent({ event_id: 'd', start_time: future(4_000), end_time: future(14_400_000) })
		];
		const r = deriveWorkbench(events, BASE);
		expect(r.currentEvent?.event_id).toBe('a');
		expect(r.upcomingEvents.map((e) => e.event_id)).toEqual(['b', 'c', 'd']);
	});

	it('caps upcomingEvents at 3', () => {
		const events = Array.from({ length: 6 }, (_, i) =>
			mkEvent({
				event_id: `evt-${i}`,
				start_time: future((i + 1) * 3_600_000),
				end_time: future((i + 2) * 3_600_000)
			})
		);
		const r = deriveWorkbench(events, BASE);
		// First → currentEvent, next 3 → upcoming, last 2 → excluded
		expect(r.upcomingEvents).toHaveLength(3);
	});

	it('ignores non-joined events in upcoming', () => {
		const events = [
			mkEvent({
				event_id: 'mine',
				is_joined: true,
				start_time: future(3_600_000),
				end_time: future(7_200_000)
			}),
			mkEvent({
				event_id: 'other',
				is_joined: false,
				start_time: future(5_000_000),
				end_time: future(9_000_000)
			})
		];
		const r = deriveWorkbench(events, BASE);
		expect(r.currentEvent?.event_id).toBe('mine');
		expect(r.upcomingEvents).toHaveLength(0);
	});

	it('ongoing event does not appear in upcoming', () => {
		const ongoing = mkEvent({
			event_id: 'live',
			start_time: past(3_600_000),
			end_time: future(3_600_000)
		});
		const r = deriveWorkbench([ongoing], BASE);
		expect(r.currentEvent?.isOngoing).toBe(true);
		expect(r.upcomingEvents).toHaveLength(0);
	});
});

describe('deriveProfileFields', () => {
	it('returns score 0 for empty user', () => {
		const { fields, score } = deriveProfileFields({});
		expect(score).toBe(0);
		expect(fields.nickname).toBe(false);
		expect(fields.subtitle).toBe(false);
		expect(fields.avatar).toBe(false);
		expect(fields.bio).toBe(false);
	});

	it('returns score 4 for fully complete user', () => {
		const { score } = deriveProfileFields({
			nickname: 'Alex',
			subtitle: 'Developer',
			avatar: 'https://example.com/a.jpg',
			bio: 'SGVsbG8=' // truthy base64 string
		});
		expect(score).toBe(4);
	});

	it('treats empty string as incomplete', () => {
		const { fields } = deriveProfileFields({ nickname: '', subtitle: '', avatar: '', bio: '' });
		expect(fields.nickname).toBe(false);
		expect(fields.subtitle).toBe(false);
		expect(fields.avatar).toBe(false);
		expect(fields.bio).toBe(false);
	});

	it('partial completion returns correct score', () => {
		const { score } = deriveProfileFields({ nickname: 'Alex', bio: 'abc' });
		expect(score).toBe(2);
	});
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
pnpm test:unit src/lib/workbench.test.ts
```

Expected: FAIL — `Cannot find module './workbench'`.

- [ ] **Step 3: Implement the derivation module**

Create `src/lib/workbench.ts`:

```ts
import type { ServiceEventEventListItems, ServiceUserUserInfoData } from '$lib/api';

export type CurrentEvent = ServiceEventEventListItems & { isOngoing: boolean };

/**
 * Derives dashboard event data from a flat list of events.
 * All inputs come from a single GET /event/list response; `now` is captured
 * once in the load function to keep derivation deterministic.
 */
export function deriveWorkbench(
	items: ServiceEventEventListItems[],
	now: Date
): {
	joinedCount: number;
	currentEvent: CurrentEvent | null;
	upcomingEvents: ServiceEventEventListItems[];
} {
	const joinedEvents = items.filter((e) => e.is_joined);
	const joinedCount = joinedEvents.length;

	// Ongoing: started and not yet ended (inclusive bounds)
	const ongoingEvent =
		joinedEvents.find((e) => new Date(e.start_time) <= now && new Date(e.end_time) >= now) ?? null;

	// Nearest upcoming: first future joined event (list is asc by start_time from API)
	const nextUpcoming = !ongoingEvent
		? (joinedEvents.find((e) => new Date(e.start_time) > now) ?? null)
		: null;

	const currentEvent: CurrentEvent | null = ongoingEvent
		? { ...ongoingEvent, isOngoing: true }
		: nextUpcoming
			? { ...nextUpcoming, isOngoing: false }
			: null;

	// Upcoming: future joined events, excluding whichever became currentEvent, max 3
	const upcomingEvents = joinedEvents
		.filter((e) => new Date(e.start_time) > now && e.event_id !== currentEvent?.event_id)
		.slice(0, 3);

	return { joinedCount, currentEvent, upcomingEvents };
}

/**
 * Computes profile completeness from user data.
 * `bio` is stored as base64 on the backend — a truthy raw string means it's set.
 */
export function deriveProfileFields(
	user: Partial<Pick<ServiceUserUserInfoData, 'nickname' | 'subtitle' | 'avatar' | 'bio'>>
): {
	fields: { nickname: boolean; subtitle: boolean; avatar: boolean; bio: boolean };
	score: number;
} {
	const fields = {
		nickname: !!user.nickname,
		subtitle: !!user.subtitle,
		avatar: !!user.avatar,
		bio: !!user.bio
	};
	return { fields, score: Object.values(fields).filter(Boolean).length };
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
pnpm test:unit src/lib/workbench.test.ts
```

Expected: all tests pass.

- [ ] **Step 5: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/lib/workbench.ts src/lib/workbench.test.ts
git commit -m "feat(workbench): pure derivation logic with unit tests

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 7: Workbench load function

**Files:**

- Create: `src/routes/(app)/+page.server.ts`

- [ ] **Step 1: Create the load function**

Create `src/routes/(app)/+page.server.ts`:

```ts
import { getEventList } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import { deriveWorkbench, deriveProfileFields } from '$lib/workbench';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);

	// Fatal: if the event list fails, show the error page rather than a broken dashboard.
	const result = await loadSdk(() =>
		getEventList({
			client: api,
			query: { offset: 0, limit: 50, sort_by: 'start_time', sort_order: 'asc' }
		})
	);
	const items = result.data?.items ?? [];
	const now = new Date();

	const { joinedCount, currentEvent, upcomingEvents } = deriveWorkbench(items, now);

	// event.locals.user is always set here — the (app) layout guard redirects
	// anonymous requests to /authorize before reaching this load.
	const { fields: profileFields, score: profileScore } = deriveProfileFields(event.locals.user!);

	return { joinedCount, currentEvent, upcomingEvents, profileFields, profileScore };
};
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors. `PageData` for `(app)/+page.svelte` now includes the new fields merged with layout's `user`.

- [ ] **Step 3: Commit**

```bash
git add "src/routes/(app)/+page.server.ts"
git commit -m "feat(workbench): add load function with event list + derivations

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 8: WorkbenchProfile component

**Files:**

- Create: `src/lib/components/WorkbenchProfile.svelte`

Progress ring: r=38, circumference≈238.76 px. `stroke-dashoffset = 238.76 × (1 − score/4)`. Ring rotated −90° so fill starts at top.

- [ ] **Step 1: Create the component**

Create `src/lib/components/WorkbenchProfile.svelte`:

```svelte
<script lang="ts">
	import { resolve } from '$app/paths';

	let {
		fields,
		score,
		userId
	}: {
		fields: { nickname: boolean; subtitle: boolean; avatar: boolean; bio: boolean };
		score: number;
		userId: string;
	} = $props();

	const CIRCUMFERENCE = 238.76; // 2π × 38
	const offset = $derived(CIRCUMFERENCE * (1 - score / 4));
	const pct = $derived(Math.round((score / 4) * 100));

	// Order matches the design mockup: 昵称 → 头像 → 个性签名 → 个人简介
	const checklist = [
		{ key: 'nickname' as const, label: '昵称' },
		{ key: 'avatar' as const, label: '头像' },
		{ key: 'subtitle' as const, label: '个性签名' },
		{ key: 'bio' as const, label: '个人简介' }
	];
</script>

<div class="card h-full bg-base-100 card-border">
	<div class="card-body flex flex-col gap-4">
		<p class="font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">
			资料完善度
		</p>

		<!-- Progress ring -->
		<div class="flex justify-center">
			<div class="relative">
				<svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label="{pct}% 完成">
					<!-- Track -->
					<circle
						cx="55"
						cy="55"
						r="38"
						fill="none"
						stroke="currentColor"
						class="text-base-content/[0.06]"
						stroke-width="7"
					/>
					<!-- Progress -->
					<circle
						cx="55"
						cy="55"
						r="38"
						fill="none"
						stroke="#5bb8a0"
						stroke-width="7"
						stroke-dasharray={CIRCUMFERENCE}
						stroke-dashoffset={offset}
						stroke-linecap="round"
						transform="rotate(-90 55 55)"
					/>
				</svg>
				<div class="absolute inset-0 flex flex-col items-center justify-center">
					<span class="font-mono text-[1.6rem] leading-none text-[#5bb8a0]">{pct}%</span>
					<span class="mt-0.5 font-mono text-[0.55rem] text-base-content/30">完成</span>
				</div>
			</div>
		</div>

		<!-- Checklist -->
		<div class="flex flex-col gap-1.5">
			{#each checklist as item}
				{@const done = fields[item.key]}
				<div
					class="flex items-center gap-2.5 rounded-md px-2.5 py-2
					{done ? '' : 'border border-base-300 bg-base-content/[0.03]'}"
				>
					{#if done}
						<div
							class="flex size-4 shrink-0 items-center justify-center rounded-full bg-[#5bb8a0]/15 text-[#5bb8a0]"
						>
							<svg width="8" height="8" viewBox="0 0 10 10" fill="none" aria-hidden="true">
								<path
									d="M2 5l2.5 2.5L8 3"
									stroke="currentColor"
									stroke-width="1.5"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</div>
						<span class="text-sm text-base-content/50">{item.label}</span>
					{:else}
						<div
							class="size-4 shrink-0 rounded-full border border-dashed border-base-content/20"
						></div>
						<span class="text-sm">{item.label}</span>
					{/if}
				</div>
			{/each}
		</div>

		<!-- CTA -->
		<a
			href={resolve(`/profile/${userId}` as '/')}
			class="mt-auto flex items-center justify-center gap-1.5 rounded-md border border-[#5bb8a0]/25 bg-[#5bb8a0]/[0.07] py-2 text-sm text-[#5bb8a0] transition-colors hover:bg-[#5bb8a0]/10"
		>
			完善资料 →
		</a>
	</div>
</div>
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/WorkbenchProfile.svelte
git commit -m "feat(workbench): WorkbenchProfile component with progress ring

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 9: WorkbenchWelcome component

**Files:**

- Create: `src/lib/components/WorkbenchWelcome.svelte`

- [ ] **Step 1: Create the component**

Create `src/lib/components/WorkbenchWelcome.svelte`:

```svelte
<script lang="ts">
	import { resolve } from '$app/paths';
	import { CalendarDays, User } from '@lucide/svelte';
	import type { ServiceUserUserInfoData } from '$lib/api';

	let {
		user,
		joinedCount
	}: {
		user: ServiceUserUserInfoData;
		joinedCount: number;
	} = $props();
</script>

<div class="card bg-base-100 card-border">
	<div class="card-body gap-5">
		<p class="font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">欢迎回来</p>

		<div>
			<p class="font-display text-[1.45rem] leading-tight font-light italic">
				你好，<em class="font-normal text-[#5bb8a0] not-italic">{user.nickname ?? user.username}</em
				>
			</p>
			<p class="mt-1 font-mono text-xs text-base-content/45">{user.email}</p>
		</div>

		<div class="flex gap-7">
			<div>
				<p class="font-mono text-[1.55rem] leading-none text-[#5bb8a0]">{joinedCount}</p>
				<p class="mt-0.5 text-[0.7rem] text-base-content/50">已加入活动</p>
			</div>
			<div>
				<p class="pt-1 font-mono text-[1.1rem] leading-none text-base-content/40">
					Lv{user.permission_level}
				</p>
				<p class="mt-0.5 text-[0.7rem] text-base-content/50">账户权限</p>
			</div>
		</div>

		<div class="flex gap-2">
			<a
				href={resolve('/events' as '/')}
				class="inline-flex items-center gap-1.5 rounded border border-base-300 px-3 py-1.5 text-[0.72rem] text-base-content/50 transition-colors hover:border-[#5bb8a0]/60 hover:text-[#5bb8a0]"
			>
				<CalendarDays class="size-[11px]" />浏览活动
			</a>
			<a
				href={resolve(`/profile/${user.user_id}` as '/')}
				class="inline-flex items-center gap-1.5 rounded border border-base-300 px-3 py-1.5 text-[0.72rem] text-base-content/50 transition-colors hover:border-[#5bb8a0]/60 hover:text-[#5bb8a0]"
			>
				<User class="size-[11px]" />个人资料
			</a>
		</div>
	</div>
</div>
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/WorkbenchWelcome.svelte
git commit -m "feat(workbench): WorkbenchWelcome component

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 10: WorkbenchCurrentEvent component

**Files:**

- Create: `src/lib/components/WorkbenchCurrentEvent.svelte`

Receives `event: CurrentEvent | null` (where `CurrentEvent = ServiceEventEventListItems & { isOngoing: boolean }`) and `permissionLevel: number`. Shows empty state when `event` is null. Shows "立即签到" only when `event.isOngoing && permissionLevel >= 20`.

- [ ] **Step 1: Create the component**

Create `src/lib/components/WorkbenchCurrentEvent.svelte`:

```svelte
<script lang="ts">
	import { resolve } from '$app/paths';
	import { CalendarDays, QrCode } from '@lucide/svelte';
	import type { CurrentEvent } from '$lib/workbench';

	let {
		event,
		permissionLevel
	}: {
		event: CurrentEvent | null;
		permissionLevel: number;
	} = $props();

	function formatTime(iso: string): string {
		const d = new Date(iso);
		const mm = String(d.getMonth() + 1).padStart(2, '0');
		const dd = String(d.getDate()).padStart(2, '0');
		const hh = String(d.getHours()).padStart(2, '0');
		const min = String(d.getMinutes()).padStart(2, '0');
		return `${mm}-${dd} ${hh}:${min}`;
	}
</script>

<div class="card relative overflow-hidden bg-base-100 card-border">
	<!-- Accent stripe: only shown when there is an event -->
	{#if event}
		<div class="absolute inset-y-0 left-0 w-[3px] rounded-l-[10px] bg-[#5bb8a0]"></div>
	{/if}

	<div class="card-body gap-4 {event ? 'pl-7' : ''}">
		<p class="font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">
			当前 / 即将活动
		</p>

		{#if event}
			<div>
				<p class="font-display text-[1.1rem] leading-snug font-normal">{event.name}</p>
				<p class="mt-1 text-[0.76rem] text-base-content/50">{event.subtitle}</p>
			</div>

			<div class="flex gap-6">
				<div>
					<p class="font-mono text-[0.53rem] tracking-[0.12em] text-base-content/25 uppercase">
						开始
					</p>
					<p class="font-mono text-[0.78rem]">{formatTime(event.start_time)}</p>
				</div>
				<div>
					<p class="font-mono text-[0.53rem] tracking-[0.12em] text-base-content/25 uppercase">
						结束
					</p>
					<p class="font-mono text-[0.78rem]">{formatTime(event.end_time)}</p>
				</div>
			</div>

			<div class="flex items-center justify-between">
				<div class="flex gap-2">
					{#if event.isOngoing}
						<span
							class="inline-flex items-center gap-1.5 rounded border border-[#5bb8a0]/22 bg-[#5bb8a0]/12 px-2 py-1 font-mono text-[0.6rem] text-[#5bb8a0]"
						>
							<span class="size-[5px] animate-pulse rounded-full bg-current"></span>进行中
						</span>
					{:else}
						<span
							class="inline-flex items-center rounded border border-amber-400/20 bg-amber-400/10 px-2 py-1 font-mono text-[0.6rem] text-amber-400"
						>
							待开始
						</span>
					{/if}

					{#if event.is_checked_in}
						<span
							class="inline-flex items-center rounded border border-[#5bb8a0]/22 bg-[#5bb8a0]/12 px-2 py-1 font-mono text-[0.6rem] text-[#5bb8a0]"
						>
							已签到
						</span>
					{/if}
				</div>

				<!-- "立即签到" only for staff during an ongoing event -->
				{#if event.isOngoing && permissionLevel >= 20}
					<a
						href={resolve('/checkin' as '/')}
						class="inline-flex items-center gap-1.5 rounded border border-[#5bb8a0]/25 bg-[#5bb8a0]/14 px-3 py-1.5 text-[0.74rem] text-[#5bb8a0] transition-colors hover:bg-[#5bb8a0]/20"
					>
						<QrCode class="size-3" />立即签到
					</a>
				{/if}
			</div>

			<a
				href={resolve(`/events/${event.event_id}` as '/')}
				class="text-[0.72rem] text-base-content/35 transition-colors hover:text-base-content/60"
			>
				查看活动详情 →
			</a>
		{:else}
			<div class="flex flex-1 flex-col items-center justify-center gap-2 py-8">
				<CalendarDays class="size-8 text-base-content/15" />
				<p class="text-sm text-base-content/30">暂无进行中或即将到来的活动</p>
				<a
					href={resolve('/events' as '/')}
					class="text-[0.72rem] text-[#5bb8a0]/70 transition-colors hover:text-[#5bb8a0]"
				>
					浏览全部活动 →
				</a>
			</div>
		{/if}
	</div>
</div>
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/WorkbenchCurrentEvent.svelte
git commit -m "feat(workbench): WorkbenchCurrentEvent component

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 11: WorkbenchUpcoming component

**Files:**

- Create: `src/lib/components/WorkbenchUpcoming.svelte`

Always renders 3 slots: filled with event data or dashed empty placeholder.

- [ ] **Step 1: Create the component**

Create `src/lib/components/WorkbenchUpcoming.svelte`:

```svelte
<script lang="ts">
	import { resolve } from '$app/paths';
	import type { ServiceEventEventListItems } from '$lib/api';

	let {
		events
	}: {
		events: ServiceEventEventListItems[];
	} = $props();

	// Always show 3 slots; fill remaining with null
	const slots = $derived(
		([...events, null, null, null] as (ServiceEventEventListItems | null)[]).slice(0, 3)
	);

	function formatTime(iso: string): string {
		const d = new Date(iso);
		const mm = String(d.getMonth() + 1).padStart(2, '0');
		const dd = String(d.getDate()).padStart(2, '0');
		const hh = String(d.getHours()).padStart(2, '0');
		const min = String(d.getMinutes()).padStart(2, '0');
		return `${mm}-${dd} ${hh}:${min}`;
	}
</script>

<div class="card bg-base-100 card-border">
	<div class="card-body gap-3">
		<p class="font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">
			即将到来 · 已加入
		</p>
		<div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
			{#each slots as slot}
				{#if slot}
					<a
						href={resolve(`/events/${slot.event_id}` as '/')}
						class="group flex flex-col gap-2 rounded-lg border border-base-300 bg-base-200/50 p-4 transition-colors hover:border-base-content/20"
					>
						<p
							class="text-sm leading-snug font-normal transition-colors group-hover:text-base-content"
						>
							{slot.name}
						</p>
						<p class="font-mono text-[0.62rem] text-base-content/40">
							{formatTime(slot.start_time)} – {formatTime(slot.end_time)}
						</p>
						<div class="flex items-center justify-between">
							<span
								class="inline-flex items-center rounded border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 font-mono text-[0.58rem] text-amber-400"
							>
								待开始
							</span>
							<span
								class="text-[0.75rem] text-base-content/25 transition-colors group-hover:text-base-content/50"
								>→</span
							>
						</div>
					</a>
				{:else}
					<div
						class="flex min-h-[100px] items-center justify-center rounded-lg border border-dashed border-base-content/10 p-4"
					>
						<p class="text-[0.75rem] text-base-content/25">暂无更多活动</p>
					</div>
				{/if}
			{/each}
		</div>
	</div>
</div>
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/WorkbenchUpcoming.svelte
git commit -m "feat(workbench): WorkbenchUpcoming component

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 12: Workbench page — wire everything together

**Files:**

- Modify: `src/routes/(app)/+page.svelte`

Replace the Foundation placeholder with the bento grid. The CSS grid layout:

- Desktop (`lg:`): 3 columns `[1fr 1fr 300px]`
- Profile card placed third in DOM order → auto-placed at col 3, `lg:row-span-2` → spans rows 1–2
- Welcome (col-span-2, row 1), Profile (col 3, rows 1–2), CurrentEvent (col-span-2, row 2), Upcoming (col-span-3, row 3)
- Mobile: single column in DOM order (Welcome → Profile → CurrentEvent → Upcoming)

- [ ] **Step 1: Replace the page**

Replace `src/routes/(app)/+page.svelte`:

```svelte
<script lang="ts">
	import { base } from '$app/paths';
	import WorkbenchWelcome from '$lib/components/WorkbenchWelcome.svelte';
	import WorkbenchCurrentEvent from '$lib/components/WorkbenchCurrentEvent.svelte';
	import WorkbenchUpcoming from '$lib/components/WorkbenchUpcoming.svelte';
	import WorkbenchProfile from '$lib/components/WorkbenchProfile.svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<div class="relative mx-auto max-w-5xl px-4 py-6">
	<!-- Dot-grid atmosphere — fixed overlay covering the whole viewport, matches design mockup -->
	<div
		aria-hidden="true"
		style="position:fixed;inset:0;background-image:radial-gradient(circle, rgba(255,255,255,0.035) 1px, transparent 1px);background-size:22px 22px;pointer-events:none;z-index:0"
	></div>

	<!-- NixOS snowflake watermark — decorative, not meaningful -->
	<img
		src="{base}/nixos.svg"
		alt=""
		aria-hidden="true"
		class="pointer-events-none fixed right-0 bottom-0 size-72 opacity-[0.04]"
	/>

	<!-- Page header -->
	<div class="mb-6 flex items-baseline justify-between border-b border-base-300/70 pb-4">
		<h1 class="font-display text-[1.75rem] font-light tracking-tight italic">工作台</h1>
		<span class="font-mono text-[0.58rem] tracking-[0.2em] text-base-content/25 uppercase">
			Workbench · Overview
		</span>
	</div>

	<!--
		Bento grid — 3 columns on lg+.
		DOM order: Welcome, Profile, CurrentEvent, Upcoming.
		Profile is placed third so it auto-flows to col 3 after Welcome fills cols 1–2.
		lg:row-span-2 makes Profile occupy col 3 for both rows 1 and 2.
		CurrentEvent auto-flows to cols 1–2 of row 2 (col 3 is occupied by Profile).
	-->
	<div class="grid grid-cols-1 gap-2.5 lg:grid-cols-[1fr_1fr_300px]">
		<div class="lg:col-span-2">
			<WorkbenchWelcome user={data.user} joinedCount={data.joinedCount} />
		</div>

		<div class="lg:row-span-2">
			<WorkbenchProfile
				fields={data.profileFields}
				score={data.profileScore}
				userId={data.user.user_id}
			/>
		</div>

		<div class="lg:col-span-2">
			<WorkbenchCurrentEvent
				event={data.currentEvent}
				permissionLevel={data.user.permission_level}
			/>
		</div>

		<div class="lg:col-span-3">
			<WorkbenchUpcoming events={data.upcomingEvents} />
		</div>
	</div>
</div>
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Run linting**

```bash
pnpm lint:fix
```

Fix any issues, then stage all modified files.

- [ ] **Step 4: Commit**

```bash
git add "src/routes/(app)/+page.svelte"
git commit -m "feat(workbench): wire bento dashboard with NixOS watermark

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 13: Workbench E2E tests

**Files:**

- Create: `tests/e2e/workbench.spec.ts`

Each test overrides `GET /event/list`. The `loggedInUser` fixture provides user data (nickname: 'Alice', permission_level: 10, user_id: '1'). The `staffUser` fixture provides permission_level: 20.

- [ ] **Step 1: Write the failing tests**

Create `tests/e2e/workbench.spec.ts`:

```ts
import { test, expect } from './helpers/fixtures';
import { mock } from './helpers/mock';
import type { ServiceEventEventListItems } from '$lib/api';

// Minimal event factory matching the SDK type
function mkEvent(overrides: Partial<ServiceEventEventListItems> = {}): ServiceEventEventListItems {
	return {
		event_id: 'evt-1',
		name: '测试活动',
		subtitle: '测试地点',
		start_time: new Date(Date.now() + 3_600_000).toISOString(),
		end_time: new Date(Date.now() + 7_200_000).toISOString(),
		is_joined: true,
		is_checked_in: false,
		is_agenda_published: false,
		enable_kyc: false,
		type: 'party',
		...overrides
	};
}

function eventListResponse(items: ServiceEventEventListItems[]) {
	return { status: 200, body: { status: 200, data: { items } } };
}

// ── Workbench structure ──────────────────────────────────────────────────────

test('empty state: no events shows zero count and empty cards', async ({ page, loggedInUser }) => {
	await mock.override('GET', '/event/list', eventListResponse([]));
	await page.goto('/app/');

	// Welcome card: 0 joined events
	await expect(page.getByText('0')).toBeVisible();
	// Current event empty state
	await expect(page.getByText('暂无进行中或即将到来的活动')).toBeVisible();
	// Upcoming: three dashed placeholders
	await expect(page.getByText('暂无更多活动')).toHaveCount(3);
	// No GET /event/list unexpected requests
	const reqs = await mock.requests({ method: 'GET', path: '/event/list' });
	expect(reqs.length).toBeGreaterThan(0);
});

test('welcome card shows nickname and joined count', async ({ page, loggedInUser }) => {
	await mock.override(
		'GET',
		'/event/list',
		eventListResponse([
			mkEvent({ event_id: 'a', is_joined: true }),
			mkEvent({ event_id: 'b', is_joined: false })
		])
	);
	await page.goto('/app/');

	// nickname 'Alice' from loggedInUser fixture
	await expect(page.getByText('Alice')).toBeVisible();
	// 1 joined (the non-joined one is excluded)
	await expect(page.getByText('1')).toBeVisible();
});

// ── Current event card ───────────────────────────────────────────────────────

test('joined ongoing event shows "进行中" badge', async ({ page, loggedInUser }) => {
	const start = new Date(Date.now() - 3_600_000).toISOString();
	const end = new Date(Date.now() + 3_600_000).toISOString();
	await mock.override(
		'GET',
		'/event/list',
		eventListResponse([mkEvent({ event_id: 'live', start_time: start, end_time: end })])
	);
	await page.goto('/app/');
	await expect(page.getByText('进行中')).toBeVisible();
	await expect(page.getByText('暂无进行中或即将到来的活动')).toHaveCount(0);
});

test('joined upcoming event shows "待开始" badge in current event card', async ({
	page,
	loggedInUser
}) => {
	const start = new Date(Date.now() + 3_600_000).toISOString();
	const end = new Date(Date.now() + 7_200_000).toISOString();
	await mock.override(
		'GET',
		'/event/list',
		eventListResponse([mkEvent({ event_id: 'soon', start_time: start, end_time: end })])
	);
	await page.goto('/app/');
	// Current event card shows "待开始"
	await expect(page.getByText('待开始').first()).toBeVisible();
});

test('is_checked_in shows "已签到" badge', async ({ page, loggedInUser }) => {
	const start = new Date(Date.now() - 3_600_000).toISOString();
	const end = new Date(Date.now() + 3_600_000).toISOString();
	await mock.override(
		'GET',
		'/event/list',
		eventListResponse([mkEvent({ start_time: start, end_time: end, is_checked_in: true })])
	);
	await page.goto('/app/');
	await expect(page.getByText('已签到')).toBeVisible();
});

// ── Staff checkin button ─────────────────────────────────────────────────────

test('staff user sees "立即签到" button during ongoing event', async ({ page, staffUser }) => {
	const start = new Date(Date.now() - 3_600_000).toISOString();
	const end = new Date(Date.now() + 3_600_000).toISOString();
	await mock.override(
		'GET',
		'/event/list',
		eventListResponse([mkEvent({ start_time: start, end_time: end })])
	);
	await page.goto('/app/');
	await expect(page.getByRole('link', { name: /立即签到/ })).toBeVisible();
});

test('non-staff user does not see "立即签到" button', async ({ page, loggedInUser }) => {
	const start = new Date(Date.now() - 3_600_000).toISOString();
	const end = new Date(Date.now() + 3_600_000).toISOString();
	await mock.override(
		'GET',
		'/event/list',
		eventListResponse([mkEvent({ start_time: start, end_time: end })])
	);
	await page.goto('/app/');
	await expect(page.getByRole('link', { name: /立即签到/ })).toHaveCount(0);
});

test('staff user does NOT see "立即签到" for an upcoming (not started) event', async ({
	page,
	staffUser
}) => {
	// Upcoming only, not started
	const start = new Date(Date.now() + 3_600_000).toISOString();
	const end = new Date(Date.now() + 7_200_000).toISOString();
	await mock.override(
		'GET',
		'/event/list',
		eventListResponse([mkEvent({ start_time: start, end_time: end })])
	);
	await page.goto('/app/');
	await expect(page.getByRole('link', { name: /立即签到/ })).toHaveCount(0);
});

// ── Upcoming schedule ────────────────────────────────────────────────────────

test('upcoming card shows next 3 events, current event excluded', async ({
	page,
	loggedInUser
}) => {
	const t = (offset: number) => new Date(Date.now() + offset).toISOString();
	const events = [
		mkEvent({ event_id: 'a', name: '活动A', start_time: t(1_000), end_time: t(3_600_000) }),
		mkEvent({ event_id: 'b', name: '活动B', start_time: t(3_600_001), end_time: t(7_200_000) }),
		mkEvent({ event_id: 'c', name: '活动C', start_time: t(7_200_001), end_time: t(10_800_000) }),
		mkEvent({ event_id: 'd', name: '活动D', start_time: t(10_800_001), end_time: t(14_400_000) })
	];
	await mock.override('GET', '/event/list', eventListResponse(events));
	await page.goto('/app/');

	// 'A' is currentEvent; B, C, D are upcoming (D should be excluded — only 3 slots)
	await expect(page.getByText('活动B')).toBeVisible();
	await expect(page.getByText('活动C')).toBeVisible();
	await expect(page.getByText('活动D')).toBeVisible();
	// Only 1 empty slot (3 events fill 3 slots)
	await expect(page.getByText('暂无更多活动')).toHaveCount(0);
});

// ── Profile completeness card ────────────────────────────────────────────────

test('profile ring shows 100% when all fields set', async ({ page, loggedInUser }) => {
	// loggedInUser already has nickname and email; override to add subtitle, avatar, bio
	await mock.override('GET', '/user/info', {
		status: 200,
		body: {
			status: 200,
			data: {
				...loggedInUser,
				subtitle: 'Developer',
				avatar: 'https://example.com/a.jpg',
				bio: Buffer.from('简介').toString('base64')
			}
		}
	});
	await mock.override('GET', '/event/list', eventListResponse([]));
	await page.goto('/app/');

	await expect(page.getByText('100%')).toBeVisible();
});

test('profile ring shows 75% when bio is missing', async ({ page, loggedInUser }) => {
	// loggedInUser has nickname; add subtitle + avatar but no bio
	await mock.override('GET', '/user/info', {
		status: 200,
		body: {
			status: 200,
			data: {
				...loggedInUser,
				subtitle: 'Developer',
				avatar: 'https://example.com/a.jpg'
			}
		}
	});
	await mock.override('GET', '/event/list', eventListResponse([]));
	await page.goto('/app/');

	await expect(page.getByText('75%')).toBeVisible();
	// Bio checklist item shows as incomplete (dashed circle, no checkmark sibling)
	await expect(page.getByText('个人简介')).toBeVisible();
});
```

- [ ] **Step 2: Run the tests**

```bash
pnpm test:e2e -g 'workbench'
```

Expected: all 12 tests pass.

- [ ] **Step 3: Run the full E2E suite to catch regressions**

```bash
pnpm test:e2e
```

Expected: all existing tests still pass.

- [ ] **Step 4: Final lint pass**

```bash
pnpm lint:fix
```

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/workbench.spec.ts
git commit -m "test(workbench): E2E tests for dashboard cards and states

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Verification checklist

Before declaring M8 complete, confirm:

- [ ] `pnpm check` — zero errors
- [ ] `pnpm test:unit` — all unit tests pass (includes new workbench + bio schema tests)
- [ ] `pnpm test:e2e` — all E2E tests pass (includes new workbench + bio E2E)
- [ ] Workbench page at `/app/` renders the bento grid (no Foundation placeholder)
- [ ] Profile page at `/app/profile/<id>` shows bio in view mode and allows edit with Markdown toggle
- [ ] NixOS snowflake visible at bottom-right corner of the workbench page (low opacity)
- [ ] `overview.md` status table for M8 updated to ✅ shipped with spec + plan links
