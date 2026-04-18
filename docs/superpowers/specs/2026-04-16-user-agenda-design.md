# M7 — User Agenda Submission (Design Spec)

Status: **Draft** — 2026-04-16. Seventh feature milestone. Lets joined attendees submit agenda proposals for an event, track review status, and view the published schedule once organizers release it.

## Goal

Two surfaces on the existing event detail page (`/events/[eventId]`):

1. **Submission workflow.** A joined attendee can open a dialog to submit a `name` + `description` proposal. Their submissions appear in a "我的议程" sidebar card with compact status rows; pending items can be edited before the event starts.
2. **Published schedule.** Once `is_agenda_published = true`, an "活动议程" card appears in the main content column showing all approved + scheduled items as a timeline (right-aligned time column | name + description). Visible to any user who can view the event, not just joined attendees.

No new routes — everything lives in the existing event detail page.

## Non-goals

- **Admin review / approval / scheduling.** Already shipped in M4 (`/admin/events/[eventId]/agenda`). M7 does not touch that page.
- **Per-event submission limits on the backend.** The 5-pending cap is enforced client-side and re-checked server-side; we do not add backend-level quota changes.
- **Rich markdown editor.** Plain `<textarea>` only — the React reference confirms this is the right fidelity for submission.
- **Description rendering in the list.** Item rows show name + badge only (+ time range for approved). No description snippet.

## Architecture

### Files changed

```
src/routes/(app)/events/[eventId]/
├── +page.server.ts     ← load: add getAgendaMyList + getAgendaSchedule; actions: +submitAgenda, +editAgenda
└── +page.svelte        ← add AgendaSchedule to main content; AgendaMyList to aside; derive canSubmit

src/lib/components/
├── AgendaDialog.svelte   ← new: submit + edit dialog (mode prop)
├── AgendaMyList.svelte   ← new: sidebar card with compact item rows
└── AgendaSchedule.svelte ← new: main content timeline card (published schedule)

src/lib/schemas/agenda.ts
└── agendaItemSchema     ← fix: description optional → required (min 1)
```

No new routes. No new route groups. No new server endpoints.

### Load (`+page.server.ts`)

The existing `load` fans out `getEventInfo` (fatal via `loadSdk`) and `getEventGuide` (non-fatal via `callSdk`, only when joined). A third non-fatal call is added:

```ts
let myAgendas: DataAgenda[] = [];
if (ev.is_joined) {
	const result = await callSdk(() =>
		getAgendaMyList({ client: api, query: { event_id: event.params.eventId } })
	);
	if (isOk(result)) {
		myAgendas = (unwrapOk(result).data ?? []).map((a) => ({
			...a,
			// Decode base64 description server-side so the edit dialog pre-fills
			// with readable text. Buffer is Node built-in; atob is browser-only.
			description: a.description
				? Buffer.from(a.description, 'base64').toString('utf-8')
				: undefined
		}));
	}
	// On failure myAgendas stays [] — card renders with empty state, not error.
}

// Fourth call: published schedule — only when agenda is published.
// GET /agenda/schedule returns 403 if not published; guard the call to avoid the error.
let agendaSchedule: Array<DataAgendaDoc & { descriptionHtml: string | null }> = [];
if (ev.is_agenda_published) {
	const schedResult = await callSdk(() =>
		getAgendaSchedule({ client: api, query: { event_id: event.params.eventId } })
	);
	if (isOk(schedResult)) {
		agendaSchedule = await Promise.all(
			(unwrapOk(schedResult).data ?? []).map(async (item) => ({
				...item,
				descriptionHtml: item.description
					? String(await marked.parse(Buffer.from(item.description, 'base64').toString('utf-8')))
					: null
			}))
		);
	}
	// On failure agendaSchedule stays [] — card does not render.
}

return { ev, descriptionHtml, attendanceGuideHtml, myAgendas, agendaSchedule };
```

Decoding at load time keeps components free of base64 logic. Schedule descriptions are rendered to HTML via `marked` (same pattern as event description) so `AgendaSchedule.svelte` can use `{@html}`.

### Actions (`+page.server.ts`)

Two new actions alongside `join` and `kycSession`:

**`?/submitAgenda`**

