# M5 — Admin Users & Stats (Design Spec)

Status: **Draft** — 2026-04-15. Fifth feature milestone (after M1 Foundation, M1.5 Test Infrastructure, M2 Profile, M3 Events, M4 Admin Events). Adds the admin-facing user management surface (`/admin/users`) and a global statistics page (`/admin/stats`), both gated at `OFFICIAL_ADMIN` (Lv40).

## Goal

Give Lv40+ administrators a paginated, sortable, filterable user list where they can edit permission levels inline, and a stats page showing total user count and per-event join/check-in numbers.

## Non-goals

- **User profile editing (beyond permission level).** Admins never edit another user's username, avatar, bio, etc. — only `permission_level`. Self-profile editing stays in M2's `/profile` route.
- **Charts / visualisations.** Stats are plain numbers and tables, no chart library.
- **Permission level distribution stat.** Dropped as meaningless at this stage.
- **Avatar upload.** Out of scope project-wide.
- **Bulk permission edits.** One user at a time via inline row editing.
- **User search by name / email.** The API only supports `permission_level` filter; no free-text search.
- **Check-in QR flow.** That is M6.

## Architecture

### Route group structure

```
src/routes/(app)/
├── (admin)/                              ← existing, Lv30+
│   ├── +layout.server.ts                ← existing Lv30 gate
│   └── admin/events/ ...                ← existing
└── (admin-lv40)/                        ← NEW
    ├── +layout.server.ts                ← Lv40+ gate
    └── admin/
        ├── users/
        │   ├── +page.server.ts          ← load: getUserList; action: ?/updatePermission
        │   └── +page.svelte             ← user list, inline row editing
        └── stats/
            ├── +page.server.ts          ← load: getStatsGlobal
            └── +page.svelte             ← total users card + event table
```

The outer `(app)/+layout.server.ts` already gates unauthenticated access. `(admin-lv40)` adds a second independent layer — `OFFICIAL_ADMIN` (Lv40) and above only. The existing `(admin)` group (Lv30) is untouched.

### Permission gate

```ts
// (app)/(admin-lv40)/+layout.server.ts
import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user || locals.user.permission_level < 40) {
		error(403, '权限不足');
	}
};
```

### Sidebar navigation

Two new entries added to the app shell sidebar, rendered only when `locals.user.permission_level >= 40`. They sit below the existing Lv30 admin links:

| Label    | Route          | Icon        |
| -------- | -------------- | ----------- |
| 用户管理 | `/admin/users` | `Users`     |
| 全局统计 | `/admin/stats` | `BarChart2` |

Since the sidebar is rendered in `(app)/+layout.svelte` with `data.user` from the layout load, the level check is a simple `{#if data.user.permission_level >= 40}` block.

---

## `/admin/users`

### URL shape

```
/admin/users?page=1&sort_by=permission_level&sort_order=desc&level=30
```

All params are optional with sensible defaults (page 1, sort by id ascending, no level filter). Page size is fixed at 20.

### Schema

