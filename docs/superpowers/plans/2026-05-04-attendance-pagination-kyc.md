# Attendance Pagination + KYC Detail Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add server-driven URL pagination (50/page) and a KYC detail modal to the attendance admin page, removing the now-redundant KYC status column.

**Architecture:** `+page.server.ts` reads `?page=N`, passes `limit`/`offset` to the API, and returns `total`/`page`/`pageSize` alongside `attendees`. `+page.svelte` renders pagination controls as plain relative `?page=N` anchor links (no JS required) and a native DaisyUI `<dialog>` modal for KYC detail, opened via `showModal()`.

**Tech Stack:** SvelteKit SSR, DaisyUI 5 modal/join/btn, Svelte 5 runes (`$state`, `$derived`), Playwright E2E tests via custom `test`/`mock` fixtures at `tests/e2e/helpers/fixtures` and `tests/e2e/helpers/mock`.

---

### Task 1: Write failing E2E tests for pagination

**Files:**

- Modify: `tests/e2e/admin-events.spec.ts`

These tests fail until Tasks 2 and 3 are complete (server returns `total`, client renders pagination bar).

- [ ] **Step 1: Update the existing `'attendance tab shows table rows'` test**

Locate the test around line 186. Update its mock data: remove `kyc_status` fields (that column is being deleted) and add `total` to the response body:

```typescript
test('attendance tab shows table rows', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await overrideEventGuide();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: [
					{
						attendance_id: 'att1',
						joined_at: '2026-05-01T10:00:00Z',
						checked_in_at: '2026-05-01T10:30:00Z',
						user_info: { user_id: 'u1', username: 'alice', nickname: 'Alice', email: '' }
					},
					{
						attendance_id: 'att2',
						joined_at: '2026-05-02T09:00:00Z',
						checked_in_at: null,
						user_info: { user_id: 'u2', username: 'bob', nickname: 'Bob', email: '' }
					}
				],
				total: 2
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('Alice')).toBeVisible();
	await expect(page.getByText('Bob')).toBeVisible();
});
```

- [ ] **Step 2: Add three new pagination tests after the updated attendance test**

```typescript
test('attendance pagination bar hidden when total fits on one page', async ({
	page,
	superAdminUser
}) => {
	void superAdminUser;
	await overrideEventInfo();
	await overrideEventGuide();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: [
					{
						attendance_id: 'att1',
						joined_at: '2026-05-01T10:00:00Z',
						checked_in_at: null,
						user_info: { user_id: 'u1', username: 'alice', nickname: 'Alice', email: '' }
					}
				],
				total: 1
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText(/第.*页.*共.*页/)).not.toBeVisible();
});

test('attendance page 1 shows next button when total > pageSize', async ({
	page,
	superAdminUser
}) => {
	void superAdminUser;
	await overrideEventInfo();
	await overrideEventGuide();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: Array.from({ length: 50 }, (_, i) => ({
					attendance_id: `att${i}`,
					joined_at: '2026-05-01T10:00:00Z',
					checked_in_at: null,
					user_info: { user_id: `u${i}`, username: `user${i}`, nickname: `User ${i}`, email: '' }
				})),
				total: 75
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('第 1 页 · 共 2 页')).toBeVisible();
	await expect(page.getByRole('link', { name: '下一页' })).toBeVisible();
	await expect(page.getByRole('link', { name: '上一页' })).not.toBeVisible();
});

test('attendance page 2 shows prev button and sends offset=50', async ({
	page,
	superAdminUser
}) => {
	void superAdminUser;
	await overrideEventInfo();
	await overrideEventGuide();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: Array.from({ length: 25 }, (_, i) => ({
					attendance_id: `att${i + 50}`,
					joined_at: '2026-05-01T10:00:00Z',
					checked_in_at: null,
					user_info: {
						user_id: `u${i + 50}`,
						username: `user${i + 50}`,
						nickname: `User ${i + 50}`,
						email: ''
					}
				})),
				total: 75
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance?page=2');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('第 2 页 · 共 2 页')).toBeVisible();
	await expect(page.getByRole('link', { name: '上一页' })).toBeVisible();
	await expect(page.getByRole('link', { name: '下一页' })).not.toBeVisible();
	const reqs = await mock.requests({ method: 'GET', path: '/event/attendance' });
	expect(reqs[0].query.offset).toBe('50');
	expect(reqs[0].query.limit).toBe('50');
});
```

