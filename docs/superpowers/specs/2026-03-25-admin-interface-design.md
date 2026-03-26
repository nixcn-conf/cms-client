# Admin Interface Design

**Date:** 2026-03-25
**Status:** Approved

## Overview

Add a permission-driven admin management interface to the existing CMS client workbench. The admin UI is integrated into the existing `_workbenchLayout` (same sidebar + header), with navigation items conditionally rendered based on the current user's `permission_level`.

---

## Permission Model

| Level | Role | Admin Capabilities |
|---|---|---|
| Lv0 | Banned | None |
| Lv5 | Limited | None |
| Lv10 | Normal User | None |
| Lv15 | Developer | None |
| Lv20 | Checkin Manager | Scan QR codes only (no management UI) |
| Lv30 | Party Event Holder | Manage own Party events |
| Lv40 | Official Admin | Manage all events, all users, global stats |
| Lv50 | System Admin | Same as Lv40 + can edit Lv40 users' permission levels |

### Event types & ownership

- **Official Event** — created and managed by Lv40+ only
- **Party Event** — created and managed by the Lv30 owner (`event.owner === userInfo.user_id`), or by any Lv40+ user

"Manage" covers: edit event details, view attendance, review/schedule agendas, view per-event stats, and (Lv40+ only) delete.

### Management scope shorthand

Throughout this document, **"manager"** means the Lv30 owner of a Party event, or any Lv40+ user. All admin routes and actions enforce this scope unless stated otherwise.

### Permission editing matrix

| Editor | Editable targets | Assignable levels |
|---|---|---|
| Lv40 (Official Admin) | Users at Lv0–Lv30 | Lv0 / Lv5 / Lv10 / Lv15 / Lv20 / Lv30 |
| Lv50 (System Admin) | Users at Lv0–Lv50 | Lv0 / Lv5 / Lv10 / Lv15 / Lv20 / Lv30 / Lv40 / Lv50 |

Constraints (enforced by both frontend and backend):
- **Self-editing is blocked** — a user cannot edit their own `permission_level`.
- **Lv40 same-level editing is blocked** — Lv40 cannot edit other Lv40 users.
- **Last-Lv50 protection** — if only one Lv50 account exists, that account's level cannot be changed by anyone.

### Immutable event fields

`type` and `enable_kyc` are set at event creation and **cannot be changed afterward**. The edit form renders them as read-only badges. Backend must reject any `PATCH /event/update` that attempts to change these fields.

`is_agenda_published` is **write-once** — once set to `true` it cannot be reverted. See Agenda § Publish for pre-flight validation.

---

## Integration Approach

- `navData.ts` gains a `navAdmin` array (static)
- A new `NavAdminContainer` reads `useUserInfo` and filters `navAdmin` items by `permission_level` before rendering; passed to `AppSidebar` as an optional `adminNav` prop (same slot pattern as `footerWidget` and `secondaryNavExtra`)
- `_workbenchLayout.tsx` renders `NavAdminContainer` inside a `<Suspense>` boundary and extends its title-derivation logic to iterate `navAdmin` items
- Admin routes are nested under `_workbenchLayout` as `/admin/*`
- Each route component checks `permission_level` via `useUserInfo` and redirects to `/` if unauthorized (component-level guard)

### Sidebar per permission level

| Level | Admin Nav Items |
|---|---|
| Lv10 | (none) |
| Lv20 | (none — uses existing 扫码签到 only) |
| Lv30 | 📋 活动管理 |
| Lv40+ | 📋 活动管理 · 👥 用户管理 · 📊 全局统计 |

### Existing bug to fix

`checkin-scanner-nav.container.tsx` line 9: condition `<= 20` must be changed to `< 20` so Lv20 Checkin Managers can see the scan button.

---

## Shared Table Conventions

All admin tables use server-side pagination and sorting with these common params:

| Param | Default | Notes |
|---|---|---|
| `page` | 1 | 1-based |
| `page_size` | varies per table | Noted below |
| `sort_by` | varies per table | Single-column sort, toggled by clicking header |
| `sort_dir` | `desc` | `asc` or `desc` |

Response must include `total` count. Page controls at table bottom.

---

## Module Designs

### A. 活动管理 `/admin/events` (Lv30+)

**List page** (`page_size`: 20, default sort: `start_time desc`):
- Columns: thumbnail, name, type badge (Official / Party), start/end time, join_count, checkin_count, actions
- Sortable columns: name, start_time, join_count, checkin_count
- Lv30: sees only own events (backend auto-scopes)
- Lv40+: tab filter — Official / Party / 全部 (via `type` query param); create button for both types
- Row actions: Edit, Attendance, Agenda, Stats, Delete (Lv40+ only, with confirmation; on success navigate to `/admin/events` and invalidate event list query)

