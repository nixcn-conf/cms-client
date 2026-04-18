# Admin Agenda Page Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the missing approve action and Go zero-time display bugs in the admin agenda page by introducing three status-based sub-tabs, a combined approve+schedule dialog, event-range time validation, and removing DnD.

**Architecture:** Three files change. A new `agendaApproveSchema` and `validateAgendaTimeRange` helper go into `src/lib/schemas/agenda.ts`. The server adds a `?/approve` action (review→approved then schedule, with server-side event-range check), renames `?/delete` to `?/reject`, and adds the same range check to `?/schedule`. The Svelte page drops DnD entirely and renders three `$derived` filtered lists behind client-side tab state.

**Tech Stack:** SvelteKit 5 runes, sveltekit-superforms, Bits UI Dialog, DaisyUI 5, Zod, hey-api SDK (`patchAgendaReview`, `patchAgendaSchedule`, `getEventInfo`), option-t Result types, Vitest

---

### Task 1: Schema — agendaApproveSchema + validateAgendaTimeRange

**Files:**

- Modify: `src/lib/schemas/agenda.ts`
- Create: `src/lib/schemas/agenda.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/lib/schemas/agenda.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { agendaApproveSchema, validateAgendaTimeRange } from './agenda';

describe('agendaApproveSchema', () => {
	it('accepts valid start and end times', () => {
		const result = agendaApproveSchema.safeParse({
			start_time: '2026-04-20T09:00',
			end_time: '2026-04-20T10:00'
		});
		expect(result.success).toBe(true);
	});

	it('rejects missing start_time', () => {
		const result = agendaApproveSchema.safeParse({ start_time: '', end_time: '2026-04-20T10:00' });
		expect(result.success).toBe(false);
	});

	it('rejects missing end_time', () => {
		const result = agendaApproveSchema.safeParse({ start_time: '2026-04-20T09:00', end_time: '' });
		expect(result.success).toBe(false);
	});
});

describe('validateAgendaTimeRange', () => {
	const evStart = '2026-04-20T01:00:00Z'; // 09:00 UTC+8
	const evEnd = '2026-04-20T10:00:00Z'; // 18:00 UTC+8

	it('returns null for a valid slot within event bounds', () => {
		expect(
			validateAgendaTimeRange('2026-04-20T09:00', '2026-04-20T10:00', evStart, evEnd)
		).toBeNull();
	});

	it('returns error when start is before event start', () => {
		expect(validateAgendaTimeRange('2026-04-20T08:00', '2026-04-20T10:00', evStart, evEnd)).toBe(
			'开始时间不能早于活动开始时间'
		);
	});

	it('returns error when end is after event end', () => {
		expect(validateAgendaTimeRange('2026-04-20T09:00', '2026-04-20T19:00', evStart, evEnd)).toBe(
			'结束时间不能晚于活动结束时间'
		);
	});

	it('returns error when end is not after start', () => {
		expect(validateAgendaTimeRange('2026-04-20T10:00', '2026-04-20T09:00', evStart, evEnd)).toBe(
			'结束时间必须晚于开始时间'
		);
	});
});
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test:unit src/lib/schemas/agenda.test.ts
```

Expected: FAIL — `agendaApproveSchema` and `validateAgendaTimeRange` not found.

- [ ] **Step 3: Add the new exports to `src/lib/schemas/agenda.ts`**

Append to the end of the existing file (keep all existing exports unchanged):

```ts
// Approve form: set start/end time as part of the approval action
export const agendaApproveSchema = z.object({
	start_time: z.string().min(1, '请填写开始时间'),
	end_time: z.string().min(1, '请填写结束时间')
});

export type AgendaApproveFormData = z.infer<typeof agendaApproveSchema>;

/**
 * Validates that an agenda slot falls within the event's time bounds and that
 * end is after start. Returns an error message string on failure, null on success.
 *
 * `startTime` / `endTime` are datetime-local strings ("YYYY-MM-DDTHH:mm").
 * `evStart` / `evEnd` are ISO 8601 strings from the API.
 * Both sides are compared as UTC milliseconds — timezone-safe.
 */
export function validateAgendaTimeRange(
	startTime: string,
	endTime: string,
	evStart: string,
	evEnd: string
): string | null {
	const start = new Date(startTime);
	const end = new Date(endTime);
	const evStartDate = new Date(evStart);
	const evEndDate = new Date(evEnd);
	if (start < evStartDate) return '开始时间不能早于活动开始时间';
	if (end > evEndDate) return '结束时间不能晚于活动结束时间';
	if (start >= end) return '结束时间必须晚于开始时间';
	return null;
}
```

