# Admin Users & Stats Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `/admin/users` (paginated, sortable, filterable user list with inline permission-level editing) and `/admin/stats` (total-users card + event join/check-in table), both gated at Lv40 (`OFFICIAL_ADMIN`).

**Architecture:** New `(admin-lv40)` route group sibling to the existing `(admin)` group, with its own `+layout.server.ts` doing a single Lv40 check. All data fetching in `+page.server.ts` load functions; mutations via form actions and the unified `callSdk`/`loadSdk` error pipeline. No new dependencies.

**Tech Stack:** SvelteKit 2 + Svelte 5 runes, DaisyUI 5, sveltekit-superforms + Zod, hey-api generated SDK (`getUserList`, `getStatsGlobal`, `patchUserUpdateByUserId`), option-t Result types, Playwright E2E against Hono mock.

---

## File Map

| Action | Path                                                        | Purpose                                           |
| ------ | ----------------------------------------------------------- | ------------------------------------------------- |
| Create | `src/lib/permissions.ts`                                    | Add `getAssignableLevels(editorLevel)` export     |
| Create | `src/lib/permissions.test.ts`                               | Vitest unit tests for `getAssignableLevels`       |
| Create | `src/lib/schemas/admin-users.ts`                            | `userListParamsSchema` + `updatePermissionSchema` |
| Create | `src/lib/schemas/admin-users.test.ts`                       | Vitest unit tests for both schemas                |
| Create | `src/routes/(app)/(admin-lv40)/+layout.server.ts`           | Lv40 permission gate                              |
| Modify | `src/routes/(app)/+layout.svelte`                           | Add 用户管理 + 全局统计 sidebar links for Lv40+   |
| Create | `src/routes/(app)/(admin-lv40)/admin/stats/+page.server.ts` | Load `getStatsGlobal`                             |
| Create | `src/routes/(app)/(admin-lv40)/admin/stats/+page.svelte`    | Stats UI                                          |
| Create | `src/routes/(app)/(admin-lv40)/admin/users/+page.server.ts` | Load `getUserList` + `?/updatePermission` action  |
| Create | `src/routes/(app)/(admin-lv40)/admin/users/+page.svelte`    | User list UI with inline edit                     |
| Create | `tests/e2e/admin-stats.spec.ts`                             | E2E tests for stats page                          |
| Create | `tests/e2e/admin-users.spec.ts`                             | E2E tests for users list + inline edit + gate     |

---

## Task 1: `getAssignableLevels` helper (TDD)

**Files:**

- Modify: `src/lib/permissions.ts`
- Create: `src/lib/permissions.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/permissions.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getAssignableLevels } from './permissions';

describe('getAssignableLevels', () => {
	it('returns empty array for level below 40', () => {
		expect(getAssignableLevels(30)).toEqual([]);
		expect(getAssignableLevels(10)).toEqual([]);
		expect(getAssignableLevels(0)).toEqual([]);
	});

	it('returns levels 0–30 for Lv40 editor', () => {
		expect(getAssignableLevels(40)).toEqual([0, 5, 10, 15, 20, 30]);
	});

	it('returns all levels for Lv50 editor', () => {
		expect(getAssignableLevels(50)).toEqual([0, 5, 10, 15, 20, 30, 40, 50]);
	});
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
pnpm test:unit src/lib/permissions.test.ts
```

Expected: FAIL — `getAssignableLevels is not a function`.

- [ ] **Step 3: Implement `getAssignableLevels` in `src/lib/permissions.ts`**

Add to the end of the existing file (after the `permissionLabel` export):

```ts
export function getAssignableLevels(editorLevel: number): number[] {
	if (editorLevel >= 50) return [0, 5, 10, 15, 20, 30, 40, 50];
	if (editorLevel >= 40) return [0, 5, 10, 15, 20, 30];
	return [];
}
```

- [ ] **Step 4: Run test to confirm it passes**

```bash
pnpm test:unit src/lib/permissions.test.ts
```

Expected: PASS — 3 tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/permissions.ts src/lib/permissions.test.ts
git commit -m "feat(permissions): add getAssignableLevels helper

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 2: Admin-users Zod schemas (TDD)

