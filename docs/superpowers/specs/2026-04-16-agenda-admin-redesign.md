# Admin Agenda Page Redesign (Design Spec)

Status: **Draft** — 2026-04-16. Fixes two bugs in the admin agenda page and redesigns the list structure to support a proper approve → schedule workflow.

## Problem

Two issues in `/admin/events/[eventId]/agenda/`:

1. **Missing approve action.** `patchAgendaReview` exists in the SDK with `status: 'approved' | 'rejected'`, but only the rejected path was wired up (via the "delete" button). There was no way to approve a submission.

2. **Go zero-time displayed.** The backend returns Go's zero value (`"0001-01-01T…"`) for `start_time`/`end_time` on unscheduled items. The existing `{#if item.start_time}` guard treats a non-empty string as "scheduled," showing `0001-01-01 08:05 — 0001-01-01 08:05` on every pending item.

## Goal

Redesign the admin agenda page with three tab-separated lists and a full approve/reject/edit/reschedule workflow. The backend API is fixed — no new SDK endpoints needed.

## Non-goals

- User-facing agenda submission or schedule display (already shipped in M7).
- A real DELETE endpoint — the backend has none; rejection is the terminal action.
- Bulk approve/reject operations.
- Drag-and-drop reordering — dropped entirely. Items are time-ordered by the server; admins control order by editing times.
- Reordering within any list.

## Architecture

**Files changed:**

```
src/routes/(app)/(admin)/admin/events/[eventId]/agenda/
├── +page.server.ts     ← add ?/approve action; rename ?/delete → ?/reject
└── +page.svelte        ← three sub-tabs; status-aware item rows; approve dialog

src/lib/schemas/agenda.ts
└── agendaApproveSchema  ← new: required start_time + end_time (datetime-local)
```

No new routes. No new SDK calls beyond what already exists. `svelte-dnd-action` is no longer used on this page — the `DndAgendaItem` type alias and all `dndzone` / `onconsider` / `onfinalize` code are removed.

## UI structure

### Sub-tabs

Three `tabs-border` sub-tabs inside the agenda page (client-side `$state`, no URL routing), rendered above the item list. Match the existing outer tab bar style (`font-mono text-[0.78rem] tracking-wide tab-active`):

```
待审核 (N)    已安排 (N)    已拒绝 (N)
```

Counts are derived reactively from `data.items` filtered by status. All three tabs are plain static lists — no DnD on any of them.

### 待审核 tab

Per-item row (no time shown, no grip):

```
[card bg-base-100 card-border]
  [item-body]
    name  (font-medium)
    提交者：[nickname → /profile/userId]  (text-xs text-base-content/50)
  [badge badge-sm badge-ghost]  待审核
  [btn btn-ghost btn-xs text-success]  ✓ 通过   ← opens approve dialog
  [btn btn-ghost btn-xs]               ✏ edit icon
  [btn btn-ghost btn-xs text-error]    ✗ reject icon
```

**Approve button** opens a Bits UI dialog (`?/approve` action):

- Title: "审核通过"; subtitle shows item name
- `start_time` datetime-local input (required)
- `end_time` datetime-local input (required)
- Cancel (`btn btn-ghost`) / 确认通过 (`btn btn-primary`)

**Reject button** — inline `confirm('确认拒绝此议程？')` prompt → `?/reject` action → item moves to 已拒绝 tab.

**Edit button** — opens the existing edit dialog (unchanged).

### 已安排 tab

Static list, no DnD, sorted by `start_time` ascending (server-side). Per-item row:

```
[card bg-base-100 card-border]
  [item-body]
    name  (font-medium)
    提交者：[nickname → /profile/userId]  (text-xs text-base-content/50)
    HH:mm — HH:mm  (font-mono text-xs text-base-content/40, only if start_time set)
  [badge badge-sm badge-success badge-soft]  已通过
  [btn btn-ghost btn-xs]  ⏱ clock icon (reschedule)
  [btn btn-ghost btn-xs]  ✏ edit icon
  [btn btn-ghost btn-xs text-error]  ✗ remove icon
```

Time display is gated on `item.status === 'approved' && item.start_time` — this eliminates the Go zero-time bug without any date string inspection.

Reschedule opens the existing schedule dialog (`?/schedule` action, unchanged).
Remove button — `confirm('确认移除此议程？（状态将置为已拒绝）')` → `?/reject`. Same action, different confirm message from the pending tab's reject button.

### 已拒绝 tab

Read-only. No actions. No DnD.

```
[card bg-base-100 card-border]
  [item-body]
    name  (font-medium)
    提交者：[nickname → /profile/userId]  (text-xs text-base-content/50)
  [badge badge-sm badge-error badge-soft]  已拒绝
```

## Schema changes (`src/lib/schemas/agenda.ts`)