```ts
// src/lib/schemas/admin-users.ts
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

### Load function

```ts
// (app)/(admin-lv40)/admin/users/+page.server.ts
import { superValidate } from 'sveltekit-superforms';
import { zod } from 'sveltekit-superforms/adapters';
import { userListParamsSchema, updatePermissionSchema } from '$lib/schemas/admin-users';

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

	return {
		users: result.data?.items ?? [],
		total: result.data?.total ?? 0,
		params,
		pageSize: PAGE_SIZE,
		form
	};
};
```

### `?/updatePermission` action

```ts
export const actions = {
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

On success the superforms `onResult` callback calls `invalidateAll()` and resets `editingUserId` to `null`, refreshing the list in place and collapsing the inline edit row. Pattern:

```ts
const { form, enhance } = superForm(data.form, {
	onResult({ result }) {
		if (result.type === 'success') {
			editingUserId = null;
			invalidateAll();
		}
	}
});
```

### Assignable levels

Computed server-side and passed to the page so the client never makes policy decisions:

```ts
// src/lib/permissions.ts (addition)
export function getAssignableLevels(editorLevel: number): number[] {
	if (editorLevel >= 50) return [0, 5, 10, 15, 20, 30, 40, 50];
	if (editorLevel >= 40) return [0, 5, 10, 15, 20, 30];
	return [];
}
```

`load` calls `getAssignableLevels(locals.user.permission_level)` and returns the array. The client renders only those options in the inline `<select>`.

A user cannot edit their own row — the Edit button is hidden when `row.user_id === data.user.user_id`.

### User list UI

DaisyUI `table table-zebra` with these columns:

| Column          | Notes                                                         |
| --------------- | ------------------------------------------------------------- |
| Avatar + 用户名 | `<img>` (or avatar placeholder) + `font-mono` username        |
| 昵称            | `font-sans`                                                   |
| 邮箱            | `font-mono text-sm`                                           |
| 权限等级        | `badge` — view mode; `<select>` + confirm/cancel in edit mode |
| 操作            | Edit button (hidden for self); Confirm/Cancel in edit mode    |

**Sort**: column headers for 用户名 (sort_by=id) and 权限等级 (sort_by=permission_level) are `<a>` links that toggle `sort_order` in the URL. Active sort column shows ↑ / ↓.

**Level filter**: `<select>` above the table with options 全部 | 封禁 | 受限 | 普通用户 | 开发者 | 签到管理员 | 社区活动主办. Navigates on change (no submit button).

**Pagination**: Prev / Next links. Prev hidden on page 1; Next hidden when `(page - 1) * pageSize + users.length >= total`.

**Inline edit state**: `let editingUserId = $state<string | null>(null)` and `let editingLevel = $state<number>(0)` in the component. Clicking Edit sets both; clicking Cancel resets to `null`. The `<form>` for confirm has `method="POST" action="?/updatePermission"` with hidden `user_id` input and a `<select name="permission_level">` showing `assignableLevels`. If `assignableLevels` is empty for a row (shouldn't happen given the Lv40 gate, but defensive), the Edit button is absent.

Error from the action displayed as a `alert alert-error alert-soft` below the table (via superforms `$message`).

---

## `/admin/stats`

### Load function

```ts
// (app)/(admin-lv40)/admin/stats/+page.server.ts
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

### Stats page UI

Two blocks:

**总用户数** — DaisyUI `stat` component inside a `stats` container:

```html
<div class="stats shadow">
	<div class="stat">
		<div class="stat-title">总用户数</div>
		<div class="stat-value">{data.totalUsers.toLocaleString()}</div>
	</div>
</div>
```

**活动报名与签到** — DaisyUI `table`:

| 活动名称     | 报名人数                | 签到人数                   |
| ------------ | ----------------------- | -------------------------- |
| {event.name} | {event.join_count ?? 0} | {event.checkin_count ?? 0} |

Empty state: `<p class="text-base-content/50">暂无活动数据</p>` when `eventJoinCheckin` is empty.

---

## Schemas

New file: `src/lib/schemas/admin-users.ts` (see above). New export added to `src/lib/permissions.ts`: `getAssignableLevels`.

---

## E2E tests

File: `tests/e2e/admin-users.spec.ts` and `tests/e2e/admin-stats.spec.ts`.

**admin-users.spec.ts:**

1. Users list renders with correct rows from mock data
2. Pagination: next page loads with incremented `page` param, prev page link hidden on page 1
3. Sort by permission level: clicking the column header flips `sort_order` in URL
4. Level filter: selecting a level navigates with `level=` param, clears on 全部
5. Inline edit happy path: click Edit → confirm new level → mock returns 200 → row shows updated badge
6. Permission-matrix violation: mock returns 403 on `PATCH /user/update/{id}` → inline error shown
7. Own row: Edit button absent for the logged-in user's own row

**admin-stats.spec.ts:**

1. Stats page renders total users number
2. Event table renders rows from mock `getStatsGlobal` response
3. Empty state shown when `event_join_checkin` is `[]`

**Permission gate tests (in both files):**

- Lv30 user fixture → GET `/admin/users` returns 403 page with "权限不足"

---

## Attention points

- **`getUserList` query params are strings.** The generated SDK types for `GetUserListData.query` have `offset` and `limit` as `string`, not `number`. Always `String(n)` before passing.
- **`patchUserUpdateByUserId` body accepts the full `ServiceUserUserInfoUpdateData`.** Only send `{ permission_level }` — do not inadvertently overwrite other fields.
- **`sort_order` vs `sort_dir`.** The React source used `sort_dir`; the generated SDK type uses `sort_order`. Use the SDK's name.
- **Inline edit and form action coexistence.** The page has one superform instance for `updatePermissionSchema`. Because multiple rows could theoretically be in edit mode (guarded by `editingUserId` state), only one form submission at a time is expected. The `user_id` hidden input must be updated reactively when `editingUserId` changes.
- **Sidebar visibility guard.** The `(admin-lv40)` layout only fires on navigation to those routes — it does not affect the sidebar render. The sidebar's `{#if data.user.permission_level >= 40}` guard must mirror the layout gate independently.