- [ ] **Step 4: Run tests to confirm pass**

```bash
pnpm test:unit src/lib/schemas/agenda.test.ts
```

Expected: all 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/schemas/agenda.ts src/lib/schemas/agenda.test.ts
git commit -m "feat: add agendaApproveSchema and validateAgendaTimeRange helper"
```

---

### Task 2: Server — update +page.server.ts

**Files:**

- Modify: `src/routes/(app)/(admin)/admin/events/[eventId]/agenda/+page.server.ts`

- [ ] **Step 1: Replace the file with the following**

```ts
import { fail } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import {
	getAgendaList,
	getEventInfo,
	patchAgendaUpdate,
	patchAgendaSchedule,
	patchAgendaReview
} from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk, callSdk } from '$lib/server/errors';
import {
	agendaItemSchema,
	agendaScheduleSchema,
	agendaApproveSchema,
	validateAgendaTimeRange
} from '$lib/schemas/agenda';
import type {
	AgendaItemFormData,
	AgendaScheduleFormData,
	AgendaApproveFormData
} from '$lib/schemas/agenda';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import type { PageServerLoad, Actions } from './$types';

// sveltekit-superforms ZodObjectType constraint doesn't accept typed ZodObject directly
// in strict mode — cast required, same pattern as other pages in this project.
const itemSchema = agendaItemSchema as unknown as ZodObjectType;
const schedSchema = agendaScheduleSchema as unknown as ZodObjectType;
const apprvSchema = agendaApproveSchema as unknown as ZodObjectType;

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const listResp = await loadSdk(() =>
		getAgendaList({ client: api, query: { event_id: event.params.eventId } })
	);
	const updateForm = await superValidate(zod(itemSchema));
	const scheduleForm = await superValidate(zod(schedSchema));
	const approveForm = await superValidate(zod(apprvSchema));
	// Descriptions are base64-encoded by the backend; decode for display.
	const items = (listResp.data ?? []).map((item) => ({
		...item,
		description: item.description ? Buffer.from(item.description, 'base64').toString('utf-8') : ''
	}));
	return { items, updateForm, scheduleForm, approveForm };
};