1. Parse FormData: `event_id`, `name`, `description`.
2. Validate via `superValidate` + `agendaItemSchema`; return `fail(400, { form })` if invalid.
3. Re-check blocking rules server-side (race-condition defence):
   - Fetch `getEventInfo` to get fresh `is_agenda_published` and `start_time`.
   - Fetch `getAgendaMyList` to count `status === 'pending'` items.
   - Return `setError(form, '', '…')` if any rule fires.
4. Encode: `const encoded = Buffer.from(description).toString('base64')`.
5. Call `postAgendaSubmit({ client: api, body: { event_id, name, description: encoded } })`.
6. On SDK error: `return setError(form, '', unwrapErr(result).message)`.
7. On success: return `{}` — client calls `invalidateAll()` to refresh `myAgendas`.

Blocking messages:

- Agenda published → "议程已发布，无法再提交"
- Event started → "活动已开始，无法再提交议程"
- 5-pending reached → "您已提交 5 个待审核议程，请等待审核后再提交"

**`?/editAgenda`**

1. Parse FormData: `agenda_id`, `name`, `description`.
2. Validate via `superValidate` + `agendaItemSchema`.
3. Encode description.
4. Call `patchAgendaUpdate({ client: api, body: { agenda_id, name, description: encoded } })`.
5. On SDK error: surface via `setError`. Backend returns 403/404 if the agenda doesn't belong to the caller — `normalizeSdkError` unwraps the message.
6. On success: return `{}` — client calls `invalidateAll()`.

No server-side ownership pre-check: the backend is authoritative. We don't need an extra round-trip.

### Schema fix (`src/lib/schemas/agenda.ts`)

```ts
// Before
description: z.string().optional();

// After
description: z.string().min(1, '请填写描述');
```

`ServiceAgendaSubmitData.description` is `string` (required); the schema must match.

## UI components

### `AgendaDialog.svelte`

```
Props:
  mode: 'submit' | 'edit'
  eventId: string
  item?: DataAgenda        // edit mode only — pre-fills name + description
  children: Snippet        // the trigger element
```

Bits UI `Dialog.Root` wrapping a superforms form. Title: "提交议程" (submit) / "编辑议程" (edit). Two fields:

- **名称** — `<label class="input">` pattern, plain text, max 255 chars. Error: "请填写名称" / "名称最多 255 字".
- **描述** — `<textarea>` (4 rows), required. Error: "请填写描述".

Submit button: `btn-primary btn-block`. Loading state: inline `loading-spinner loading-sm`. On `$result` success: close dialog, `invalidateAll()`.

Form action: `?/submitAgenda` or `?/editAgenda` depending on `mode`. The hidden `agenda_id` field is included in edit mode.

`dataType: 'form'` (no JSON encoding needed — superforms default).

### `AgendaMyList.svelte`

```
Props:
  myAgendas: DataAgenda[]
  eventId: string
  canSubmit: boolean
```

DaisyUI card (`card bg-base-200`):

**Header row:**

```
我的议程 (label, mono, muted)          [+ 提交] (btn btn-ghost btn-xs, only if canSubmit)
```

The "+ 提交" button is the `AgendaDialog mode="submit"` trigger.

**Empty state** (`myAgendas.length === 0`):

```
暂无议程提交   (text-sm, text-base-content/40, centered)
```

**Item rows** (divided, `divide-y divide-base-300`):

```
[name — font-sans text-sm, truncate]      [badge]   [编辑? btn-ghost btn-xs]
[time — font-mono text-xs muted, only if approved + start_time set]
```

Badge mapping:

- `pending` → `badge badge-neutral badge-sm` — "待审核"
- `approved` → `badge badge-success badge-sm` — "已通过"
- `rejected` → `badge badge-error badge-sm` — "已拒绝"

"编辑" button: only when `a.status === 'pending' && canSubmit`. Triggers `AgendaDialog mode="edit" item={a}`.

Time format for approved + scheduled: `dayjs(a.start_time).format('MM-DD HH:mm')` + `–` + `dayjs(a.end_time).format('HH:mm')`.

### `AgendaSchedule.svelte`

```
Props:
  items: Array<DataAgendaDoc & { descriptionHtml: string | null }>
```

DaisyUI card (`card bg-base-200`) in the main content column. Only rendered when `data.agendaSchedule.length > 0`.