**Create form (`/admin/events/new`):**
- Lv30: `type` selector disabled, pre-set to "Party"
- Lv40+: `type` is an active dropdown
- `enable_kyc`: checkbox/toggle, no default — creator must make an explicit choice
- `attendance_guide`: markdown editor. Submitted via `POST /event/guide` after event creation (sequential: create event → POST guide). If guide POST fails, show inline warning without rolling back.

**Edit form (`/admin/events/$eventId/index`):**
- Editable fields: name, subtitle, description, attendance_guide, start_time, end_time, thumbnail, is_agenda_published
- `description` and `attendance_guide` are markdown editors (stored as base64)
- `attendance_guide` is saved via a separate `PATCH /event/guide` call (not part of `PATCH /event/update`). The form submits both calls in parallel; either failing shows an inline error without blocking the other.
- `is_agenda_published` toggle — see Agenda § Publish for validation rules

Create and edit forms share `event-admin-form.container.tsx` (no `eventId` prop = create mode).

### B. 出勤管理 `/admin/events/$eventId/attendance` (Lv30+)

Table from `GET /event/attendance` (`page_size`: 50, default sort: `joined_at desc`):
- Columns: user info, KYC type, KYC status, joined_at, checked_in_at
- Sortable columns: username, joined_at, checked_in_at
- Filters: `name` (substring match on username), `kyc_status` (exact match) — server-side; resetting filters resets to page 1
- Lv20 does NOT have access (scan-only role)

### C. 议程 (Agenda)

Agenda schema:
```go
type Agenda struct {
    AgendaId     uuid.UUID // unique ID
    AttendanceId uuid.UUID // links to attendance record (submitter must be a joined attendee)
    Name         string    // max 255 chars
    Description  string    // base64-encoded markdown
    Status       string    // "pending" | "approved" | "rejected"
    StartTime    time.Time // zero value = unscheduled
    EndTime      time.Time // zero value = unscheduled
}
```

#### C1. User-facing: submit, view, edit own agendas (Lv10+, joined attendees)

All entry points live on the existing event detail page (`/events/$eventId`).

**Submission deadline:** Submission and editing are blocked once `now >= event.start_time` **or** `event.isAgendaPublished == true`.

**Submission limit:** Max 5 pending agendas per user per event. `approved`/`rejected` do not count. When at limit, replace the submit button with a note. Backend must also enforce this.

**"提交议程" button** — in the right-column 参与活动 sticky card, below join/checkin button. Visible when: user has joined, `now < event.start_time`, and `!event.isAgendaPublished`. Opens a dialog with `name` (text input, required) and `description` (markdown editor, required). Submits via `POST /agenda/submit`.

**"我的议程" card** — left column, below 参会指南 card. Visible to joined attendees at all times. Lists own agendas with status badges (待审核 / 已通过 / 已驳回) and scheduled times. Pending agendas show an "编辑" action (only while submission is not blocked). Edits via `PATCH /agenda/update`.

**"活动日程" card** — left column, below 参会指南 (above 我的议程). Visible to **all users including unauthenticated visitors** when `isAgendaPublished == true`. See C4.

#### C2. Admin: review agendas (`/admin/events/$eventId/agenda`, manager only)

Table columns: submitter username, name, description (truncated, expand on click), status badge, actions.

Actions:
- **Approve / Reject** via `PATCH /agenda/review`. After approval, row shows "Schedule" action (see C3).
- **Edit** (name, description) via `PATCH /agenda/update` — no time restriction for managers.

#### Publish behavior

When `is_agenda_published == true`:
- **Disabled:** Approve/Reject actions, new user submissions
- **Still available:** Edit (name, description) and Schedule (start_time, end_time)

**Pre-flight validation** before the publish toggle can be turned on:
1. No agendas in `pending` status
2. Every `approved` agenda has non-zero `start_time` and `end_time`

If either fails, show an inline error (e.g. "还有 N 个议程待审核" / "还有 N 个已通过议程未排期").

#### C3. Admin: schedule agendas (inline on C2 page, manager only)

Approved agendas get `start_time` and `end_time` via inline edit / popover with datetime pickers. Submits via `PATCH /agenda/schedule`. Unscheduled approved agendas show "待排期".

**Scheduling validation** (frontend enforces all; backend enforces boundary + ordering):
1. `end_time > start_time`
2. Both within event's `start_time`/`end_time` (inclusive)
3. No overlap with other scheduled agendas (`newStart < existingEnd && newEnd > existingStart`). On conflict, show inline error with the conflicting agenda name and time slot.

#### C4. Public schedule on `/events/$eventId`