**Files:**

- Create: `src/lib/schemas/admin-users.ts`
- Create: `src/lib/schemas/admin-users.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/schemas/admin-users.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { userListParamsSchema, updatePermissionSchema } from './admin-users';

describe('userListParamsSchema', () => {
	it('parses all defaults when given empty object', () => {
		const result = userListParamsSchema.parse({});
		expect(result).toEqual({ page: 1, sort_by: 'id', sort_order: 'asc', level: undefined });
	});

	it('coerces string page to number', () => {
		const result = userListParamsSchema.parse({ page: '3' });
		expect(result.page).toBe(3);
	});

	it('coerces string level to number', () => {
		const result = userListParamsSchema.parse({ level: '30' });
		expect(result.level).toBe(30);
	});

	it('leaves level undefined when not provided', () => {
		const result = userListParamsSchema.parse({});
		expect(result.level).toBeUndefined();
	});

	it('rejects invalid sort_by values', () => {
		expect(() => userListParamsSchema.parse({ sort_by: 'email' })).toThrow();
	});

	it('rejects page < 1', () => {
		expect(() => userListParamsSchema.parse({ page: '0' })).toThrow();
	});
});

describe('updatePermissionSchema', () => {
	it('parses valid input', () => {
		const result = updatePermissionSchema.parse({ user_id: 'abc', permission_level: '30' });
		expect(result).toEqual({ user_id: 'abc', permission_level: 30 });
	});

	it('rejects empty user_id', () => {
		expect(() => updatePermissionSchema.parse({ user_id: '', permission_level: 10 })).toThrow();
	});
});
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test:unit src/lib/schemas/admin-users.test.ts
```

Expected: FAIL — `Cannot find module './admin-users'`.

- [ ] **Step 3: Create `src/lib/schemas/admin-users.ts`**

```ts
import { z } from 'zod';

export const userListParamsSchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	sort_by: z.enum(['id', 'permission_level']).default('id'),
	sort_order: z.enum(['asc', 'desc']).default('asc'),
	level: z.coerce.number().int().optional()
});

export const updatePermissionSchema = z.object({
	user_id: z.string().min(1),
	permission_level: z.coerce.number().int()
});
```

- [ ] **Step 4: Run to confirm pass**

```bash
pnpm test:unit src/lib/schemas/admin-users.test.ts
```

Expected: PASS — 8 tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/schemas/admin-users.ts src/lib/schemas/admin-users.test.ts
git commit -m "feat(schemas): add admin-users Zod schemas

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 3: Route group + sidebar nav

**Files:**

- Create: `src/routes/(app)/(admin-lv40)/+layout.server.ts`
- Modify: `src/routes/(app)/+layout.svelte`

- [ ] **Step 1: Create the Lv40 permission gate**

Create `src/routes/(app)/(admin-lv40)/+layout.server.ts`:

```ts
import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user || locals.user.permission_level < 40) {
		error(403, '权限不足');
	}
};
```

- [ ] **Step 2: Add Lv40 sidebar nav items**

In `src/routes/(app)/+layout.svelte`, find the block that starts with:

```svelte
			{#if data.user?.permission_level >= 30}
```

After the closing `{/if}` of that block, add a new section for Lv40+. The current block ends with:

```svelte
				</li>
				{/if}
```

Add immediately after that `{/if}`:

```svelte
			{#if data.user?.permission_level >= 40}
				<li class="mt-2 menu-title">
					<span class="font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-40">用户</span>
				</li>
				<li>
					{@const usersHref = resolve('/admin/users' as '/')}
					<a
						href={usersHref}
						class:menu-active={page.url.pathname.startsWith(usersHref)}
						onclick={() => (drawerOpen = false)}
					>
						<Users class="size-4 shrink-0" />
						<span>用户管理</span>
					</a>
				</li>
				<li>
					{@const statsHref = resolve('/admin/stats' as '/')}
					<a
						href={statsHref}
						class:menu-active={page.url.pathname.startsWith(statsHref)}
						onclick={() => (drawerOpen = false)}
					>
						<BarChart2 class="size-4 shrink-0" />
						<span>全局统计</span>
					</a>
				</li>
			{/if}
```