```ts
// New — used by the approve dialog
export const agendaApproveSchema = z.object({
	start_time: z.string().min(1, '请填写开始时间'),
	end_time: z.string().min(1, '请填写结束时间')
});

export type AgendaApproveFormData = z.infer<typeof agendaApproveSchema>;
```

`agendaItemSchema` and `agendaScheduleSchema` are unchanged.

## Server changes (`+page.server.ts`)

### `load`

Add `approveForm` alongside the existing `updateForm` and `scheduleForm`. Follow the existing `ZodObjectType` cast alias pattern:

```ts
// Same cast pattern as itemSchema / schedSchema already in this file
const apprvSchema = agendaApproveSchema as unknown as ZodObjectType;

const approveForm = await superValidate(zod(apprvSchema));
return { items, updateForm, scheduleForm, approveForm };
```

Submitter nickname is already available in `ServiceAgendaAgendaListItem` via `user_profile?: { user_id, username, nickname }` — no extra API call needed.

### `?/approve` (new)

```ts
approve: async (event) => {
	const raw = await event.request.formData();
	const agenda_id = raw.get('agenda_id') as string;
	const form = await superValidate(raw, zod(apprvSchema));
	if (!form.valid) return fail(400, { form });
	const fd = form.data as unknown as AgendaApproveFormData;
	const api = createApiClient(event);

	// Step 1: approve
	const reviewResult = await callSdk(() =>
		patchAgendaReview({
			client: api,
			body: { agenda_id, event_id: event.params.eventId, status: 'approved' }
		})
	);
	if (isErr(reviewResult)) return setError(form, '', unwrapErr(reviewResult).message);

	// Step 2: schedule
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
};
```

### `?/reject` (renamed from `?/delete`)

Body is identical — `patchAgendaReview({ status: 'rejected' })`. Only the action name changes.

### `?/update`, `?/schedule`

Unchanged.

## Client changes (`+page.svelte`)

### State

```ts
let activeTab = $state<'pending' | 'approved' | 'rejected'>('pending');

// Derived filtered lists — no DnD state needed
const pendingItems = $derived(data.items.filter((i) => i.status === 'pending'));
const approvedItems = $derived(data.items.filter((i) => i.status === 'approved'));
const rejectedItems = $derived(data.items.filter((i) => i.status === 'rejected'));
```

`editingItem` and `approveOpen` / `editOpen` / `scheduleOpen` follow the same `$state` pattern as existing dialogs. The `DndAgendaItem` type alias and all `dndzone` / `onconsider` / `onfinalize` handlers are removed.

### Approve dialog superform

```ts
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
```

`openApprove(item)` pre-clears the time fields (no existing time on pending items).

### Submitter link

```svelte
{#if item.user_profile}
	<p class="text-xs text-base-content/50">
		提交者：<a
			href="{base}/profile/{item.user_profile.user_id}"
			class="font-medium hover:text-primary"
			>{item.user_profile.nickname ?? item.user_profile.username}</a
		>
	</p>
{/if}
```

Applied identically in all three tab lists.

### Time display fix

The existing `{#if item.start_time}` guard is in the current single unified list. With the new structure it only applies to the 已安排 tab, so gate it as:

```svelte
{#if item.status === 'approved' && item.start_time}
```

This is the only change needed to fix the Go zero-time display bug — no date string inspection required.

## Time range validation

Agenda slots must fall within the event's own time bounds. This applies to both the approve dialog and the reschedule dialog.

**Rules:**

- `start_time >= event.start_time`
- `end_time <= event.end_time`
- `start_time < end_time`

**Client-side:** The approve and schedule dialogs receive `data.ev.start_time` / `data.ev.end_time` from the layout (already loaded — no extra API call). Validate inline before submission and surface errors via superforms `_errors`:

- "开始时间不能早于活动开始时间"
- "结束时间不能晚于活动结束时间"
- "结束时间必须晚于开始时间"

**Server-side:** `?/approve` and `?/schedule` actions re-check the same rules using `event.locals` or a fresh `getEventInfo` call. Return `setError(form, '', message)` on violation. This defends against clock skew and direct POSTs bypassing the client.

`data.ev` is available in the agenda page's `+page.server.ts` via the parent layout's load — no extra fetch needed.

## Blocking rules

The approve action is unavailable after the agenda is published (`patchAgendaReview` returns an error in that case). The backend enforces this; the client does not need a pre-check.

## Out of scope

- Re-approving a previously rejected item (user must resubmit).
- Admin-initiated deletion (no backend DELETE endpoint; rejection is the terminal action).
- Bulk operations.
- Time overlap validation — not checked. Overlapping slots are allowed; the admin is responsible for scheduling. Adding overlap checks would make rescheduling painful (impossible to slide a slot without first creating a gap).
- Sorting within tabs beyond the existing time-ordered server response.