Fetched via `GET /agenda/schedule?event_id={eventId}` (public, no auth; returns only approved agendas with non-zero times, sorted by `start_time` asc; returns 403 if `!isAgendaPublished`).

Rendered by `AgendaScheduleContainer` as the "活动日程" card. Each row: time range, agenda name, submitter username. Click to expand description (rendered as markdown). No edit actions.

### D. 用户管理 `/admin/users` (Lv40+)

Table from `GET /user/list` (`page_size`: 50, default sort: `permission_level desc`, tiebreaker: `username asc`):
- Columns: avatar, username, email, permission_level badge (labeled by role name), actions
- Sortable columns: username, permission_level
- Filter: `permission_level` (exact match, server-side; resetting resets to page 1)
- Click to edit: opens dialog with `permission_level` dropdown scoped per the permission editing matrix (see Permission Model). Submits via `PATCH /user/update` with `user_id` param.

### E. 数据统计

**Global `/admin/stats` (Lv40+):**
- All-events aggregate: total users, permission level distribution (bar/pie)
- Per-event comparison: join_count and checkin_count side by side
- Uses existing `chart.tsx` component

**Per-event `/admin/events/$eventId/stats` (Lv30+):**
- join_count, checkin rate, KYC pass rate, agenda submission count

---

## Routes

```
/admin/events                          # Lv30+
/admin/events/new                      # Lv30+ — create form
/admin/events/$eventId                 # Lv30+ — tabs layout (Outlet only)
/admin/events/$eventId/index           # tab: detail / edit
/admin/events/$eventId/attendance      # tab: attendee list
/admin/events/$eventId/agenda          # tab: agenda review + schedule
/admin/events/$eventId/stats           # tab: per-event stats
/admin/users                           # Lv40+
/admin/stats                           # Lv40+
```

`$eventId.tsx` renders tabs: **详情/编辑 · 出勤 · 议程 · 统计**. TanStack Router resolves static `new` before dynamic `$eventId` — no conflict.

---

## Component Architecture

Follows existing Container-View pattern. Skeleton components (`.skeleton.tsx`) required alongside each container.

```
src/
  routes/
    _workbenchLayout/
      admin/
        events/
          index.tsx
          new.tsx
          $eventId.tsx
          $eventId/
            index.tsx
            attendance.tsx
            agenda.tsx
            stats.tsx
        users/
          index.tsx
        stats/
          index.tsx
  components/
    admin/
      events/
        event-admin-list.container.tsx
        event-admin-list.view.tsx
        event-admin-list.skeleton.tsx
        event-admin-form.container.tsx
        event-admin-form.view.tsx
        event-admin-form.skeleton.tsx
        event-admin-tabs.view.tsx
      attendance/
        attendance-list.container.tsx
        attendance-list.view.tsx
        attendance-list.skeleton.tsx
      agenda/
        agenda-list.container.tsx
        agenda-list.view.tsx
        agenda-list.skeleton.tsx
      users/
        user-admin-list.container.tsx
        user-admin-list.view.tsx
        user-admin-list.skeleton.tsx
        user-permission-edit.dialog.container.tsx
        user-permission-edit.dialog.view.tsx
        user-permission-edit.dialog.skeleton.tsx
      stats/
        global-stats.container.tsx
        global-stats.view.tsx
        global-stats.skeleton.tsx
        event-stats.container.tsx
        event-stats.view.tsx
        event-stats.skeleton.tsx
    agenda/
      agenda-submit.dialog.container.tsx
      agenda-submit.dialog.view.tsx
      agenda-submit.dialog.skeleton.tsx
      agenda-my-list.container.tsx
      agenda-my-list.view.tsx
      agenda-my-list.skeleton.tsx
      agenda-schedule.container.tsx
      agenda-schedule.view.tsx
      agenda-schedule.skeleton.tsx
    sidebar/
      nav-admin.container.tsx
      nav-admin.view.tsx
  hooks/
    data/
      useAdminEvents.ts
      useAdminEventDetail.ts
      useAdminAttendance.ts
      useAdminAgendaList.ts
      useAdminMyAgendaList.ts
      useAgendaSchedule.ts
      useAdminUsers.ts
      useGlobalStats.ts
      useEventStats.ts
  lib/
    navData.ts
    permissions.ts
```

### Placeholder hook pattern

For APIs not yet in the generated client, hooks return a stub state so containers compile and render skeletons. Replace with generated hooks after `pnpm gen`.

```ts
export function useAdminEvents(_params?: { type?: string }) {
  // TODO: replace with generated hook after pnpm gen
  return { data: undefined, isPending: true, isError: false };
}
```

No container may call generated query functions directly — all data access goes through hooks in `src/hooks/data/`.

---