Also add `Users` and `BarChart2` to the existing import at the top of the `<script>` block. The current import is:

```ts
import { Menu, LogOut, User, Settings } from '@lucide/svelte';
```

Change it to:

```ts
import { BarChart2, Menu, LogOut, User, Settings, Users } from '@lucide/svelte';
```

- [ ] **Step 3: Run type check**

```bash
pnpm check
```

Expected: no errors. If SvelteKit reports `Cannot find module './$types'` for the new layout, run `pnpm exec svelte-kit sync` first.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin-lv40\)/+layout.server.ts src/routes/\(app\)/+layout.svelte
git commit -m "feat(admin-lv40): add Lv40 route group and sidebar nav entries

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 4: `/admin/stats` page

**Files:**

- Create: `src/routes/(app)/(admin-lv40)/admin/stats/+page.server.ts`
- Create: `src/routes/(app)/(admin-lv40)/admin/stats/+page.svelte`
- Create: `tests/e2e/admin-stats.spec.ts`

- [ ] **Step 1: Create the server load**

Create `src/routes/(app)/(admin-lv40)/admin/stats/+page.server.ts`:

```ts
import { getStatsGlobal } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() => getStatsGlobal({ client: api }));
	const stats = result.data!;
	return {
		totalUsers: stats.total_users ?? 0,
		eventJoinCheckin: stats.event_join_checkin ?? []
	};
};
```

- [ ] **Step 2: Create the stats page UI**

Create `src/routes/(app)/(admin-lv40)/admin/stats/+page.svelte`:

```svelte
<script lang="ts">
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<div class="mx-auto max-w-3xl">
	<div class="mb-6">
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">全局统计</h1>
		<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">Admin · Stats</p>
	</div>

	<div class="stats mb-8 shadow">
		<div class="stat">
			<div class="stat-title">总用户数</div>
			<div class="stat-value">{data.totalUsers.toLocaleString()}</div>
		</div>
	</div>

	<h2 class="mb-3 font-sans text-base font-semibold">活动报名与签到</h2>

	{#if data.eventJoinCheckin.length === 0}
		<p class="font-mono text-sm text-base-content/50">暂无活动数据</p>
	{:else}
		<div class="overflow-hidden rounded-[--radius-box] border border-base-300/40">
			<table class="table w-full table-zebra">
				<thead>
					<tr>
						<th class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50">活动名称</th>
						<th class="text-right font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
							>报名</th
						>
						<th class="text-right font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
							>签到</th
						>
					</tr>
				</thead>
				<tbody>
					{#each data.eventJoinCheckin as ev (ev.event_id)}
						<tr>
							<td class="font-sans text-sm">{ev.name ?? ev.event_id}</td>
							<td class="text-right font-mono text-sm">{ev.join_count ?? 0}</td>
							<td class="text-right font-mono text-sm">{ev.checkin_count ?? 0}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
```

- [ ] **Step 3: Write E2E tests**

Create `tests/e2e/admin-stats.spec.ts`:

```ts
import { expect } from '@playwright/test';
import { test } from './helpers/fixtures';
import { mock } from './helpers/mock';

const statsBody = {
	status: 200,
	data: {
		total_users: 142,
		users_per_level: [],
		event_join_checkin: [
			{ event_id: 'e1', name: '春季峰会', join_count: 80, checkin_count: 65 },
			{ event_id: 'e2', name: '秋季研讨', join_count: 40, checkin_count: 38 }
		]
	}
};

test('stats page renders total users', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await mock.override('GET', '/stats/global', { status: 200, body: statsBody });
	await page.goto('/app/admin/stats');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('142')).toBeVisible();
	await expect(page.getByText('总用户数')).toBeVisible();
});

test('stats page renders event join/checkin table', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await mock.override('GET', '/stats/global', { status: 200, body: statsBody });
	await page.goto('/app/admin/stats');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('春季峰会')).toBeVisible();
	await expect(page.getByText('80')).toBeVisible();
	await expect(page.getByText('65')).toBeVisible();
	await expect(page.getByText('秋季研讨')).toBeVisible();
});

test('stats page shows empty state when no events', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await mock.override('GET', '/stats/global', {
		status: 200,
		body: { status: 200, data: { total_users: 0, users_per_level: [], event_join_checkin: [] } }
	});
	await page.goto('/app/admin/stats');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('暂无活动数据')).toBeVisible();
});

test('Lv30 user is denied access to stats page', async ({ page, _autoResetMock }) => {
	void _autoResetMock;
	// Log in as Lv30 user (event organizer — below Lv40 gate)
	await page.context().addCookies([
		{
			name: 'access_token',
			value: 'test-access',
			domain: 'localhost',
			path: '/app',
			httpOnly: true,
			sameSite: 'Lax'
		},
		{
			name: 'refresh_token',
			value: 'test-refresh',
			domain: 'localhost',
			path: '/app',
			httpOnly: true,
			sameSite: 'Lax'
		}
	]);
	await mock.override('GET', '/user/info', {
		status: 200,
		body: {
			status: 200,
			data: {
				user_id: '2',
				email: 'organizer@test.local',
				username: 'organizer',
				permission_level: 30,
				allow_public: false
			}
		}
	});
	await page.goto('/app/admin/stats');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('权限不足')).toBeVisible();
});
```

- [ ] **Step 4: Run type check and E2E tests**

```bash
pnpm check
pnpm test:e2e -g "stats"
```

Expected: all 4 stats tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/routes/\(app\)/\(admin-lv40\)/admin/stats/ tests/e2e/admin-stats.spec.ts
git commit -m "feat(admin-stats): global stats page with total users and event table

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 5: `/admin/users` list — load + UI

**Files:**

- Create: `src/routes/(app)/(admin-lv40)/admin/users/+page.server.ts`
- Create: `src/routes/(app)/(admin-lv40)/admin/users/+page.svelte`

The inline edit and `?/updatePermission` action are added in Task 6. This task ships the read-only list with sort, filter, and pagination. We add the `form` load return and the action in Task 6.

- [ ] **Step 1: Create the load function**

Create `src/routes/(app)/(admin-lv40)/admin/users/+page.server.ts`:

```ts
import { getUserList, patchUserUpdateByUserId } from '$lib/api';
import { getAssignableLevels } from '$lib/permissions';
import { userListParamsSchema, updatePermissionSchema } from '$lib/schemas/admin-users';
import { createApiClient } from '$lib/server/api';
import { callSdk, loadSdk } from '$lib/server/errors';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { fail } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod } from 'sveltekit-superforms/adapters';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async (event) => {
	const url = event.url;
	const params = userListParamsSchema.parse({
		page: url.searchParams.get('page') ?? undefined,
		sort_by: url.searchParams.get('sort_by') ?? undefined,
		sort_order: url.searchParams.get('sort_order') ?? undefined,
		level: url.searchParams.get('level') ?? undefined
	});

	const PAGE_SIZE = 20;
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getUserList({
			client: api,
			query: {
				offset: String((params.page - 1) * PAGE_SIZE),
				limit: String(PAGE_SIZE),
				sort_by: params.sort_by,
				sort_order: params.sort_order,
				...(params.level !== undefined ? { permission_level: params.level } : {})
			}
		})
	);

	const form = await superValidate(zod(updatePermissionSchema));
	const assignableLevels = getAssignableLevels(event.locals.user!.permission_level);

	return {
		users: result.data?.items ?? [],
		total: result.data?.total ?? 0,
		params,
		pageSize: PAGE_SIZE,
		form,
		assignableLevels,
		currentUserId: event.locals.user!.user_id
	};
};

export const actions: Actions = {
	updatePermission: async (event) => {
		const form = await superValidate(event.request, zod(updatePermissionSchema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchUserUpdateByUserId({
				client: api,
				path: { user_id: form.data.user_id },
				body: { permission_level: form.data.permission_level }
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	}
};
```

- [ ] **Step 2: Create the page UI**

Create `src/routes/(app)/(admin-lv40)/admin/users/+page.svelte`:

```svelte
<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { superForm } from 'sveltekit-superforms';
	import { Edit2 } from '@lucide/svelte';
	import { permissionLabel } from '$lib/permissions';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	// ── Inline edit state ──────────────────────────────────────────────────
	let editingUserId = $state<string | null>(null);

	const { form, enhance, message } = superForm(data.form, {
		onResult({ result }) {
			if (result.type === 'success') {
				editingUserId = null;
				invalidateAll();
			}
		}
	});

	function startEdit(userId: string, currentLevel: number) {
		editingUserId = userId;
		$form.user_id = userId;
		$form.permission_level = currentLevel;
	}

	// ── URL helpers ────────────────────────────────────────────────────────
	function buildUrl(overrides: {
		page?: number;
		sort_by?: string;
		sort_order?: string;
		level?: number | undefined;
		clearLevel?: boolean;
	}): string {
		const sp = new URLSearchParams();
		sp.set('page', String(overrides.page ?? data.params.page));
		sp.set('sort_by', overrides.sort_by ?? data.params.sort_by);
		sp.set('sort_order', overrides.sort_order ?? data.params.sort_order);
		const level = overrides.clearLevel ? undefined : (overrides.level ?? data.params.level);
		if (level !== undefined) sp.set('level', String(level));
		return `?${sp.toString()}`;
	}

	function sortHref(col: string): string {
		const nextOrder =
			data.params.sort_by === col && data.params.sort_order === 'asc' ? 'desc' : 'asc';
		return buildUrl({ sort_by: col, sort_order: nextOrder, page: 1 });
	}

	function onLevelFilterChange(e: Event) {
		const val = (e.target as HTMLSelectElement).value;
		const href = val
			? buildUrl({ level: Number(val), page: 1 })
			: buildUrl({ clearLevel: true, page: 1 });
		goto(href);
	}

	// ── Derived ────────────────────────────────────────────────────────────
	const hasNextPage = $derived(
		(data.params.page - 1) * data.pageSize + data.users.length < data.total
	);

	function permissionBadgeClass(level: number): string {
		if (level === 0) return 'badge-error';
		if (level >= 40) return 'badge-primary';
		if (level >= 30) return 'badge-secondary';
		return 'badge-ghost';
	}
</script>

<div class="mx-auto max-w-5xl">
	<div class="mb-6">
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">用户管理</h1>
		<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">Admin · Users</p>
	</div>

	<!-- Filter bar -->
	<div class="mb-4 flex items-center gap-3">
		<label class="font-mono text-xs text-base-content/50" for="level-filter">权限筛选</label>
		<select
			id="level-filter"
			class="select-bordered select select-sm"
			value={data.params.level !== undefined ? String(data.params.level) : ''}
			onchange={onLevelFilterChange}
		>
			<option value="">全部</option>
			<option value="0">封禁 (Lv0)</option>
			<option value="5">受限 (Lv5)</option>
			<option value="10">普通用户 (Lv10)</option>
			<option value="15">开发者 (Lv15)</option>
			<option value="20">签到管理员 (Lv20)</option>
			<option value="30">社区活动主办 (Lv30)</option>
		</select>
		<span class="font-mono text-xs text-base-content/30">共 {data.total} 人</span>
	</div>

	{#if $message}
		<div class="mb-4 alert alert-soft alert-error">
			<span>{$message}</span>
		</div>
	{/if}

	{#if data.users.length === 0}
		<div class="rounded-[--radius-box] border border-dashed border-base-300/50 py-16 text-center">
			<p class="font-mono text-sm text-base-content/30">暂无用户数据</p>
		</div>
	{:else}
		<div class="overflow-hidden rounded-[--radius-box] border border-base-300/40">
			<table class="table w-full table-zebra">
				<thead>
					<tr>
						<th>
							<a href={sortHref('id')} class="flex items-center gap-1 hover:text-base-content">
								<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
									>用户名</span
								>
								{#if data.params.sort_by === 'id'}
									<span class="font-mono text-xs"
										>{data.params.sort_order === 'asc' ? '↑' : '↓'}</span
									>
								{/if}
							</a>
						</th>
						<th class="hidden md:table-cell">
							<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50">昵称</span>
						</th>
						<th class="hidden lg:table-cell">
							<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50">邮箱</span>
						</th>
						<th>
							<a
								href={sortHref('permission_level')}
								class="flex items-center gap-1 hover:text-base-content"
							>
								<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
									>权限等级</span
								>
								{#if data.params.sort_by === 'permission_level'}
									<span class="font-mono text-xs"
										>{data.params.sort_order === 'asc' ? '↑' : '↓'}</span
									>
								{/if}
							</a>
						</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each data.users as user (user.user_id)}
						{@const isEditing = editingUserId === user.user_id}
						{@const isSelf = user.user_id === data.currentUserId}
						<tr>
							<!-- Avatar + username -->
							<td>
								<div class="flex items-center gap-2">
									{#if user.avatar}
										<div class="avatar">
											<div class="w-7 rounded-full">
												<img src={user.avatar} alt={user.username} />
											</div>
										</div>
									{:else}
										<div class="avatar avatar-placeholder">
											<div class="w-7 rounded-full bg-neutral text-xs text-neutral-content">
												<span>{(user.username ?? '?').slice(0, 1).toUpperCase()}</span>
											</div>
										</div>
									{/if}
									<span class="font-mono text-sm">{user.username}</span>
								</div>
							</td>

							<!-- Nickname -->
							<td class="hidden md:table-cell">
								<span class="font-sans text-sm text-base-content/70">{user.nickname ?? '—'}</span>
							</td>

							<!-- Email -->
							<td class="hidden lg:table-cell">
								<span class="font-mono text-xs text-base-content/50">{user.email}</span>
							</td>

							<!-- Permission level — view or inline edit -->
							<td>
								{#if isEditing}
									<select
										class="select-bordered select select-xs"
										bind:value={$form.permission_level}
									>
										{#each data.assignableLevels as level (level)}
											<option value={level}>{permissionLabel(level)} (Lv{level})</option>
										{/each}
									</select>
								{:else}
									<span class="badge {permissionBadgeClass(user.permission_level ?? 0)} badge-sm">
										{permissionLabel(user.permission_level ?? 0)}
									</span>
								{/if}
							</td>

							<!-- Actions -->
							<td class="text-right">
								{#if isEditing}
									<form
										method="POST"
										action="?/updatePermission"
										use:enhance
										class="inline-flex gap-2"
									>
										<input type="hidden" name="user_id" bind:value={$form.user_id} />
										<input
											type="hidden"
											name="permission_level"
											bind:value={$form.permission_level}
										/>
										<button type="submit" class="btn btn-xs btn-primary">确认</button>
										<button
											type="button"
											class="btn btn-ghost btn-xs"
											onclick={() => (editingUserId = null)}>取消</button
										>
									</form>
								{:else if data.assignableLevels.length > 0 && !isSelf}
									<button
										class="btn btn-ghost btn-xs"
										onclick={() => startEdit(user.user_id!, user.permission_level ?? 0)}
										aria-label="编辑 {user.username} 权限"
									>
										<Edit2 class="size-3" />
									</button>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Pagination -->
		<div class="mt-4 flex items-center justify-between">
			<span class="font-mono text-xs text-base-content/40">
				第 {data.params.page} 页 · 共 {Math.ceil(data.total / data.pageSize)} 页
			</span>
			<div class="join">
				{#if data.params.page > 1}
					<a
						href={buildUrl({ page: data.params.page - 1 })}
						class="btn join-item btn-sm"
						aria-label="上一页">«</a
					>
				{/if}
				{#if hasNextPage}
					<a
						href={buildUrl({ page: data.params.page + 1 })}
						class="btn join-item btn-sm"
						aria-label="下一页">»</a
					>
				{/if}
			</div>
		</div>
	{/if}
</div>
```