- [ ] **Step 3: Run the new pagination tests to confirm they fail (expected)**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm test:e2e -g 'attendance pagination|attendance page 1|attendance page 2'
```

Expected: FAIL — server doesn't return `total`/`page`/`pageSize` yet and client has no pagination bar.

---

### Task 2: Update `+page.server.ts` — add pagination

**Files:**

- Modify: `src/routes/(app)/(admin)/admin/events/[eventId]/attendance/+page.server.ts`

- [ ] **Step 1: Replace the entire file**

```typescript
import { getEventAttendance } from '$lib/api';
import type { ServiceEventAttendanceListResponse } from '$lib/api/types.gen';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

const PAGE_SIZE = 50;

export const load: PageServerLoad = async (event) => {
	const rawPage = Number(event.url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventAttendance({
			client: api,
			query: {
				event_id: event.params.eventId,
				limit: PAGE_SIZE,
				offset: (page - 1) * PAGE_SIZE
			}
		})
	);
	// The generated type says data?: Array<...> but actual response is
	// { items: Array<...>, total: number } — same mismatch as admin users (c689848).
	const inner = (
		result as unknown as { data?: { items?: ServiceEventAttendanceListResponse[]; total?: number } }
	).data;

	return {
		attendees: inner?.items ?? [],
		total: inner?.total ?? 0,
		page,
		pageSize: PAGE_SIZE
	};
};
```

- [ ] **Step 2: Run `pnpm check` to verify no type errors**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm check
```

Expected: exits 0. SvelteKit regenerates `$types` from the new return shape.

---

### Task 3: Update `+page.svelte` — pagination UI, remove KYC status column

**Files:**

- Modify: `src/routes/(app)/(admin)/admin/events/[eventId]/attendance/+page.svelte`

- [ ] **Step 1: Replace the entire file with pagination wired up (KYC button placeholder for now)**

```svelte
<script lang="ts">
	import dayjs from '$lib/dayjs';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	const totalPages = $derived(Math.ceil(data.total / data.pageSize));
	const hasNextPage = $derived(
		(data.page - 1) * data.pageSize + data.attendees.length < data.total
	);
</script>

<div>
	<div class="mb-4">
		<span class="text-sm text-base-content/60">出席名单 ({data.total})</span>
	</div>

	{#if data.attendees.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无出席记录。</p>
			</div>
		</div>
	{:else}
		<div class="overflow-x-auto">
			<table class="table table-sm">
				<thead>
					<tr>
						<th>用户名</th>
						<th>报名时间</th>
						<th class="text-center">KYC</th>
						<th class="text-center">签到</th>
					</tr>
				</thead>
				<tbody>
					{#each data.attendees as a (a.attendance_id)}
						<tr>
							<td class="font-mono text-sm">{a.user_info.nickname ?? a.user_info.username}</td>
							<td class="font-mono text-xs text-base-content/50">
								{a.joined_at ? dayjs.utc(a.joined_at).format('MM-DD HH:mm') : '—'}
							</td>
							<td class="text-center">
								<span class="text-base-content/30">—</span>
							</td>
							<td class="text-center">
								{#if a.checked_in_at}
									<span class="text-success">✓</span>
								{:else}
									<span class="text-base-content/30">—</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Pagination — mirrors admin/users pattern; hidden when only one page -->
		{#if totalPages > 1}
			<div class="mt-4 flex items-center justify-between">
				<span class="font-mono text-xs text-base-content/40">
					第 {data.page} 页 · 共 {totalPages} 页
				</span>
				<div class="join">
					{#if data.page > 1}
						<a href="?page={data.page - 1}" class="btn join-item btn-sm" aria-label="上一页">«</a>
					{/if}
					{#if hasNextPage}
						<a href="?page={data.page + 1}" class="btn join-item btn-sm" aria-label="下一页">»</a>
					{/if}
				</div>
			</div>
		{/if}
	{/if}
</div>
```

- [ ] **Step 2: Run `pnpm check`**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm check
```

Expected: exits 0.

---

### Task 4: Run pagination E2E tests — verify they pass

- [ ] **Step 1: Run all attendance-related tests**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm test:e2e -g 'attendance'
```

Expected: the 5 attendance tests pass (`attendance tab shows table rows`, `attendance pagination bar hidden`, `attendance page 1 shows next button`, `attendance page 2 shows prev button`, plus any pre-existing stats test that uses the same helper). The KYC tests don't exist yet so nothing fails there.