**Layout — timeline with right-aligned time column:**

```
card-body
  h2 "活动议程"  (card-title font-sans text-base)
  divide-y divide-base-300
    {#each items}
      flex gap-4 py-3
        ┌── time column (w-16, text-right, flex-shrink-0) ──┐
        │  start HH:mm   (font-mono text-xs text-primary)   │
        │  – end HH:mm   (font-mono text-xs muted)          │
        └───────────────────────────────────────────────────┘
        ┌── content column (flex-1) ────────────────────────┐
        │  name  (font-sans text-sm font-medium)            │
        │  {#if descriptionHtml}                            │
        │    prose prose-sm dark:prose-invert {@html ...}   │
        │  {/if}                                            │
        └───────────────────────────────────────────────────┘
    {/each}
```

Time format: `dayjs(item.start_time).format('HH:mm')` / `dayjs(item.end_time).format('HH:mm')`. Items arrive pre-sorted by `start_time` ascending from the backend — no client-side sort needed.

### Event detail page changes (`+page.svelte`)

```ts
// Derived — same guard pattern as inRange
const canSubmit = $derived(
	browser ? ev.is_joined && !ev.is_agenda_published && new Date() < new Date(ev.start_time) : false
);
```

The main content column gains an "活动议程" card between the existing content cards and the empty-state fallback:

```svelte
{#if data.agendaSchedule.length > 0}
	<AgendaSchedule items={data.agendaSchedule} />
{/if}
```

The `<aside>` gains a second card below the existing sticky action card:

```svelte
{#if ev.is_joined}
	<AgendaMyList eventId={ev.event_id} myAgendas={data.myAgendas} {canSubmit} />
{/if}
```

The empty-state fallback (`暂无活动介绍`) only triggers when description, attendance guide, **and** schedule are all absent.

The existing action card (join / checkin buttons) is unchanged.

## Blocking rules summary

| Rule             | Checked client-side            | Checked server-side            |
| ---------------- | ------------------------------ | ------------------------------ |
| User not joined  | hide card entirely             | — (backend returns 403 anyway) |
| Agenda published | hide "+ 提交" + "编辑" buttons | re-check in `?/submitAgenda`   |
| Event started    | hide "+ 提交" + "编辑" buttons | re-check in `?/submitAgenda`   |
| 5 pending items  | hide "+ 提交" button           | re-check in `?/submitAgenda`   |

`?/editAgenda` does not re-check rules — editing an already-pending item is fine even if the submission window has closed, and the backend enforces ownership.

## E2E tests (`tests/e2e/events-agenda.spec.ts`)

Tests use the `loggedInUser` fixture and override `GET /agenda/my-list`, `GET /agenda/schedule`, `POST /agenda/submit`, `PATCH /agenda/update`, and `GET /event/info` as needed.

| #   | Scenario                              | Key assertions                                                                 |
| --- | ------------------------------------- | ------------------------------------------------------------------------------ |
| 1   | Not joined → no 我的议程 card         | card absent from sidebar                                                       |
| 2   | Joined, no submissions                | card visible, empty state text, "+ 提交" button visible                        |
| 3   | Joined, agenda published              | 我的议程: no "+ 提交" or "编辑" buttons; 活动议程 card visible in main content |
| 4   | Joined, event started                 | no "+ 提交" or "编辑" buttons                                                  |
| 5   | Joined, 5 pending items               | "+ 提交" button hidden (count ≥ 5)                                             |
| 6   | Successful submit                     | dialog closes, list refreshes with new pending item                            |
| 7   | Submit validation                     | name-empty → inline error, no network call                                     |
| 8   | Successful edit                       | "编辑" on pending item, dialog pre-fills, list refreshes                       |
| 9   | Badge variants                        | list shows correct badge per status (pending/approved/rejected)                |
| 10  | Approved + scheduled item in 我的议程 | time range shows under name; absent for pending/rejected                       |
| 11  | Published schedule renders            | timeline items with time column + name + description HTML                      |
| 12  | Schedule absent when not published    | 活动议程 card absent from main content                                         |

## Out of scope

- Admin review / approval / time scheduling (M4)
- Backend quota changes
- Rich text / markdown preview in the submit dialog
- Description display in the 我的议程 item rows