- [ ] **Step 3: Run type check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin-lv40\)/admin/users/
git commit -m "feat(admin-users): user list with sort, filter, pagination, and inline edit

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 6: E2E tests for `/admin/users`

**Files:**

- Create: `tests/e2e/admin-users.spec.ts`

- [ ] **Step 1: Create the E2E test file**

Create `tests/e2e/admin-users.spec.ts`:

```ts
import { expect } from '@playwright/test';
import { test } from './helpers/fixtures';
import { mock } from './helpers/mock';

// ─── Shared mock data ────────────────────────────────────────────────────────

const makeUser = (id: string, username: string, level: number) => ({
	user_id: id,
	username,
	nickname: username,
	email: `${username}@test.local`,
	avatar: null,
	permission_level: level
});

const users = [makeUser('u1', 'alice', 10), makeUser('u2', 'bob', 30), makeUser('u3', 'carol', 15)];

function overrideUserList(items = users, total = items.length) {
	return mock.override('GET', '/user/list', {
		status: 200,
		body: { status: 200, data: { items, total } }
	});
}

// ─── List rendering ──────────────────────────────────────────────────────────

test('users list renders usernames', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideUserList();
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('alice')).toBeVisible();
	await expect(page.getByText('bob')).toBeVisible();
	await expect(page.getByText('carol')).toBeVisible();
});

test('users list shows total count', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideUserList(users, 42);
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText(/共 42 人/)).toBeVisible();
});

// ─── Sort ────────────────────────────────────────────────────────────────────

test('clicking 权限等级 header flips sort_order in URL', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideUserList();
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	// First click → sort_by=permission_level&sort_order=asc
	await page.getByRole('link', { name: /权限等级/ }).click();
	await page.waitForLoadState('networkidle');
	expect(page.url()).toContain('sort_by=permission_level');
	expect(page.url()).toContain('sort_order=asc');

	// Second click on same column → sort_order=desc
	await overrideUserList();
	await page.getByRole('link', { name: /权限等级/ }).click();
	await page.waitForLoadState('networkidle');
	expect(page.url()).toContain('sort_order=desc');
});

// ─── Filter ──────────────────────────────────────────────────────────────────

test('level filter navigates with level= param', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideUserList();
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	await overrideUserList([makeUser('u2', 'bob', 30)], 1);
	await page.selectOption('#level-filter', '30');
	await page.waitForLoadState('networkidle');

	expect(page.url()).toContain('level=30');
	await expect(page.getByText('bob')).toBeVisible();
});

// ─── Pagination ──────────────────────────────────────────────────────────────

test('prev page link is absent on page 1', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideUserList(users, 3); // 3 items, page size 20 → only 1 page
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('link', { name: '«' })).not.toBeVisible();
});

test('next page link appears when there are more items', async ({ page, superAdminUser }) => {
	void superAdminUser;
	// Return 20 items but total=25 → next page exists
	const manyUsers = Array.from({ length: 20 }, (_, i) => makeUser(`u${i}`, `user${i}`, 10));
	await overrideUserList(manyUsers, 25);
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('link', { name: '»' })).toBeVisible();
});

// ─── Inline edit ─────────────────────────────────────────────────────────────

test('Edit button absent for own row', async ({ page, superAdminUser }) => {
	// superAdminUser has user_id: '1' (set in fixtures.ts via loginAsMockUser default)
	const selfUser = makeUser('1', 'superadmin', 40);
	void superAdminUser;
	await overrideUserList([selfUser, makeUser('u2', 'bob', 10)]);
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	// The row for 'superadmin' (own row) should have no Edit button
	const superadminRow = page.getByRole('row', { name: /superadmin/ });
	await expect(superadminRow.getByRole('button', { name: /编辑/ })).not.toBeVisible();

	// The row for 'bob' should have an Edit button (Lv40 can assign Lv10)
	const bobRow = page.getByRole('row', { name: /bob/ });
	await expect(bobRow.getByRole('button', { name: /编辑/ })).toBeVisible();
});

test('inline edit happy path: confirm updates permission level', async ({
	page,
	superAdminUser
}) => {
	void superAdminUser;
	const targetUser = makeUser('u2', 'bob', 10);
	await overrideUserList([targetUser]);
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	// Set up the PATCH mock before clicking Edit
	await mock.override('PATCH', '/user/update/u2', {
		status: 200,
		body: { status: 200, data: {} }
	});

	// Click Edit on bob's row
	const bobRow = page.getByRole('row', { name: /bob/ });
	await bobRow.getByRole('button', { name: /编辑/ }).click();

	// Select Lv30 in the inline select
	await bobRow.getByRole('combobox').selectOption('30');

	// Set up updated list for the re-fetch after success
	await overrideUserList([{ ...targetUser, permission_level: 30 }]);

	// Confirm
	await bobRow.getByRole('button', { name: '确认' }).click();
	await page.waitForLoadState('networkidle');

	// Verify PATCH was called with correct body
	const requests = await mock.requests({ method: 'PATCH', path: '/user/update/u2' });
	expect(requests[0].body).toMatchObject({ permission_level: 30 });
});

test('permission-matrix violation shows inline error', async ({ page, superAdminUser }) => {
	void superAdminUser;
	const targetUser = makeUser('u5', 'eve', 40); // Lv40 cannot edit another Lv40
	await overrideUserList([targetUser]);
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	await mock.override('PATCH', '/user/update/u5', {
		status: 403,
		body: { status: 403, msg: '权限矩阵限制' }
	});

	// Also register /auth/refresh since 403 from PATCH triggers the 401 interceptor path
	// only if the backend wraps it as a 401. Here we return 403 directly from callSdk,
	// which is a non-401 error — the interceptor does NOT fire for 403. No refresh needed.

	const eveRow = page.getByRole('row', { name: /eve/ });
	await eveRow.getByRole('button', { name: /编辑/ }).click();
	await eveRow.getByRole('button', { name: '确认' }).click();
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('权限矩阵限制')).toBeVisible();
});

// ─── Permission gate ─────────────────────────────────────────────────────────

test('Lv30 user is denied access to users page', async ({ page, _autoResetMock }) => {
	void _autoResetMock;
	await page.context().addCookies([
		{
			name: 'access_token',
			value: 'test-access',
			domain: 'localhost',
			path: '/app',
			httpOnly: true,
			sameSite: 'Lax'
		},
		{
			name: 'refresh_token',
			value: 'test-refresh',
			domain: 'localhost',
			path: '/app',
			httpOnly: true,
			sameSite: 'Lax'
		}
	]);
	await mock.override('GET', '/user/info', {
		status: 200,
		body: {
			status: 200,
			data: {
				user_id: '99',
				email: 'organizer@test.local',
				username: 'organizer',
				permission_level: 30,
				allow_public: false
			}
		}
	});
	await page.goto('/app/admin/users');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('权限不足')).toBeVisible();
});
```