If a test fails, read the error and fix before continuing.

---

### Task 5: Write failing E2E tests for KYC modal

**Files:**

- Modify: `tests/e2e/admin-events.spec.ts`

- [ ] **Step 1: Add three KYC modal tests after the pagination tests**

```typescript
test('attendance KYC button absent when kyc_info is null', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await overrideEventGuide();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: [
					{
						attendance_id: 'att1',
						joined_at: '2026-05-01T10:00:00Z',
						checked_in_at: null,
						kyc_info: null,
						user_info: { user_id: 'u1', username: 'alice', nickname: 'Alice', email: '' }
					}
				],
				total: 1
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('button', { name: 'KYC 信息' })).not.toBeVisible();
});

test('attendance KYC passport modal shows fields', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await overrideEventGuide();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: [
					{
						attendance_id: 'att1',
						joined_at: '2026-05-01T10:00:00Z',
						checked_in_at: null,
						kyc_type: 'passport',
						kyc_info: {
							given_names: 'John',
							surname: 'Doe',
							nationality: 'USA',
							date_of_birth: '1990-01-01',
							document_type: 'PASSPORT',
							document_number: 'A1234567',
							expiry_date: '2030-01-01'
						},
						user_info: { user_id: 'u1', username: 'alice', nickname: 'Alice', email: '' }
					}
				],
				total: 1
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'KYC 信息' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.getByText('John')).toBeVisible();
	await expect(page.getByText('Doe')).toBeVisible();
	await expect(page.getByText('A1234567')).toBeVisible();
});

test('attendance KYC cnrid modal shows fields', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await overrideEventGuide();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: [
					{
						attendance_id: 'att1',
						joined_at: '2026-05-01T10:00:00Z',
						checked_in_at: null,
						kyc_type: 'cnrid',
						kyc_info: {
							legal_name: '张三',
							resident_id: '11010119900101001X'
						},
						user_info: { user_id: 'u1', username: 'alice', nickname: 'Alice', email: '' }
					}
				],
				total: 1
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'KYC 信息' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.getByText('张三')).toBeVisible();
	await expect(page.getByText('11010119900101001X')).toBeVisible();
});
```

- [ ] **Step 2: Run the KYC tests to confirm they fail (expected)**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm test:e2e -g 'attendance KYC'
```

Expected: FAIL — the KYC column still shows `—` for all rows; no modal exists yet.

---

### Task 6: Implement KYC modal in `+page.svelte`

**Files:**

- Modify: `src/routes/(app)/(admin)/admin/events/[eventId]/attendance/+page.svelte`

- [ ] **Step 1: Replace the entire file with the complete implementation**

```svelte
<script lang="ts">
	import dayjs from '$lib/dayjs';
	import type { PageData } from './$types';

	// KYC field shapes — kyc_info is typed as unknown in the generated SDK
	interface PassportInfo {
		given_names: string;
		surname: string;
		nationality: string;
		date_of_birth: string;
		document_type: string;
		document_number: string;
		expiry_date: string;
	}

	interface CnridInfo {
		legal_name: string;
		resident_id: string;
	}

	const { data }: { data: PageData } = $props();

	const totalPages = $derived(Math.ceil(data.total / data.pageSize));
	const hasNextPage = $derived(
		(data.page - 1) * data.pageSize + data.attendees.length < data.total
	);

	// bind:this does not require $state for element refs in Svelte 5 runes mode
	let kycDialog: HTMLDialogElement | undefined;
	let kycTarget = $state<(typeof data.attendees)[0] | null>(null);

	function openKyc(a: (typeof data.attendees)[0]) {
		kycTarget = a;
		kycDialog?.showModal();
	}
</script>