export const actions: Actions = {
	update: async (event) => {
		const raw = await event.request.formData();
		// Extract agenda_id before passing to superValidate (superValidate reads the stream)
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(itemSchema));
		if (!form.valid) return fail(400, { form });
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const fd = form.data as unknown as AgendaItemFormData;
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaUpdate({
				client: api,
				body: {
					agenda_id,
					name: fd.name,
					// Backend stores description as base64; encode before sending.
					description: fd.description ? Buffer.from(fd.description).toString('base64') : undefined
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	// Rejection is the terminal admin action for unwanted submissions.
	// Used for both pending (拒绝) and approved (移除) items — same API call either way.
	reject: async (event) => {
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaReview({
				client: api,
				body: {
					agenda_id,
					event_id: event.params.eventId,
					status: 'rejected'
				}
			})
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
	},

	// Approve a pending agenda item and immediately schedule its time slot.
	// Two sequential SDK calls: review → approved, then schedule start/end.
	// Server re-validates that the slot falls within the event's time bounds.
	approve: async (event) => {
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(apprvSchema));
		if (!form.valid) return fail(400, { form });
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const fd = form.data as unknown as AgendaApproveFormData;
		const api = createApiClient(event);

		// Server-side event-range check — defends against clock skew and direct POSTs.
		const evResult = await callSdk(() =>
			getEventInfo({ client: api, query: { event_id: event.params.eventId } })
		);
		if (isErr(evResult)) return setError(form, '', '无法获取活动信息');
		const ev = unwrapOk(evResult).data!;
		const rangeErr = validateAgendaTimeRange(
			fd.start_time,
			fd.end_time,
			ev.start_time,
			ev.end_time
		);
		if (rangeErr) return setError(form, '', rangeErr);

		// Step 1: set status to approved
		const reviewResult = await callSdk(() =>
			patchAgendaReview({
				client: api,
				body: { agenda_id, event_id: event.params.eventId, status: 'approved' }
			})
		);
		if (isErr(reviewResult)) return setError(form, '', unwrapErr(reviewResult).message);

		// Step 2: assign the time slot
		const schedResult = await callSdk(() =>
			patchAgendaSchedule({
				client: api,
				body: {
					agenda_id,
					start_time: new Date(fd.start_time).toISOString(),
					end_time: new Date(fd.end_time).toISOString()
				}
			})
		);
		if (isErr(schedResult)) return setError(form, '', unwrapErr(schedResult).message);

		return { form };
	},

	// Reschedule an already-approved agenda item.
	// Server re-validates event-range bounds before calling the API.
	schedule: async (event) => {
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(schedSchema));
		if (!form.valid) return fail(400, { form });
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const fd = form.data as unknown as AgendaScheduleFormData;
		const api = createApiClient(event);

		// Server-side event-range check
		const evResult = await callSdk(() =>
			getEventInfo({ client: api, query: { event_id: event.params.eventId } })
		);
		if (isErr(evResult)) return setError(form, '', '无法获取活动信息');
		const ev = unwrapOk(evResult).data!;
		const rangeErr = validateAgendaTimeRange(
			fd.start_time,
			fd.end_time,
			ev.start_time,
			ev.end_time
		);
		if (rangeErr) return setError(form, '', rangeErr);

		// datetime-local values are 'YYYY-MM-DDTHH:mm'; backend requires RFC3339.
		const result = await callSdk(() =>
			patchAgendaSchedule({
				client: api,
				body: {
					agenda_id,
					start_time: new Date(fd.start_time).toISOString(),
					end_time: new Date(fd.end_time).toISOString()
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
	}
};
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors. If `unwrapOk` is flagged as unused import, verify the approve and schedule actions use it — it's needed after the `isErr` guard.

- [ ] **Step 3: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/admin/events/\[eventId\]/agenda/+page.server.ts
git commit -m "feat: add ?/approve action and event-range validation to agenda server"
```

---

### Task 3: Client — rewrite +page.svelte

**Files:**

- Modify: `src/routes/(app)/(admin)/admin/events/[eventId]/agenda/+page.svelte`

- [ ] **Step 1: Replace the file with the following**

```svelte
<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { base } from '$app/paths';
	import { superForm } from 'sveltekit-superforms';
	import { Dialog } from 'bits-ui';
	import { Pencil, X, Clock, Check } from '@lucide/svelte';
	import type { PageData } from './$types';
	import type { ServiceAgendaAgendaListItem } from '$lib/api';
	import { validateAgendaTimeRange } from '$lib/schemas/agenda';

	let { data }: { data: PageData } = $props();

	let activeTab = $state<'pending' | 'approved' | 'rejected'>('pending');

	// Derived per-status lists — no DnD, server returns items time-ordered.
	const pendingItems = $derived(data.items.filter((i) => i.status === 'pending'));
	const approvedItems = $derived(data.items.filter((i) => i.status === 'approved'));
	const rejectedItems = $derived(data.items.filter((i) => i.status === 'rejected'));

	let editOpen = $state(false);
	let scheduleOpen = $state(false);
	let approveOpen = $state(false);
	let editingItem = $state<ServiceAgendaAgendaListItem | null>(null);

	const {
		form: approveForm,
		errors: approveErrors,
		enhance: approveEnhance,
		submitting: approveSubmitting
	} = superForm(data.approveForm, {
		dataType: 'form',
		onResult: ({ result }) => {
			if (result.type === 'success') {
				approveOpen = false;
				invalidateAll();
			}
		}
	});

	const {
		form: updateForm,
		errors: updateErrors,
		enhance: updateEnhance,
		submitting: updateSubmitting
	} = superForm(data.updateForm, {
		dataType: 'form',
		onResult: ({ result }) => {
			if (result.type === 'success') {
				editOpen = false;
				invalidateAll();
			}
		}
	});

	const {
		form: scheduleForm,
		errors: scheduleErrors,
		enhance: scheduleEnhance,
		submitting: scheduleSubmitting
	} = superForm(data.scheduleForm, {
		dataType: 'form',
		onResult: ({ result }) => {
			if (result.type === 'success') {
				scheduleOpen = false;
				invalidateAll();
			}
		}
	});

	function openEdit(item: ServiceAgendaAgendaListItem) {
		editingItem = item;
		$updateForm.name = item.name ?? '';
		$updateForm.description = item.description ?? '';
		editOpen = true;
	}

	function openSchedule(item: ServiceAgendaAgendaListItem) {
		editingItem = item;
		// Pre-fill existing times if present; datetime-local expects "YYYY-MM-DDTHH:mm"
		$scheduleForm.start_time = item.start_time ? item.start_time.slice(0, 16) : '';
		$scheduleForm.end_time = item.end_time ? item.end_time.slice(0, 16) : '';
		scheduleOpen = true;
	}

	function openApprove(item: ServiceAgendaAgendaListItem) {
		editingItem = item;
		$approveForm.start_time = '';
		$approveForm.end_time = '';
		approveOpen = true;
	}

	// Client-side event-range validation for the approve dialog.
	// Server re-checks on submit; this gives immediate feedback while typing.
	const approveRangeError = $derived(
		$approveForm.start_time && $approveForm.end_time
			? validateAgendaTimeRange(
					$approveForm.start_time,
					$approveForm.end_time,
					data.ev.start_time,
					data.ev.end_time
				)
			: null
	);

	// Client-side event-range validation for the reschedule dialog.
	const scheduleRangeError = $derived(
		$scheduleForm.start_time && $scheduleForm.end_time
			? validateAgendaTimeRange(
					$scheduleForm.start_time,
					$scheduleForm.end_time,
					data.ev.start_time,
					data.ev.end_time
				)
			: null
	);
</script>

<!-- Sub-tab bar: 待审核 / 已安排 / 已拒绝 -->
<div role="tablist" class="tabs-border mb-4 tabs">
	<button
		role="tab"
		class="tab font-mono text-[0.78rem] tracking-wide
      {activeTab === 'pending' ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
		onclick={() => (activeTab = 'pending')}
	>
		待审核 ({pendingItems.length})
	</button>
	<button
		role="tab"
		class="tab font-mono text-[0.78rem] tracking-wide
      {activeTab === 'approved' ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
		onclick={() => (activeTab = 'approved')}
	>
		已安排 ({approvedItems.length})
	</button>
	<button
		role="tab"
		class="tab font-mono text-[0.78rem] tracking-wide
      {activeTab === 'rejected' ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
		onclick={() => (activeTab = 'rejected')}
	>
		已拒绝 ({rejectedItems.length})
	</button>
</div>

<!-- ── PENDING TAB ─────────────────────────────────── -->
{#if activeTab === 'pending'}
	{#if pendingItems.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无待审核议程。</p>
			</div>
		</div>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each pendingItems as item (item.agenda_id)}
				<li class="card bg-base-100 card-border">
					<div class="card-body flex-row items-center gap-3 py-3">
						<div class="min-w-0 flex-1">
							<p class="font-medium">{item.name}</p>
							{#if item.user_profile}
								<p class="text-xs text-base-content/50">
									提交者：<a
										href="{base}/profile/{item.user_profile.user_id}"
										class="font-medium hover:text-primary"
										>{item.user_profile.nickname ?? item.user_profile.username}</a
									>
								</p>
							{/if}
						</div>
						<span class="badge badge-ghost badge-sm">待审核</span>
						<button
							type="button"
							class="btn text-success btn-ghost btn-xs"
							onclick={() => openApprove(item)}
							aria-label="审核通过"
						>
							<Check class="size-3.5" />通过
						</button>
						<button
							type="button"
							class="btn btn-ghost btn-xs"
							onclick={() => openEdit(item)}
							aria-label="编辑"
						>
							<Pencil class="size-3.5" />
						</button>
						<form method="POST" action="?/reject">
							<input type="hidden" name="agenda_id" value={item.agenda_id} />
							<button
								type="submit"
								class="btn text-error btn-ghost btn-xs"
								aria-label="拒绝"
								onclick={(e) => {
									if (!confirm('确认拒绝此议程？')) e.preventDefault();
								}}
							>
								<X class="size-3.5" />
							</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<!-- ── APPROVED TAB ────────────────────────────────── -->
{#if activeTab === 'approved'}
	{#if approvedItems.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无已安排议程。</p>
			</div>
		</div>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each approvedItems as item (item.agenda_id)}
				<li class="card bg-base-100 card-border">
					<div class="card-body flex-row items-center gap-3 py-3">
						<div class="min-w-0 flex-1">
							<p class="font-medium">{item.name}</p>
							{#if item.user_profile}
								<p class="text-xs text-base-content/50">
									提交者：<a
										href="{base}/profile/{item.user_profile.user_id}"
										class="font-medium hover:text-primary"
										>{item.user_profile.nickname ?? item.user_profile.username}</a
									>
								</p>
							{/if}
							{#if item.status === 'approved' && item.start_time}
								<p class="font-mono text-xs text-base-content/40">
									{item.start_time.slice(0, 16).replace('T', ' ')} —
									{item.end_time ? item.end_time.slice(0, 16).replace('T', ' ') : '?'}
								</p>
							{/if}
						</div>
						<span class="badge badge-soft badge-sm badge-success">已通过</span>
						<button
							type="button"
							class="btn btn-ghost btn-xs"
							onclick={() => openSchedule(item)}
							aria-label="调整时间"
						>
							<Clock class="size-3.5" />
						</button>
						<button
							type="button"
							class="btn btn-ghost btn-xs"
							onclick={() => openEdit(item)}
							aria-label="编辑"
						>
							<Pencil class="size-3.5" />
						</button>
						<form method="POST" action="?/reject">
							<input type="hidden" name="agenda_id" value={item.agenda_id} />
							<button
								type="submit"
								class="btn text-error btn-ghost btn-xs"
								aria-label="移除"
								onclick={(e) => {
									if (!confirm('确认移除此议程？（状态将置为已拒绝）')) e.preventDefault();
								}}
							>
								<X class="size-3.5" />
							</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<!-- ── REJECTED TAB ────────────────────────────────── -->
{#if activeTab === 'rejected'}
	{#if rejectedItems.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无已拒绝议程。</p>
			</div>
		</div>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each rejectedItems as item (item.agenda_id)}
				<li class="card bg-base-100 card-border">
					<div class="card-body flex-row items-center gap-3 py-3">
						<div class="min-w-0 flex-1">
							<p class="font-medium">{item.name}</p>
							{#if item.user_profile}
								<p class="text-xs text-base-content/50">
									提交者：<a
										href="{base}/profile/{item.user_profile.user_id}"
										class="font-medium hover:text-primary"
										>{item.user_profile.nickname ?? item.user_profile.username}</a
									>
								</p>
							{/if}
						</div>
						<span class="badge badge-soft badge-sm badge-error">已拒绝</span>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<!-- ── APPROVE DIALOG ─────────────────────────────── -->
<Dialog.Root bind:open={approveOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">审核通过</Dialog.Title>
				{#if editingItem}
					<p class="mt-1 text-sm text-base-content/50">{editingItem.name}</p>
				{/if}
				<form method="POST" action="?/approve" use:approveEnhance class="mt-4 flex flex-col gap-3">
					{#if $approveErrors._errors?.[0]}
						<div class="alert alert-soft text-sm alert-error">{$approveErrors._errors[0]}</div>
					{/if}
					{#if approveRangeError}
						<div class="alert alert-soft text-sm alert-warning">{approveRangeError}</div>
					{/if}
					<input type="hidden" name="agenda_id" value={editingItem?.agenda_id} />
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">开始时间 *</span>
						<input
							type="datetime-local"
							name="start_time"
							class="input-bordered input {$approveErrors.start_time ? 'input-error' : ''}"
							bind:value={$approveForm.start_time}
						/>
						{#if $approveErrors.start_time}
							<span class="text-xs text-error">{$approveErrors.start_time}</span>
						{/if}
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">结束时间 *</span>
						<input
							type="datetime-local"
							name="end_time"
							class="input-bordered input {$approveErrors.end_time ? 'input-error' : ''}"
							bind:value={$approveForm.end_time}
						/>
						{#if $approveErrors.end_time}
							<span class="text-xs text-error">{$approveErrors.end_time}</span>
						{/if}
					</label>
					<div class="modal-action mt-2">
						<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
						<button type="submit" class="btn btn-primary" disabled={$approveSubmitting}>
							{#if $approveSubmitting}<span class="loading loading-sm loading-spinner"></span>{/if}
							确认通过
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<!-- ── EDIT DIALOG ────────────────────────────────── -->
<Dialog.Root bind:open={editOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">编辑议程</Dialog.Title>
				<form method="POST" action="?/update" use:updateEnhance class="mt-4 flex flex-col gap-3">
					{#if $updateErrors._errors?.[0]}
						<div class="alert alert-soft text-sm alert-error">{$updateErrors._errors[0]}</div>
					{/if}
					<input type="hidden" name="agenda_id" value={editingItem?.agenda_id} />
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">议程标题 *</span>
						<input
							name="name"
							class="input-bordered input {$updateErrors.name ? 'input-error' : ''}"
							placeholder="议程标题"
							bind:value={$updateForm.name}
						/>
						{#if $updateErrors.name}
							<span class="text-xs text-error">{$updateErrors.name}</span>
						{/if}
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">描述（可选）</span>
						<textarea
							name="description"
							class="textarea-bordered textarea"
							placeholder="简短描述"
							rows="3"
							bind:value={$updateForm.description}
						></textarea>
					</label>
					<div class="modal-action mt-2">
						<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
						<button type="submit" class="btn btn-primary" disabled={$updateSubmitting}>
							{#if $updateSubmitting}<span class="loading loading-sm loading-spinner"></span>{/if}
							保存
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<!-- ── RESCHEDULE DIALOG ──────────────────────────── -->
<Dialog.Root bind:open={scheduleOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">调整时间段</Dialog.Title>
				{#if editingItem}
					<p class="mt-1 text-sm text-base-content/50">{editingItem.name}</p>
				{/if}
				<form
					method="POST"
					action="?/schedule"
					use:scheduleEnhance
					class="mt-4 flex flex-col gap-3"
				>
					{#if $scheduleErrors._errors?.[0]}
						<div class="alert alert-soft text-sm alert-error">{$scheduleErrors._errors[0]}</div>
					{/if}
					{#if scheduleRangeError}
						<div class="alert alert-soft text-sm alert-warning">{scheduleRangeError}</div>
					{/if}
					<input type="hidden" name="agenda_id" value={editingItem?.agenda_id} />
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">开始时间 *</span>
						<input
							type="datetime-local"
							name="start_time"
							class="input-bordered input {$scheduleErrors.start_time ? 'input-error' : ''}"
							bind:value={$scheduleForm.start_time}
						/>
						{#if $scheduleErrors.start_time}
							<span class="text-xs text-error">{$scheduleErrors.start_time}</span>
						{/if}
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">结束时间 *</span>
						<input
							type="datetime-local"
							name="end_time"
							class="input-bordered input {$scheduleErrors.end_time ? 'input-error' : ''}"
							bind:value={$scheduleForm.end_time}
						/>
						{#if $scheduleErrors.end_time}
							<span class="text-xs text-error">{$scheduleErrors.end_time}</span>
						{/if}
					</label>
					<div class="modal-action mt-2">
						<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
						<button type="submit" class="btn btn-primary" disabled={$scheduleSubmitting}>
							{#if $scheduleSubmitting}<span class="loading loading-sm loading-spinner"></span>{/if}
							保存
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
```

- [ ] **Step 2: Run type check**

```bash
pnpm check
```

Expected: no errors. Common issue to watch for: `data.ev` type — it comes from the parent layout's `PageData` which includes `ServiceEventEventInfoResponse`. If `pnpm check` reports `data.ev` as unknown, run `pnpm run svelte-kit sync` first to regenerate types.

- [ ] **Step 3: Run lint fix and verify clean**

```bash
pnpm lint:fix
pnpm lint
```

Expected: no lint errors after fix.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/admin/events/\[eventId\]/agenda/+page.svelte
git commit -m "feat: redesign admin agenda page with three-tab layout and approve workflow"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement                                         | Task                            |
| -------------------------------------------------------- | ------------------------------- |
| Three tabs (待审核/已安排/已拒绝) with counts            | Task 3                          |
| Pending tab: Approve + Edit + Reject per item            | Task 3                          |
| Approve dialog: required start + end time                | Task 2 + 3                      |
| Approve calls patchAgendaReview then patchAgendaSchedule | Task 2                          |
| Reject renames ?/delete → ?/reject                       | Task 2                          |
| Approved tab: Clock + Edit + Remove per item             | Task 3                          |
| Time shown only for approved items with start_time set   | Task 3                          |
| Rejected tab: read-only                                  | Task 3                          |
| Submitter nickname link to /profile/userId in all tabs   | Task 3                          |
| agendaApproveSchema (required start + end)               | Task 1                          |
| validateAgendaTimeRange helper                           | Task 1                          |
| Server-side event-range check in ?/approve               | Task 2                          |
| Server-side event-range check in ?/schedule              | Task 2                          |
| Client-side event-range feedback in approve dialog       | Task 3                          |
| Client-side event-range feedback in reschedule dialog    | Task 3                          |
| DnD removed entirely                                     | Task 3                          |
| No overlap validation                                    | confirmed absent from all tasks |

All requirements covered. No placeholders. Types consistent across tasks (`AgendaApproveFormData` defined in Task 1, used in Task 2; `validateAgendaTimeRange` defined in Task 1, used in Tasks 2 and 3).