- [ ] **Step 2: Run E2E tests**

```bash
pnpm test:e2e -g "users"
```

Expected: all tests pass. If any fail, check:

- Mock path patterns match the SDK URL exactly (e.g. `/user/update/u2` not `/user/update/{user_id}`)
- The `superAdminUser` fixture in `fixtures.ts` sets `user_id: '1'` (default from `loginAsMockUser`), so the self-row test uses `user_id: '1'`
- The `superAdminUser` fixture uses `permission_level: 40` — it can edit Lv0–30 rows but not another Lv40 row

- [ ] **Step 3: Run full test suite**

```bash
pnpm check && pnpm test:unit && pnpm test:e2e
```

Expected: all checks pass, all unit tests pass, all E2E tests pass.

- [ ] **Step 4: Run lint fix**

```bash
pnpm lint:fix
```

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/admin-users.spec.ts
git commit -m "test(e2e): admin users list, inline edit, and permission gate

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Verification

After all tasks are complete:

```bash
pnpm check          # must pass with zero errors
pnpm test:unit      # must pass
pnpm test:e2e       # must pass
```

Manual smoke (requires VPN to `10.0.0.10:8000`):

1. Log in as a Lv40 user → sidebar shows 用户管理 and 全局统计
2. Navigate to `/app/admin/users` → list loads, sort/filter/pagination work
3. Edit a Lv10 user's permission → confirm → badge updates
4. Navigate to `/app/admin/stats` → total users number and event table render
5. Log in as Lv30 user → 用户管理 and 全局统计 absent from sidebar; navigating directly returns 403 page