<div>
	<div class="mb-4">
		<span class="text-sm text-base-content/60">出席名单 ({data.total})</span>
	</div>

	{#if data.attendees.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无出席记录。</p>
			</div>
		</div>
	{:else}
		<div class="overflow-x-auto">
			<table class="table table-sm">
				<thead>
					<tr>
						<th>用户名</th>
						<th>报名时间</th>
						<th class="text-center">KYC</th>
						<th class="text-center">签到</th>
					</tr>
				</thead>
				<tbody>
					{#each data.attendees as a (a.attendance_id)}
						<tr>
							<td class="font-mono text-sm">{a.user_info.nickname ?? a.user_info.username}</td>
							<td class="font-mono text-xs text-base-content/50">
								{a.joined_at ? dayjs.utc(a.joined_at).format('MM-DD HH:mm') : '—'}
							</td>
							<td class="text-center">
								{#if a.kyc_info != null}
									<button class="btn font-mono btn-ghost btn-xs" onclick={() => openKyc(a)}>
										KYC 信息
									</button>
								{:else}
									<span class="text-base-content/30">—</span>
								{/if}
							</td>
							<td class="text-center">
								{#if a.checked_in_at}
									<span class="text-success">✓</span>
								{:else}
									<span class="text-base-content/30">—</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Pagination — mirrors admin/users pattern; hidden when only one page -->
		{#if totalPages > 1}
			<div class="mt-4 flex items-center justify-between">
				<span class="font-mono text-xs text-base-content/40">
					第 {data.page} 页 · 共 {totalPages} 页
				</span>
				<div class="join">
					{#if data.page > 1}
						<a href="?page={data.page - 1}" class="btn join-item btn-sm" aria-label="上一页">«</a>
					{/if}
					{#if hasNextPage}
						<a href="?page={data.page + 1}" class="btn join-item btn-sm" aria-label="下一页">»</a>
					{/if}
				</div>
			</div>
		{/if}
	{/if}
</div>

<!-- KYC detail modal — closed by clicking the backdrop (form method="dialog") -->
<dialog bind:this={kycDialog} class="modal">
	<div class="modal-box">
		{#if kycTarget != null}
			<h3 class="mb-4 font-bold">
				KYC 信息 — <span class="font-mono"
					>{kycTarget.user_info.nickname ?? kycTarget.user_info.username}</span
				>
			</h3>
			{#if kycTarget.kyc_type === 'passport'}
				{@const info = kycTarget.kyc_info as unknown as PassportInfo}
				<div class="divide-y rounded-box border text-sm">
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">名</span><span class="font-mono"
							>{info.given_names || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">姓</span><span class="font-mono"
							>{info.surname || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">国籍</span><span class="font-mono"
							>{info.nationality || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">出生日期</span><span class="font-mono"
							>{info.date_of_birth || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">证件类型</span><span class="font-mono"
							>{info.document_type || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">证件号码</span><span class="font-mono"
							>{info.document_number || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">到期日期</span><span class="font-mono"
							>{info.expiry_date || '—'}</span
						>
					</div>
				</div>
			{:else if kycTarget.kyc_type === 'cnrid'}
				{@const info = kycTarget.kyc_info as unknown as CnridInfo}
				<div class="divide-y rounded-box border text-sm">
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">姓名</span><span class="font-mono"
							>{info.legal_name || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">身份证号</span><span class="font-mono"
							>{info.resident_id || '—'}</span
						>
					</div>
				</div>
			{:else}
				<pre class="overflow-auto rounded-box bg-base-200 p-4 text-xs">{JSON.stringify(
						kycTarget.kyc_info,
						null,
						2
					)}</pre>
			{/if}
		{/if}
	</div>
	<form method="dialog" class="modal-backdrop">
		<button>close</button>
	</form>
</dialog>
```

- [ ] **Step 2: Run `pnpm check`**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm check
```

Expected: exits 0.

---

### Task 7: Run all attendance E2E tests

- [ ] **Step 1: Run the full attendance suite**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm test:e2e -g 'attendance'
```

Expected: all 8 attendance tests pass. If any fail, read the error message and fix before continuing.

---

### Task 8: Lint, check, and commit

- [ ] **Step 1: Run lint fix**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm lint:fix
```

- [ ] **Step 2: Run final type check**

```bash
cd /home/nvirellia/Projects/cms-client && pnpm check
```

Expected: exits 0.

- [ ] **Step 3: Commit all changed files**

```bash
cd /home/nvirellia/Projects/cms-client && git add \
  "src/routes/(app)/(admin)/admin/events/[eventId]/attendance/+page.server.ts" \
  "src/routes/(app)/(admin)/admin/events/[eventId]/attendance/+page.svelte" \
  tests/e2e/admin-events.spec.ts \
  docs/superpowers/specs/2026-05-04-attendance-pagination-kyc-design.md \
  docs/superpowers/plans/2026-05-04-attendance-pagination-kyc.md && \
git commit -m "$(cat <<'EOF'
feat: add pagination and KYC detail modal to attendance page

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```