## State Management

- **Server state:** TanStack Query via generated hooks
- **Permission checks:** `useUserInfo` suspense query
- **Forms:** TanStack Form
- **No new Zustand stores** — admin pages are read/edit workflows without complex local state machines

---

## Backend API Status

Frontend calls `pnpm gen` after each batch of backend endpoints is merged. Until then, hooks return placeholder data.

### 事件 (Events)

| Method + Path | Status | Notes |
|---|---|---|
| `POST /event/create` | **New** | Lv30+. Lv30: `type=party` only. Sets `type`, `enable_kyc` (immutable). |
| `PATCH /event/update` | **New** | Manager. Editable: name, subtitle, description, start_time, end_time, thumbnail, is_agenda_published. Reject changes to `type`/`enable_kyc`. `is_agenda_published` write-once with pre-flight validation (see Agenda § Publish). |
| `DELETE /event/delete` | **New** | Lv40+. |
| `GET /event/list` | **Extend** | Lv30+. Add params: `type`, pagination/sort (see Shared Table Conventions). Lv30 auto-scoped to owned events. |
| `GET /event/info` | **Exists** | No changes. |
| `GET /event/guide` | **Exists** | No changes. |
| `POST /event/guide` | **New** | Manager. Create guide for new event. Body: `event_id`, `attendance_guide` (base64). |
| `PATCH /event/guide` | **New** | Manager. Update guide. Body: `event_id`, `attendance_guide` (base64). |
| `GET /event/attendance` | **Extend** | Manager. Add pagination/sort + filters: `name` (substring), `kyc_status` (exact). |
| `GET /event/stats` | **New** | Manager. Returns: join_count, checkin_count, KYC pass rate, agenda submission count. |

Event struct addition: `IsAgendaPublished bool json:"is_agenda_published" gorm:"not null;default:false"`

### 议程 (Agendas)

| Method + Path | Status | Notes |
|---|---|---|
| `POST /agenda/submit` | **New** | Lv10+ joined attendee. Reject if: event started, published, or 5 pending limit reached. Body: `event_id`, `name` (max 255), `description` (base64). |
| `PATCH /agenda/update` | **New** | Submitter: own pending only, before deadline. Manager: any agenda, any status, no time restriction. Editable: `name`, `description`. |
| `PATCH /agenda/review` | **New** | Manager. Sets `status` to approved/rejected. Reject if published. |
| `PATCH /agenda/schedule` | **New** | Manager. Sets `start_time`/`end_time` on approved agendas. Validation: see C3. Available even after publish. |
| `GET /agenda/list` | **New** | Manager. All agendas for an event. Param: `event_id`. |
| `GET /agenda/my-list` | **New** | Lv10+ joined attendee. Own agendas. Param: `event_id`. |
| `GET /agenda/schedule` | **New** | Public (no auth). Approved+scheduled only, sorted by start_time asc. Param: `event_id`. Returns 403 if not published. |

### 用户 (Users)

| Method + Path | Status | Notes |
|---|---|---|
| `GET /user/list` | **Extend** | Lv40+. Add `permission_level` to response. Add pagination/sort + `permission_level` filter. |
| `PATCH /user/update` | **Extend** | Lv40+. Add `user_id` param. Enforce permission editing matrix (see Permission Model). |

### 统计 (Stats)

| Method + Path | Status | Notes |
|---|---|---|
| `GET /stats/global` | **New** | Lv40+. Returns: total users, users per permission_level, per-event join/checkin counts. |

---

## Storybook

One `.stories.tsx` per view component in `src/stories/`, covering `Primary` and `Loading` states. Shared example data in `src/stories/admin/admin.examples.ts`.

```
src/stories/
  admin/
    admin.examples.ts
    events/
      event-admin-list.stories.tsx        # Lv30 / Lv40 variants
      event-admin-form.stories.tsx        # create / edit modes
    attendance/
      attendance-list.stories.tsx
    agenda/
      agenda-list.stories.tsx             # Lv30 owner / Lv40 / schedule actions
    users/
      user-admin-list.stories.tsx
      user-permission-edit.dialog.stories.tsx
    stats/
      global-stats.stories.tsx
      event-stats.stories.tsx
  agenda/
    agenda-submit.dialog.stories.tsx      # create / edit, before/after deadline
    agenda-my-list.stories.tsx            # pending / approved / rejected, publish variants
    agenda-schedule.stories.tsx           # expanded description
  layout/
    sidebar.stories.tsx                   # extend: Lv20 / Lv30 / Lv40 nav variants
```

---

## Out of Scope

- System-level settings (Lv50 server/DB access)
- Real-time notifications / websockets
- Bulk user operations
- Internationalization (UI stays Chinese)
