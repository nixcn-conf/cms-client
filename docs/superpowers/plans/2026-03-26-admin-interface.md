# Admin Interface Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a permission-driven admin management interface (event management, attendance, agenda review/scheduling, user management, stats) to the existing CMS client workbench.

**Architecture:** Admin routes nest under the existing `_workbenchLayout` with conditional sidebar navigation based on `permission_level`. Container-View-Skeleton pattern throughout. All data access goes through hooks in `src/hooks/data/`. Backend APIs are not yet available — hooks return placeholder stub state until `pnpm gen` regenerates the client.

**Tech Stack:** React 19, TypeScript, TanStack Router + Query + Form, Tailwind CSS 4, Shadcn/UI, Recharts, Zod.

**Spec:** `docs/superpowers/specs/2026-03-25-admin-interface-design.md`

---

## File Map

### New files — Foundation

| File | Responsibility |
|---|---|
| `src/lib/permissions.ts` | Permission level constants, role labels, guard functions, permission editing matrix |
| `src/components/sidebar/nav-admin.container.tsx` | Reads `useUserInfo`, filters admin nav items by permission level |
| `src/components/sidebar/nav-admin.view.tsx` | Renders admin nav group with SidebarGroup header |

### New files — Routes

| File | Responsibility |
|---|---|
| `src/routes/_workbenchLayout/admin/events/index.tsx` | Event list route (Lv30+) |
| `src/routes/_workbenchLayout/admin/events/new.tsx` | Event create route (Lv30+) |
| `src/routes/_workbenchLayout/admin/events/$eventId.tsx` | Event tabs layout with Outlet (Lv30+) |
| `src/routes/_workbenchLayout/admin/events/$eventId/index.tsx` | Event edit tab |
| `src/routes/_workbenchLayout/admin/events/$eventId/attendance.tsx` | Attendance tab |
| `src/routes/_workbenchLayout/admin/events/$eventId/agenda.tsx` | Agenda review tab |
| `src/routes/_workbenchLayout/admin/events/$eventId/stats.tsx` | Per-event stats tab |
| `src/routes/_workbenchLayout/admin/users/index.tsx` | User management route (Lv40+) |
| `src/routes/_workbenchLayout/admin/stats/index.tsx` | Global stats route (Lv40+) |

### New files — Data Hooks

| File | Responsibility |
|---|---|
| `src/hooks/data/useAdminEvents.ts` | Paginated admin event list with sort/filter |
| `src/hooks/data/useAdminEventDetail.ts` | Single event detail for admin edit form |
| `src/hooks/data/useAdminEventMutations.ts` | Create, update, delete event mutations |
| `src/hooks/data/useAdminAttendance.ts` | Paginated attendance list with filters |
| `src/hooks/data/useAdminAgendaList.ts` | All agendas for an event (admin) |
| `src/hooks/data/useAdminAgendaMutations.ts` | Review, schedule, edit agenda mutations |
| `src/hooks/data/useAgendaMyList.ts` | User's own agendas for an event (spec names this `useAdminMyAgendaList` — renamed since it's user-facing, not admin) |
| `src/hooks/data/useAgendaSubmit.ts` | Submit/edit agenda mutations |
| `src/hooks/data/useAgendaSchedule.ts` | Public schedule for an event |
| `src/hooks/data/useAdminUsers.ts` | Paginated user list with filter |
| `src/hooks/data/useGlobalStats.ts` | Global stats data |
| `src/hooks/data/useEventStats.ts` | Per-event stats data |

### New files — Admin Components

| File | Responsibility |
|---|---|
| `src/components/admin/events/event-admin-list.container.tsx` | Fetches events, manages pagination/sort/filter state |
| `src/components/admin/events/event-admin-list.view.tsx` | Renders event table with actions |
| `src/components/admin/events/event-admin-list.skeleton.tsx` | Loading skeleton |
| `src/components/admin/events/event-admin-form.container.tsx` | Fetches event detail (edit) or blank (create), handles mutations |
| `src/components/admin/events/event-admin-form.view.tsx` | TanStack Form with all event fields |
| `src/components/admin/events/event-admin-form.skeleton.tsx` | Loading skeleton |
| `src/components/admin/events/event-admin-tabs.view.tsx` | Tab navigation for event detail pages |
| `src/components/admin/attendance/attendance-list.container.tsx` | Fetches attendance, manages pagination/filter state |
| `src/components/admin/attendance/attendance-list.view.tsx` | Renders attendance table with filters |
| `src/components/admin/attendance/attendance-list.skeleton.tsx` | Loading skeleton |
| `src/components/admin/agenda/agenda-list.container.tsx` | Fetches agendas, manages review/schedule actions |
| `src/components/admin/agenda/agenda-list.view.tsx` | Renders agenda table with review/schedule actions |
| `src/components/admin/agenda/agenda-list.skeleton.tsx` | Loading skeleton |
| `src/components/admin/users/user-admin-list.container.tsx` | Fetches users, manages pagination/filter state |
| `src/components/admin/users/user-admin-list.view.tsx` | Renders user table |
| `src/components/admin/users/user-admin-list.skeleton.tsx` | Loading skeleton |
| `src/components/admin/users/user-permission-edit.dialog.container.tsx` | Handles permission update mutation |
| `src/components/admin/users/user-permission-edit.dialog.view.tsx` | Permission level dropdown dialog |
| `src/components/admin/users/user-permission-edit.dialog.skeleton.tsx` | Loading skeleton |
| `src/components/admin/stats/global-stats.container.tsx` | Fetches global stats |
| `src/components/admin/stats/global-stats.view.tsx` | Charts for global stats |
| `src/components/admin/stats/global-stats.skeleton.tsx` | Loading skeleton |
| `src/components/admin/stats/event-stats.container.tsx` | Fetches per-event stats |
| `src/components/admin/stats/event-stats.view.tsx` | Per-event stat cards |
| `src/components/admin/stats/event-stats.skeleton.tsx` | Loading skeleton |

### New files — User-Facing Agenda Components

| File | Responsibility |
|---|---|
| `src/components/agenda/agenda-submit.dialog.container.tsx` | Handles agenda submit/edit mutations |
| `src/components/agenda/agenda-submit.dialog.view.tsx` | Name + markdown description form dialog |
| `src/components/agenda/agenda-submit.dialog.skeleton.tsx` | Loading skeleton |
| `src/components/agenda/agenda-my-list.container.tsx` | Fetches user's agendas for an event |
| `src/components/agenda/agenda-my-list.view.tsx` | List with status badges and edit action |
| `src/components/agenda/agenda-my-list.skeleton.tsx` | Loading skeleton |
| `src/components/agenda/agenda-schedule.container.tsx` | Fetches published schedule |
| `src/components/agenda/agenda-schedule.view.tsx` | Timeline card with expandable descriptions |
| `src/components/agenda/agenda-schedule.skeleton.tsx` | Loading skeleton |

### New files — Stories

| File | Responsibility |
|---|---|
| `src/stories/admin/admin.examples.ts` | Shared example data for all admin stories |
| `src/stories/admin/events/event-admin-list.stories.tsx` | Lv30/Lv40 variants |
| `src/stories/admin/events/event-admin-form.stories.tsx` | Create/edit modes |
| `src/stories/admin/attendance/attendance-list.stories.tsx` | Primary + Loading |
| `src/stories/admin/agenda/agenda-list.stories.tsx` | Review/schedule variants |
| `src/stories/admin/users/user-admin-list.stories.tsx` | Primary + Loading |
| `src/stories/admin/users/user-permission-edit.dialog.stories.tsx` | Lv40/Lv50 variants |
| `src/stories/admin/stats/global-stats.stories.tsx` | Primary + Loading |
| `src/stories/admin/stats/event-stats.stories.tsx` | Primary + Loading |
| `src/stories/agenda/agenda-submit.dialog.stories.tsx` | Create/edit, before/after deadline |
| `src/stories/agenda/agenda-my-list.stories.tsx` | Status variants |
| `src/stories/agenda/agenda-schedule.stories.tsx` | Expanded description |

### Modified files

| File | Change |
|---|---|
| `src/lib/navData.ts` | Re-export `navAdmin` from permissions (for sidebar story convenience only — canonical import is `@/lib/permissions`) |
| `src/components/events/types.ts` | Add `isAgendaPublished` field to `EventInfo` and `toEventInfo` mapper |
| `src/routes/_workbenchLayout.tsx` | Render `NavAdminContainer` in sidebar, extend title logic |
| `src/components/sidebar/app-sidebar.view.tsx` | Accept + render `adminNav` prop |
| `src/components/checkin/checkin-scanner-nav.container.tsx` | Fix `<= 20` → `< 20` |
| `src/components/events/event-detail.view.tsx` | Add agenda cards (submit button, my-list, schedule) |
| `src/stories/layout/sidebar.stories.tsx` | Add Lv30/Lv40 admin nav variants |

---

## Task 1: Permission Utilities

**Files:**
- Create: `src/lib/permissions.ts`

This task establishes the permission constants, role labels, and guard functions used by every admin component.

- [ ] **Step 1: Create `src/lib/permissions.ts`**

```ts
import type { Icon } from '@tabler/icons-react';
import {
  IconCalendarEvent,
  IconChartBar,
  IconUsers,
} from '@tabler/icons-react';

export const PERMISSION_LEVELS = {
  BANNED: 0,
  LIMITED: 5,
  NORMAL: 10,
  DEVELOPER: 15,
  CHECKIN_MANAGER: 20,
  PARTY_EVENT_HOLDER: 30,
  OFFICIAL_ADMIN: 40,
  SYSTEM_ADMIN: 50,
} as const;

export type PermissionLevel = typeof PERMISSION_LEVELS[keyof typeof PERMISSION_LEVELS];

export const ROLE_LABELS: Record<number, string> = {
  [PERMISSION_LEVELS.BANNED]: '封禁',
  [PERMISSION_LEVELS.LIMITED]: '受限',
  [PERMISSION_LEVELS.NORMAL]: '普通用户',
  [PERMISSION_LEVELS.DEVELOPER]: '开发者',
  [PERMISSION_LEVELS.CHECKIN_MANAGER]: '签到管理员',
  [PERMISSION_LEVELS.PARTY_EVENT_HOLDER]: '社区活动主办',
  [PERMISSION_LEVELS.OFFICIAL_ADMIN]: '官方管理员',
  [PERMISSION_LEVELS.SYSTEM_ADMIN]: '系统管理员',
};

export function getRoleLabel(level: number): string {
  return ROLE_LABELS[level] ?? `Lv${level}`;
}

/** Can access admin event management (Lv30+) */
export function canManageEvents(level: number): boolean {
  return level >= PERMISSION_LEVELS.PARTY_EVENT_HOLDER;
}

/** Can manage ALL events + users + stats (Lv40+) */
export function isOfficialAdmin(level: number): boolean {
  return level >= PERMISSION_LEVELS.OFFICIAL_ADMIN;
}

/** Can edit permission levels of Lv40 users (Lv50 only) */
export function isSystemAdmin(level: number): boolean {
  return level >= PERMISSION_LEVELS.SYSTEM_ADMIN;
}

/**
 * Returns the assignable permission levels for an editor.
 * Lv40: can assign Lv0-Lv30. Lv50: can assign Lv0-Lv50.
 */
export function getAssignableLevels(editorLevel: number): number[] {
  if (editorLevel >= PERMISSION_LEVELS.SYSTEM_ADMIN) {
    return [0, 5, 10, 15, 20, 30, 40, 50];
  }
  if (editorLevel >= PERMISSION_LEVELS.OFFICIAL_ADMIN) {
    return [0, 5, 10, 15, 20, 30];
  }
  return [];
}

/**
 * Can this editor change the target user's permission level?
 * - Self-editing blocked
 * - Lv40 cannot edit Lv40+ users
 * - Lv50 can edit anyone except self
 * - Last-Lv50 protection: if target is the only Lv50, their level cannot be changed
 */
export function canEditPermission(
  editorLevel: number,
  editorUserId: string,
  targetLevel: number,
  targetUserId: string,
  lv50Count: number,
): boolean {
  if (editorUserId === targetUserId)
    return false;
  if (targetLevel >= PERMISSION_LEVELS.SYSTEM_ADMIN && lv50Count <= 1)
    return false;
  if (editorLevel >= PERMISSION_LEVELS.SYSTEM_ADMIN)
    return true;
  if (editorLevel >= PERMISSION_LEVELS.OFFICIAL_ADMIN) {
    return targetLevel < PERMISSION_LEVELS.OFFICIAL_ADMIN;
  }
  return false;
}

/** Admin nav items — filtered by permission level at render time */
export interface AdminNavItem {
  title: string;
  url: string;
  icon: Icon;
  minLevel: number;
}

export const navAdmin: AdminNavItem[] = [
  {
    title: '活动管理',
    url: '/admin/events',
    icon: IconCalendarEvent,
    minLevel: PERMISSION_LEVELS.PARTY_EVENT_HOLDER,
  },
  {
    title: '用户管理',
    url: '/admin/users',
    icon: IconUsers,
    minLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
  },
  {
    title: '全局统计',
    url: '/admin/stats',
    icon: IconChartBar,
    minLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
  },
];
```

- [ ] **Step 2: Run lint**

Run: `pnpm lint`
Expected: PASS (no errors in new file)

- [ ] **Step 3: Commit**

```bash
git add src/lib/permissions.ts
git commit -m "feat(admin): add permission utilities and admin nav config"
```

---

## Task 2: Bug Fix — Checkin Scanner Nav Permission

**Files:**
- Modify: `src/components/checkin/checkin-scanner-nav.container.tsx:9`

The condition `<= 20` hides the scan button from Lv20 Checkin Managers. It should be `< 20`.

- [ ] **Step 1: Fix the permission check**

In `src/components/checkin/checkin-scanner-nav.container.tsx` line 9, change:
```ts
if ((data.data?.permission_level ?? 0) <= 20) {
```
to:
```ts
if ((data.data?.permission_level ?? 0) < 20) {
```

- [ ] **Step 2: Run lint**

Run: `pnpm lint`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/components/checkin/checkin-scanner-nav.container.tsx
git commit -m "fix: allow Lv20 checkin managers to see scan button"
```

---

## Task 3: Admin Sidebar Navigation

**Files:**
- Create: `src/components/sidebar/nav-admin.container.tsx`
- Create: `src/components/sidebar/nav-admin.view.tsx`
- Modify: `src/components/sidebar/app-sidebar.view.tsx`
- Modify: `src/routes/_workbenchLayout.tsx`
- Modify: `src/lib/navData.ts`
- Modify: `src/stories/layout/sidebar.stories.tsx`

- [ ] **Step 1: Re-export `navAdmin` from `navData.ts`**

Add at the bottom of `navData.ts` (re-export for convenience; canonical import is `@/lib/permissions`):

```ts
// navData.ts — add at bottom
export { navAdmin } from '@/lib/permissions';
export type { AdminNavItem } from '@/lib/permissions';
```

**Import convention:** All code should import `navAdmin` from `@/lib/permissions` directly. The re-export from `navData.ts` exists only so the `_workbenchLayout.tsx` title-derivation logic can access all nav items from one import.

- [ ] **Step 2: Create `nav-admin.view.tsx`**

```ts
import type { AdminNavItem } from '@/lib/permissions';
import { Link } from '@tanstack/react-router';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';

export function NavAdmin({ items }: { items: AdminNavItem[] }) {
  const { isMobile, setOpenMobile } = useSidebar();

  if (items.length === 0) return null;

  return (
    <SidebarGroup>
      <SidebarGroupLabel>管理</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map(item => (
            <SidebarMenuItem key={item.title}>
              <Link
                to={item.url}
                onClick={() => {
                  if (isMobile) {
                    setOpenMobile(false);
                  }
                }}
              >
                {({ isActive }) => (
                  <SidebarMenuButton isActive={isActive} tooltip={item.title}>
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                )}
              </Link>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
```

- [ ] **Step 3: Create `nav-admin.container.tsx`**

```ts
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { navAdmin } from '@/lib/permissions';
import { NavAdmin } from './nav-admin.view';

export function NavAdminContainer() {
  const { data } = useUserInfo();
  const level = data.data?.permission_level ?? 0;
  const visibleItems = navAdmin.filter(item => level >= item.minLevel);

  if (visibleItems.length === 0) return null;

  return <NavAdmin items={visibleItems} />;
}
```

- [ ] **Step 4: Add `adminNav` prop to `AppSidebar`**

In `src/components/sidebar/app-sidebar.view.tsx`, add `adminNav?: React.ReactNode` to the props type:

```ts
export function AppSidebar({ navData, footerWidget, secondaryNavExtra, adminNav, ...props }:
  React.ComponentProps<typeof Sidebar> & {
    navData: NavData;
    footerWidget: React.ReactNode;
    secondaryNavExtra?: React.ReactNode;
    adminNav?: React.ReactNode;
  }) {
```

Render `adminNav` between `NavMain` and `NavSecondary` in `SidebarContent`:

```tsx
<SidebarContent>
  <NavMain items={navData.navMain} />
  {adminNav}
  <NavSecondary items={navData.navSecondary} className="mt-auto">
    {secondaryNavExtra}
  </NavSecondary>
</SidebarContent>;
```

- [ ] **Step 5: Integrate into `_workbenchLayout.tsx`**

Add imports:
```ts
import { NavAdminContainer } from '@/components/sidebar/nav-admin.container';
import { navAdmin } from '@/lib/navData';
```

Extend `allNavItems` to include admin nav for title derivation:
```ts
const allNavItems = [...navData.navMain, ...navData.navSecondary, ...navAdmin];
```

Add `adminNav` prop to `AppSidebar`:
```tsx
<AppSidebar
  navData={navData}
  adminNav={(
    <Suspense fallback={null}>
      <NavAdminContainer />
    </Suspense>
  )}
  footerWidget={/* ... existing */}
  secondaryNavExtra={/* ... existing */}
  variant="inset"
/>;
```

- [ ] **Step 6: Update sidebar stories**

In `src/stories/layout/sidebar.stories.tsx`, add Lv30 and Lv40 variants:

```ts
import { NavAdmin } from '@/components/sidebar/nav-admin.view';
import { navAdmin } from '@/lib/permissions';

export const AdminLv30: Story = {
  args: {
    navData,
    footerWidget: <NavUserView user={user} />,
    adminNav: <NavAdmin items={navAdmin.filter(i => i.minLevel <= 30)} />,
  },
};

export const AdminLv40: Story = {
  args: {
    navData,
    footerWidget: <NavUserView user={user} />,
    adminNav: <NavAdmin items={navAdmin} />,
  },
};
```

- [ ] **Step 7: Run lint and verify storybook compiles**

Run: `pnpm lint`
Expected: PASS

Run: `pnpm storybook --ci` (or start storybook and verify sidebar stories render)

- [ ] **Step 8: Commit**

```bash
git add src/lib/navData.ts src/lib/permissions.ts \
  src/components/sidebar/nav-admin.container.tsx \
  src/components/sidebar/nav-admin.view.tsx \
  src/components/sidebar/app-sidebar.view.tsx \
  src/routes/_workbenchLayout.tsx \
  src/stories/layout/sidebar.stories.tsx
git commit -m "feat(admin): add permission-driven admin sidebar navigation"
```

---

## Task 4: Placeholder Data Hooks

**Files:**
- Create: all files in `src/hooks/data/` listed in the File Map

All hooks return placeholder stub state (`data: undefined, isPending: true, isError: false`) so containers compile and render skeletons. Replace with generated hooks after backend APIs land and `pnpm gen` is run.

- [ ] **Step 1: Create placeholder query hooks**

Each hook follows this pattern:

```ts
// src/hooks/data/useAdminEvents.ts
export interface AdminEventsParams {
  type?: string;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export function useAdminEvents(_params?: AdminEventsParams) {
  // TODO: replace with generated hook after pnpm gen
  return { data: undefined, isPending: true, isError: false } as const;
}
```

Create these files with the same pattern, each with appropriate params interfaces:

| File | Params |
|---|---|
| `useAdminEvents.ts` | `type?, page?, page_size?, sort_by?, sort_dir?` |
| `useAdminEventDetail.ts` | `eventId: string` |
| `useAdminEventMutations.ts` | Exports: `useCreateEvent()`, `useUpdateEvent()`, `useDeleteEvent()`, `useCreateGuide()`, `useUpdateGuide()` — each returns `{ mutateAsync: async () => {}, isPending: false }` |
| `useAdminAttendance.ts` | `eventId: string, name?, kyc_status?, page?, page_size?, sort_by?, sort_dir?` |
| `useAdminAgendaList.ts` | `eventId: string` |
| `useAdminAgendaMutations.ts` | Exports: `useReviewAgenda()`, `useScheduleAgenda()`, `useAdminEditAgenda()` — mutation stubs |
| `useAgendaMyList.ts` | `eventId: string` |
| `useAgendaSubmit.ts` | Exports: `useSubmitAgenda()`, `useEditAgenda()` — mutation stubs |
| `useAgendaSchedule.ts` | `eventId: string` |
| `useAdminUsers.ts` | `permission_level?, page?, page_size?, sort_by?, sort_dir?` |
| `useGlobalStats.ts` | (none) |
| `useEventStats.ts` | `eventId: string` |

For mutation hooks, use this pattern:

```ts
// src/hooks/data/useAdminEventMutations.ts
export function useCreateEvent() {
  // TODO: replace with generated hook after pnpm gen
  return { mutateAsync: async (_body: unknown) => {}, isPending: false };
}

export function useUpdateEvent() {
  // TODO: replace with generated hook after pnpm gen
  return { mutateAsync: async (_body: unknown) => {}, isPending: false };
}

export function useDeleteEvent() {
  // TODO: replace with generated hook after pnpm gen
  return { mutateAsync: async (_body: unknown) => {}, isPending: false };
}

export function useCreateGuide() {
  // TODO: replace with generated hook after pnpm gen
  return { mutateAsync: async (_body: unknown) => {}, isPending: false };
}

export function useUpdateGuide() {
  // TODO: replace with generated hook after pnpm gen
  return { mutateAsync: async (_body: unknown) => {}, isPending: false };
}
```

- [ ] **Step 2: Run lint**

Run: `pnpm lint`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/hooks/data/useAdmin*.ts src/hooks/data/useAgenda*.ts \
  src/hooks/data/useGlobalStats.ts src/hooks/data/useEventStats.ts
git commit -m "feat(admin): add placeholder data hooks for admin APIs"
```

---

## Task 5: Admin Route Scaffolding + Event Tabs

**Files:**
- Create: all route files listed in the File Map
- Create: `src/components/admin/events/event-admin-tabs.view.tsx`

Each route follows the existing pattern: `Suspense` with skeleton fallback wrapping a container. Permission guard via `useUserInfo` — redirect to `/` if unauthorized.

- [ ] **Step 1: Create the event tabs view component**

```ts
// src/components/admin/events/event-admin-tabs.view.tsx
import { Link } from '@tanstack/react-router';

const tabs = [
  { label: '详情/编辑', to: '/admin/events/$eventId' },
  { label: '出勤', to: '/admin/events/$eventId/attendance' },
  { label: '议程', to: '/admin/events/$eventId/agenda' },
  { label: '统计', to: '/admin/events/$eventId/stats' },
] as const;

export function EventAdminTabs({ eventId }: { eventId: string }) {
  return (
    <div className="border-b">
      <nav className="flex gap-4 px-4 lg:px-6">
        {tabs.map(tab => (
          <Link
            key={tab.to}
            to={tab.to}
            params={{ eventId }}
            className="border-b-2 border-transparent px-1 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:border-primary data-[status=active]:text-foreground"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
```

- [ ] **Step 2: Create empty skeleton stubs for all admin components**

Route files import skeletons and containers. To avoid import errors, create empty stub files for every skeleton and container that routes reference. Each stub exports the component as a simple placeholder:

```ts
// Example stub: src/components/admin/events/event-admin-list.skeleton.tsx
import { Skeleton } from '@/components/ui/skeleton';

export function EventAdminListSkeleton() {
  return <Skeleton className="h-96 w-full" />;
}
```

```ts
// Example stub: src/components/admin/events/event-admin-list.container.tsx
export function EventAdminListContainer() {
  return <div>TODO: Event Admin List</div>;
}
```

Create stubs for all skeletons and containers referenced by routes:
- `event-admin-list.skeleton.tsx` + `event-admin-list.container.tsx`
- `event-admin-form.skeleton.tsx` + `event-admin-form.container.tsx`
- `attendance-list.skeleton.tsx` + `attendance-list.container.tsx`
- `agenda-list.skeleton.tsx` + `agenda-list.container.tsx`
- `event-stats.skeleton.tsx` + `event-stats.container.tsx`
- `user-admin-list.skeleton.tsx` + `user-admin-list.container.tsx`
- `global-stats.skeleton.tsx` + `global-stats.container.tsx`

These stubs will be replaced with full implementations in Tasks 7-12.

- [ ] **Step 3: Create route files**

Each route file follows one of two patterns:

**Leaf route pattern** (e.g., `admin/events/index.tsx`):
```ts
// src/routes/_workbenchLayout/admin/events/index.tsx
import { createFileRoute, redirect } from '@tanstack/react-router';
import { Suspense } from 'react';
import { EventAdminListContainer } from '@/components/admin/events/event-admin-list.container';
import { EventAdminListSkeleton } from '@/components/admin/events/event-admin-list.skeleton';

export const Route = createFileRoute('/_workbenchLayout/admin/events/')({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<EventAdminListSkeleton />}>
      <EventAdminListContainer />
    </Suspense>
  );
}
```

**Tab layout route** (`admin/events/$eventId.tsx`):
```ts
// src/routes/_workbenchLayout/admin/events/$eventId.tsx
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Suspense } from 'react';
import { EventAdminTabs } from '@/components/admin/events/event-admin-tabs.view';

export const Route = createFileRoute('/_workbenchLayout/admin/events/$eventId')({
  component: RouteComponent,
});

function RouteComponent() {
  const { eventId } = Route.useParams();

  return (
    <div className="flex flex-col">
      <EventAdminTabs eventId={eventId} />
      <div className="flex-1 p-4 lg:p-6">
        <Outlet />
      </div>
    </div>
  );
}
```

Create all 9 route files following these patterns. For routes requiring Lv40+ (`users/index.tsx`, `stats/index.tsx`), import and use the container/skeleton for that module. Each child tab route (`$eventId/index.tsx`, `$eventId/attendance.tsx`, etc.) wraps its container in Suspense.

Note: The `routeTree.gen.ts` file will be auto-regenerated by TanStack Router's Vite plugin when dev server runs. Do not edit it manually.

- [ ] **Step 4: Run the dev server briefly to regenerate route tree**

Run: `pnpm dev` (then stop after route tree generates — look for `routeTree.gen.ts` update)

- [ ] **Step 5: Run lint**

Run: `pnpm lint`
Expected: PASS (all imports resolve to stub files)

- [ ] **Step 6: Commit**

```bash
git add src/routes/_workbenchLayout/admin/ \
  src/components/admin/ \
  src/routeTree.gen.ts
git commit -m "feat(admin): scaffold admin routes, stubs, and event tab navigation"
```

---

## Task 6: Shared Example Data for Stories

**Files:**
- Create: `src/stories/admin/admin.examples.ts`

All admin stories share example data. Create this before building components so stories can reference it.

- [ ] **Step 1: Create shared example data**

```ts
// src/stories/admin/admin.examples.ts

export const exampleAdminEvents = [
  {
    event_id: '1',
    name: 'NixOS 2026 Annual Meetup',
    type: 'official',
    thumbnail: '',
    start_time: '2026-04-15T09:00:00Z',
    end_time: '2026-04-15T18:00:00Z',
    join_count: 150,
    checkin_count: 120,
    enable_kyc: true,
  },
  {
    event_id: '2',
    name: 'Nix Flakes 学习小组',
    type: 'party',
    thumbnail: '',
    start_time: '2026-04-20T14:00:00Z',
    end_time: '2026-04-20T17:00:00Z',
    join_count: 30,
    checkin_count: 0,
    enable_kyc: false,
  },
];

export const exampleAttendance = [
  {
    user_id: '1',
    username: 'alice',
    nickname: 'Alice',
    avatar: '',
    kyc_type: 'id_card',
    kyc_status: 'approved',
    joined_at: '2026-04-10T10:00:00Z',
    checked_in_at: '2026-04-15T09:15:00Z',
  },
  {
    user_id: '2',
    username: 'bob',
    nickname: 'Bob',
    avatar: '',
    kyc_type: null,
    kyc_status: null,
    joined_at: '2026-04-12T08:00:00Z',
    checked_in_at: null,
  },
];

export const exampleAgendas = [
  {
    agenda_id: '1',
    attendance_id: 'a1',
    name: 'Nix 在生产环境的实践',
    description: 'Tk5peA==', // base64 "Nix" placeholder
    status: 'approved',
    start_time: '2026-04-15T10:00:00Z',
    end_time: '2026-04-15T10:30:00Z',
    submitter_username: 'alice',
  },
  {
    agenda_id: '2',
    attendance_id: 'a2',
    name: 'Flakes 最佳实践分享',
    description: 'Rmxha2Vz', // base64 "Flakes" placeholder
    status: 'pending',
    start_time: '',
    end_time: '',
    submitter_username: 'bob',
  },
  {
    agenda_id: '3',
    attendance_id: 'a3',
    name: '被驳回的提案',
    description: '',
    status: 'rejected',
    start_time: '',
    end_time: '',
    submitter_username: 'charlie',
  },
];

export const exampleUsers = [
  {
    user_id: '1',
    username: 'admin',
    nickname: 'Admin',
    email: 'admin@nixos.cn',
    avatar: '',
    permission_level: 50,
  },
  {
    user_id: '2',
    username: 'moderator',
    nickname: 'Mod',
    email: 'mod@nixos.cn',
    avatar: '',
    permission_level: 40,
  },
  {
    user_id: '3',
    username: 'alice',
    nickname: 'Alice',
    email: 'alice@example.com',
    avatar: '',
    permission_level: 10,
  },
];

export const exampleGlobalStats = {
  total_users: 500,
  permission_distribution: [
    { level: 0, count: 5 },
    { level: 5, count: 10 },
    { level: 10, count: 400 },
    { level: 15, count: 30 },
    { level: 20, count: 10 },
    { level: 30, count: 20 },
    { level: 40, count: 4 },
    { level: 50, count: 1 },
  ],
  event_comparison: [
    { name: 'NixOS 2026 Meetup', join_count: 150, checkin_count: 120 },
    { name: 'Flakes 学习小组', join_count: 30, checkin_count: 25 },
  ],
};

export const exampleEventStats = {
  join_count: 150,
  checkin_count: 120,
  checkin_rate: 0.8,
  kyc_pass_rate: 0.95,
  agenda_count: 12,
};
```

- [ ] **Step 2: Commit**

```bash
git add src/stories/admin/admin.examples.ts
git commit -m "feat(admin): add shared example data for admin stories"
```

---

## Task 7: Event Admin List

**Files:**
- Create: `src/components/admin/events/event-admin-list.container.tsx`
- Create: `src/components/admin/events/event-admin-list.view.tsx`
- Create: `src/components/admin/events/event-admin-list.skeleton.tsx`
- Create: `src/stories/admin/events/event-admin-list.stories.tsx`

- [ ] **Step 1: Create the skeleton**

```ts
// src/components/admin/events/event-admin-list.skeleton.tsx
import { Skeleton } from '@/components/ui/skeleton';

export function EventAdminListSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-9 w-24" />
      </div>
      <Skeleton className="h-10 w-64" />
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-9 w-48 self-center" />
    </div>
  );
}
```

- [ ] **Step 2: Create the view**

The view receives typed props and renders the event table. It handles:
- Type tab filter (Official / Party / 全部) for Lv40+ users
- Sortable column headers (click to toggle sort)
- Row actions: Edit, Attendance, Agenda, Stats, Delete (Lv40+ only with confirmation)
- Pagination controls at bottom
- Create button linking to `/admin/events/new`

```ts
// src/components/admin/events/event-admin-list.view.tsx
import { Link } from '@tanstack/react-router';
import {
  IconEdit,
  IconEye,
  IconFileText,
  IconTrash,
} from '@tabler/icons-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { isOfficialAdmin } from '@/lib/permissions';

export interface AdminEventRow {
  event_id: string;
  name: string;
  type: string;
  thumbnail: string;
  start_time: string;
  end_time: string;
  join_count: number;
  checkin_count: number;
  enable_kyc: boolean;
}

interface EventAdminListViewProps {
  events: AdminEventRow[];
  total: number;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  typeFilter: string | undefined;
  permissionLevel: number;
  onPageChange: (page: number) => void;
  onSortChange: (sortBy: string) => void;
  onTypeFilterChange: (type: string | undefined) => void;
  onDelete: (eventId: string) => void;
}

export function EventAdminListView({
  events,
  total,
  page,
  pageSize,
  sortBy,
  sortDir,
  typeFilter,
  permissionLevel,
  onPageChange,
  onSortChange,
  onTypeFilterChange,
  onDelete,
}: EventAdminListViewProps) {
  const totalPages = Math.ceil(total / pageSize);
  const showTypeFilter = isOfficialAdmin(permissionLevel);

  function SortableHeader({ column, children }: { column: string; children: React.ReactNode }) {
    const isActive = sortBy === column;
    return (
      <TableHead
        className="cursor-pointer select-none"
        onClick={() => onSortChange(column)}
      >
        <span className="flex items-center gap-1">
          {children}
          {isActive && (sortDir === 'asc' ? '↑' : '↓')}
        </span>
      </TableHead>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">活动管理</h2>
        <Button asChild>
          <Link to="/admin/events/new">创建活动</Link>
        </Button>
      </div>

      {showTypeFilter && (
        <div className="flex gap-2">
          {[
            { label: '全部', value: undefined },
            { label: 'Official', value: 'official' },
            { label: 'Party', value: 'party' },
          ].map(opt => (
            <Button
              key={opt.label}
              variant={typeFilter === opt.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => onTypeFilterChange(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12" />
            <SortableHeader column="name">名称</SortableHeader>
            <TableHead>类型</TableHead>
            <SortableHeader column="start_time">开始时间</SortableHeader>
            <SortableHeader column="join_count">报名数</SortableHeader>
            <SortableHeader column="checkin_count">签到数</SortableHeader>
            <TableHead>操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {events.map(event => (
            <TableRow key={event.event_id}>
              <TableCell>
                {event.thumbnail
                  ? <img src={event.thumbnail} alt="" className="size-10 rounded object-cover" />
                  : <div className="size-10 rounded bg-muted" />}
              </TableCell>
              <TableCell className="font-medium">{event.name}</TableCell>
              <TableCell>
                <Badge variant={event.type === 'official' ? 'default' : 'secondary'}>
                  {event.type === 'official' ? 'Official' : 'Party'}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {new Date(event.start_time).toLocaleDateString('zh-CN')}
              </TableCell>
              <TableCell>{event.join_count}</TableCell>
              <TableCell>{event.checkin_count}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/admin/events/$eventId" params={{ eventId: event.event_id }}>
                      <IconEdit className="size-4" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/admin/events/$eventId/attendance" params={{ eventId: event.event_id }}>
                      <IconEye className="size-4" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link to="/admin/events/$eventId/agenda" params={{ eventId: event.event_id }}>
                      <IconFileText className="size-4" />
                    </Link>
                  </Button>
                  {isOfficialAdmin(permissionLevel) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        if (window.confirm('确定要删除此活动吗？此操作不可撤销。')) {
                          onDelete(event.event_id);
                        }
                      }}
                    >
                      <IconTrash className="size-4" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            上一页
          </Button>
          <span className="text-sm text-muted-foreground">
            {page}
            {' '}
            /
            {' '}
            {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            下一页
          </Button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create the container**

```ts
// src/components/admin/events/event-admin-list.container.tsx
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAdminEvents } from '@/hooks/data/useAdminEvents';
import { useDeleteEvent } from '@/hooks/data/useAdminEventMutations';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { canManageEvents } from '@/lib/permissions';
import { EventAdminListSkeleton } from './event-admin-list.skeleton';
import { EventAdminListView } from './event-admin-list.view';

export function EventAdminListContainer() {
  const { data: userData } = useUserInfo();
  const permissionLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();

  // All hooks MUST be called before any conditional return (Rules of Hooks)
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('start_time');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);

  const { data, isPending } = useAdminEvents({
    type: typeFilter,
    page,
    page_size: 20,
    sort_by: sortBy,
    sort_dir: sortDir,
  });

  const { mutateAsync: deleteEvent } = useDeleteEvent();

  // Permission guard — redirect after all hooks are called
  useEffect(() => {
    if (!canManageEvents(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  if (isPending || !data) {
    return <EventAdminListSkeleton />;
  }

  function handleSortChange(column: string) {
    if (sortBy === column) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    }
    else {
      setSortBy(column);
      setSortDir('desc');
    }
  }

  function handleTypeFilterChange(type: string | undefined) {
    setTypeFilter(type);
    setPage(1);
  }

  async function handleDelete(eventId: string) {
    try {
      await deleteEvent({ event_id: eventId });
      toast.success('活动已删除');
      // TODO: invalidate admin events query
    }
    catch {
      toast.error('删除失败，请重试');
    }
  }

  return (
    <EventAdminListView
      events={data.events ?? []}
      total={data.total ?? 0}
      page={page}
      pageSize={20}
      sortBy={sortBy}
      sortDir={sortDir}
      typeFilter={typeFilter}
      permissionLevel={permissionLevel}
      onPageChange={setPage}
      onSortChange={handleSortChange}
      onTypeFilterChange={handleTypeFilterChange}
      onDelete={eventId => void handleDelete(eventId)}
    />
  );
}
```

**Important pattern for all admin containers:** All hooks must be called before any conditional return (React Rules of Hooks). Use `useEffect` for navigation-based permission guards, and a separate `if` return for rendering `null`. This pattern applies to every container in Tasks 9-12 as well.

- [ ] **Step 4: Create story**

```ts
// src/stories/admin/events/event-admin-list.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-vite';
import { EventAdminListSkeleton } from '@/components/admin/events/event-admin-list.skeleton';
import { EventAdminListView } from '@/components/admin/events/event-admin-list.view';
import { PERMISSION_LEVELS } from '@/lib/permissions';
import { exampleAdminEvents } from '../admin.examples';

const meta = {
  title: 'Admin/Events/EventAdminList',
  component: EventAdminListView,
} satisfies Meta<typeof EventAdminListView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Lv40: Story = {
  args: {
    events: exampleAdminEvents,
    total: 2,
    page: 1,
    pageSize: 20,
    sortBy: 'start_time',
    sortDir: 'desc',
    typeFilter: undefined,
    permissionLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
    onPageChange: () => {},
    onSortChange: () => {},
    onTypeFilterChange: () => {},
    onDelete: () => {},
  },
};

export const Lv30: Story = {
  args: {
    ...Lv40.args!,
    permissionLevel: PERMISSION_LEVELS.PARTY_EVENT_HOLDER,
  },
};

export const Loading: Story = {
  render: () => <EventAdminListSkeleton />,
};
```

- [ ] **Step 5: Run lint**

Run: `pnpm lint`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/events/event-admin-list.*.tsx \
  src/stories/admin/events/event-admin-list.stories.tsx
git commit -m "feat(admin): add event admin list with table, sort, filter, pagination"
```

---

## Task 8: Event Admin Form (Create + Edit)

**Files:**
- Create: `src/components/admin/events/event-admin-form.container.tsx`
- Create: `src/components/admin/events/event-admin-form.view.tsx`
- Create: `src/components/admin/events/event-admin-form.skeleton.tsx`
- Create: `src/stories/admin/events/event-admin-form.stories.tsx`

The form handles both create (no `eventId` prop) and edit (with `eventId` prop) modes. Uses TanStack Form + Zod validation. Markdown editors for `description` and `attendance_guide` (stored as base64). `type` and `enable_kyc` are read-only badges in edit mode. `is_agenda_published` toggle has pre-flight validation.

- [ ] **Step 1: Create the skeleton**

```ts
// src/components/admin/events/event-admin-form.skeleton.tsx
import { Skeleton } from '@/components/ui/skeleton';

export function EventAdminFormSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 lg:p-6">
      <Skeleton className="h-8 w-48" />
      <div className="space-y-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-10 w-32" />
    </div>
  );
}
```

- [ ] **Step 2: Create the view**

The view should include:
- Fields: `name`, `subtitle`, `description` (textarea/markdown), `thumbnail` (URL input), `start_time`, `end_time` (datetime-local inputs), `attendance_guide` (textarea/markdown)
- Create mode only: `type` dropdown (disabled for Lv30, active for Lv40+), `enable_kyc` toggle
- Edit mode only: `type` and `enable_kyc` as read-only badges, `is_agenda_published` toggle with pre-flight validation
- Zod validation: name required, start_time < end_time
- Submit button with loading state
- `description` and `attendance_guide` values are converted to/from base64 using `utf8ToBase64` / `base64ToUtf8` from `@/lib/utils`

Use the TanStack Form pattern from `edit-profile.dialog.view.tsx` — `form.Field` wrappers with `Field`, `FieldLabel`, `FieldError` components.

The view receives these props:
```ts
interface EventAdminFormViewProps {
  mode: 'create' | 'edit';
  permissionLevel: number;
  defaultValues?: EventFormValues;
  isAgendaPublishBlocked?: { pendingCount: number; unscheduledCount: number } | null;
  onSubmit: (values: EventFormValues) => Promise<void>;
}
```

This is a large component (~200-250 lines). Follow the existing form pattern exactly. Key details:
- `type` field: `<Select>` with `disabled={permissionLevel < 40}` in create mode, `<Badge>` in edit mode
- `enable_kyc` field: `<Switch>` in create mode, `<Badge>` in edit mode
- `is_agenda_published` field (edit only): `<Switch>` that checks `isAgendaPublishBlocked` before toggling — if blocked, show inline error with counts
- datetime inputs use `<Input type="datetime-local" />`

- [ ] **Step 3: Create the container**

The container handles two modes:
- **Create mode** (no `eventId`): Calls `useCreateEvent()` then `useCreateGuide()` sequentially
- **Edit mode** (with `eventId`): Fetches event detail, calls `useUpdateEvent()` and `useUpdateGuide()` in parallel

```ts
// src/components/admin/events/event-admin-form.container.tsx
interface Props {
  eventId?: string;
}
```

On successful create: navigate to `/admin/events/$eventId`. On successful edit: show toast. On guide POST/PATCH failure: show inline warning without rolling back.

For `is_agenda_published` pre-flight validation in edit mode: the container should also fetch `useAdminAgendaList(eventId)` and derive:
- `pendingCount`: agendas with `status === 'pending'`
- `unscheduledCount`: agendas with `status === 'approved'` and zero `start_time` or `end_time`

Pass `isAgendaPublishBlocked: { pendingCount, unscheduledCount } | null` to the view. The view disables the publish toggle when already published (`is_agenda_published === true`, write-once) or when either count is > 0. Show inline errors: "还有 N 个议程待审核" / "还有 N 个已通过议程未排期".

- [ ] **Step 4: Create story**

```ts
// src/stories/admin/events/event-admin-form.stories.tsx
// Variants: CreateLv30, CreateLv40, Edit, Loading
```

- [ ] **Step 5: Run lint**

Run: `pnpm lint`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/events/event-admin-form.*.tsx \
  src/stories/admin/events/event-admin-form.stories.tsx
git commit -m "feat(admin): add event create/edit form with validation"
```

---

## Task 9: Attendance List

**Files:**
- Create: `src/components/admin/attendance/attendance-list.container.tsx`
- Create: `src/components/admin/attendance/attendance-list.view.tsx`
- Create: `src/components/admin/attendance/attendance-list.skeleton.tsx`
- Create: `src/stories/admin/attendance/attendance-list.stories.tsx`

Table with server-side pagination (page_size: 50), sort by `joined_at desc`, filters for `name` (substring) and `kyc_status` (exact). Sortable columns: `username`, `joined_at`, `checked_in_at`.

- [ ] **Step 1: Create skeleton**

Similar structure to event list skeleton, but with filter inputs placeholder.

- [ ] **Step 2: Create view**

```ts
// src/components/admin/attendance/attendance-list.view.tsx
interface AttendanceListViewProps {
  attendees: AttendanceRow[];
  total: number;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  nameFilter: string;
  kycStatusFilter: string | undefined;
  onPageChange: (page: number) => void;
  onSortChange: (column: string) => void;
  onNameFilterChange: (name: string) => void;
  onKycStatusFilterChange: (status: string | undefined) => void;
}
```

Columns: user info (avatar + username), KYC type, KYC status badge, joined_at, checked_in_at. Filter inputs above the table — text input for name, select for kyc_status. Resetting filters resets to page 1.

- [ ] **Step 3: Create container**

Reads `eventId` from route params. Permission guard: must be manager (Lv30 owner or Lv40+). Manages filter/sort/pagination state. Uses `useAdminAttendance` hook.

- [ ] **Step 4: Create story**

Primary + Loading variants.

- [ ] **Step 5: Run lint and commit**

```bash
git add src/components/admin/attendance/*.tsx \
  src/stories/admin/attendance/attendance-list.stories.tsx
git commit -m "feat(admin): add attendance list with filters and pagination"
```

---

## Task 10: Admin Agenda List (Review + Schedule)

**Files:**
- Create: `src/components/admin/agenda/agenda-list.container.tsx`
- Create: `src/components/admin/agenda/agenda-list.view.tsx`
- Create: `src/components/admin/agenda/agenda-list.skeleton.tsx`
- Create: `src/stories/admin/agenda/agenda-list.stories.tsx`

This is the most complex admin table. It combines review actions (approve/reject) with inline scheduling (datetime pickers for start_time/end_time on approved agendas).

- [ ] **Step 1: Create skeleton**

- [ ] **Step 2: Create the view**

Columns: submitter username, name, description (truncated with expand-on-click), status badge (待审核/已通过/已驳回), actions.

Actions per row based on state:
- **Pending + not published**: Approve, Reject buttons
- **Approved + not published**: "Schedule" action (inline datetime pickers or popover)
- **Approved + published**: "Schedule" still available, but Approve/Reject disabled
- **Any status**: Edit (name, description)

Schedule validation (inline errors):
1. `end_time > start_time`
2. Both within event's `start_time`/`end_time`
3. No overlap with other scheduled agendas — on conflict, show the conflicting agenda name + time

Unscheduled approved agendas show "待排期" label.

Props:
```ts
interface AgendaListViewProps {
  agendas: AgendaRow[];
  isPublished: boolean;
  eventStartTime: string;
  eventEndTime: string;
  onApprove: (agendaId: string) => void;
  onReject: (agendaId: string) => void;
  onSchedule: (agendaId: string, startTime: string, endTime: string) => void;
  onEdit: (agendaId: string, name: string, description: string) => void;
}
```

- [ ] **Step 3: Create container**

Reads `eventId` from route params. Uses `useAdminAgendaList` + `useAdminAgendaMutations`. Handles all mutation callbacks with toast feedback. Invalidates agenda list query after each action.

- [ ] **Step 4: Create story**

Variants: Pending agendas, Approved+Scheduled, Published state, Loading.

- [ ] **Step 5: Run lint and commit**

```bash
git add src/components/admin/agenda/*.tsx \
  src/stories/admin/agenda/agenda-list.stories.tsx
git commit -m "feat(admin): add agenda review and schedule management"
```

---

## Task 11: User Management + Permission Edit Dialog

**Files:**
- Create: `src/components/admin/users/user-admin-list.container.tsx`
- Create: `src/components/admin/users/user-admin-list.view.tsx`
- Create: `src/components/admin/users/user-admin-list.skeleton.tsx`
- Create: `src/components/admin/users/user-permission-edit.dialog.container.tsx`
- Create: `src/components/admin/users/user-permission-edit.dialog.view.tsx`
- Create: `src/components/admin/users/user-permission-edit.dialog.skeleton.tsx`
- Create: `src/stories/admin/users/user-admin-list.stories.tsx`
- Create: `src/stories/admin/users/user-permission-edit.dialog.stories.tsx`

- [ ] **Step 1: Create skeletons**

Both list and dialog skeletons.

- [ ] **Step 2: Create the user list view**

Table (page_size: 50, sort: permission_level desc, tiebreaker: username asc). Columns: avatar, username, email, permission_level badge (labeled by role name via `getRoleLabel`), actions.

Sortable: username, permission_level. Filter: `permission_level` dropdown (exact match). Click row or "Edit" button to open permission edit dialog.

Props:
```ts
interface UserAdminListViewProps {
  users: UserRow[];
  total: number;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  levelFilter: number | undefined;
  currentUserId: string;
  currentUserLevel: number;
  onPageChange: (page: number) => void;
  onSortChange: (column: string) => void;
  onLevelFilterChange: (level: number | undefined) => void;
  onEditUser: (userId: string, currentLevel: number) => void;
}
```

- [ ] **Step 3: Create the permission edit dialog view**

Uses `canEditPermission()` and `getAssignableLevels()` from `@/lib/permissions`. Dialog contains a `<Select>` dropdown with only assignable levels, plus the current level shown as a badge. Submit button calls `PATCH /user/update`.

Props:
```ts
interface UserPermissionEditDialogViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUserId: string;
  targetUsername: string;
  targetCurrentLevel: number;
  assignableLevels: number[];
  onSubmit: (newLevel: number) => Promise<void>;
}
```

- [ ] **Step 4: Create containers**

User list container: permission guard (Lv40+), manages pagination/sort/filter state, manages dialog open state + selected user. Permission edit dialog container: wraps `useUpdateUser` mutation.

- [ ] **Step 5: Create stories**

User list: Lv40 view, Lv50 view, Loading. Permission edit dialog: Lv40 editor, Lv50 editor.

- [ ] **Step 6: Run lint and commit**

```bash
git add src/components/admin/users/*.tsx \
  src/stories/admin/users/*.stories.tsx
git commit -m "feat(admin): add user management with permission editing"
```

---

## Task 12: Stats — Global + Per-Event

**Files:**
- Create: `src/components/admin/stats/global-stats.container.tsx`
- Create: `src/components/admin/stats/global-stats.view.tsx`
- Create: `src/components/admin/stats/global-stats.skeleton.tsx`
- Create: `src/components/admin/stats/event-stats.container.tsx`
- Create: `src/components/admin/stats/event-stats.view.tsx`
- Create: `src/components/admin/stats/event-stats.skeleton.tsx`
- Create: `src/stories/admin/stats/global-stats.stories.tsx`
- Create: `src/stories/admin/stats/event-stats.stories.tsx`

- [ ] **Step 1: Create skeletons**

- [ ] **Step 2: Create global stats view**

Uses the existing `ChartContainer`, `ChartTooltip`, `ChartTooltipContent` from `@/components/ui/chart.tsx` + Recharts.

Content:
- Total users count (large number)
- Permission level distribution (BarChart — x: role label, y: count)
- Per-event comparison (grouped BarChart — event name vs join_count + checkin_count)

Props:
```ts
interface GlobalStatsViewProps {
  totalUsers: number;
  permissionDistribution: { level: number; count: number }[];
  eventComparison: { name: string; join_count: number; checkin_count: number }[];
}
```

- [ ] **Step 3: Create per-event stats view**

Simple stat cards: join_count, checkin rate (percentage), KYC pass rate (percentage), agenda submission count.

Props:
```ts
interface EventStatsViewProps {
  joinCount: number;
  checkinCount: number;
  checkinRate: number;
  kycPassRate: number;
  agendaCount: number;
}
```

- [ ] **Step 4: Create containers**

Global: permission guard (Lv40+), uses `useGlobalStats`. Per-event: reads `eventId` from params, uses `useEventStats`.

- [ ] **Step 5: Create stories**

Both global and per-event, Primary + Loading variants.

- [ ] **Step 6: Run lint and commit**

```bash
git add src/components/admin/stats/*.tsx \
  src/stories/admin/stats/*.stories.tsx
git commit -m "feat(admin): add global and per-event statistics views"
```

---

## Task 13: User-Facing Agenda — Submit Dialog

**Files:**
- Create: `src/components/agenda/agenda-submit.dialog.container.tsx`
- Create: `src/components/agenda/agenda-submit.dialog.view.tsx`
- Create: `src/components/agenda/agenda-submit.dialog.skeleton.tsx`
- Create: `src/stories/agenda/agenda-submit.dialog.stories.tsx`

- [ ] **Step 1: Create skeleton**

- [ ] **Step 2: Create the view**

Dialog with TanStack Form. Fields: `name` (text, required, max 255), `description` (textarea/markdown, required). Supports both create and edit mode (edit pre-fills values).

Submission blocked when `now >= event.start_time` or `event.isAgendaPublished`. Max 5 pending agendas limit — when at limit, button disabled with note.

Props:
```ts
interface AgendaSubmitDialogViewProps {
  mode: 'create' | 'edit';
  defaultValues?: { name: string; description: string };
  isBlocked: boolean;
  blockReason?: string;
  onSubmit: (values: { name: string; description: string }) => Promise<void>;
  trigger: React.ReactNode;
}
```

- [ ] **Step 3: Create container**

Checks submission deadline and pending count. Uses `useAgendaSubmit` hook (submit or edit mutation). Derives pending count from `useAgendaMyList(eventId)` data by filtering for `status === 'pending'`. If `pendingCount >= 5`, pass `isBlocked: true` and `blockReason: '您已提交 5 个待审核议程'`.

- [ ] **Step 4: Create story**

Variants: Create, Edit, Blocked (deadline), Blocked (limit), Loading.

- [ ] **Step 5: Run lint and commit**

```bash
git add src/components/agenda/agenda-submit.dialog.*.tsx \
  src/stories/agenda/agenda-submit.dialog.stories.tsx
git commit -m "feat(agenda): add user-facing agenda submit/edit dialog"
```

---

## Task 14: User-Facing Agenda — My List + Public Schedule

**Files:**
- Create: `src/components/agenda/agenda-my-list.container.tsx`
- Create: `src/components/agenda/agenda-my-list.view.tsx`
- Create: `src/components/agenda/agenda-my-list.skeleton.tsx`
- Create: `src/components/agenda/agenda-schedule.container.tsx`
- Create: `src/components/agenda/agenda-schedule.view.tsx`
- Create: `src/components/agenda/agenda-schedule.skeleton.tsx`
- Create: `src/stories/agenda/agenda-my-list.stories.tsx`
- Create: `src/stories/agenda/agenda-schedule.stories.tsx`

- [ ] **Step 1: Create skeletons**

- [ ] **Step 2: Create "我的议程" list view**

Card component showing user's agendas with status badges (待审核 / 已通过 / 已驳回) and scheduled times. Pending agendas show "编辑" action (only when submission not blocked). Uses the edit mode of `AgendaSubmitDialogContainer`.

Props:
```ts
interface AgendaMyListViewProps {
  agendas: MyAgendaRow[];
  isSubmissionBlocked: boolean;
  onEdit: (agendaId: string, name: string, description: string) => void;
}
```

- [ ] **Step 3: Create "活动日程" schedule view**

Card showing the published schedule. Each row: time range (formatted), agenda name, submitter username. Click to expand description (rendered as markdown via `react-markdown`). Visible to all users (including unauthenticated) when `isAgendaPublished`.

Props:
```ts
interface AgendaScheduleViewProps {
  scheduleItems: ScheduleItem[];
}
```

- [ ] **Step 4: Create containers**

My-list: uses `useAgendaMyList`, checks submission deadline. Schedule: uses `useAgendaSchedule`, only renders when `isAgendaPublished`.

- [ ] **Step 5: Create stories**

My-list: pending/approved/rejected variants, published state. Schedule: with expanded description.

- [ ] **Step 6: Run lint and commit**

```bash
git add src/components/agenda/*.tsx \
  src/stories/agenda/agenda-my-list.stories.tsx \
  src/stories/agenda/agenda-schedule.stories.tsx
git commit -m "feat(agenda): add user-facing my-agenda list and public schedule"
```

---

## Task 15: Integrate Agenda into Event Detail Page

**Files:**
- Modify: `src/components/events/types.ts`
- Modify: `src/components/events/event-detail.container.tsx`
- Modify: `src/components/events/event-detail.view.tsx`

- [ ] **Step 1: Add `isAgendaPublished` to `EventInfo` type**

In `src/components/events/types.ts`, add to the `EventInfo` interface:
```ts
isAgendaPublished: boolean;
```

Update `toEventInfo` to map it:
```ts
isAgendaPublished: raw.is_agenda_published ?? false,
```

- [ ] **Step 2: Add agenda components to event detail view**

In `event-detail.view.tsx`, add three new sections to the left column (below 参会指南 card):

1. **活动日程 card** (top): `<AgendaScheduleContainer>` — visible when `isAgendaPublished`. Wrapped in `<Suspense>` with skeleton.

2. **我的议程 card** (below schedule): `<AgendaMyListContainer>` — visible to joined attendees. Wrapped in `<Suspense>` with skeleton.

3. **提交议程 button** in the right-column sticky card (below join/checkin button): `<AgendaSubmitDialogContainer>` — visible when user joined, `now < start_time`, and `!isAgendaPublished`.

The event detail container passes `isAgendaPublished` from the mapped `EventInfo` to the view (already available after Step 1's type change).

- [ ] **Step 3: Run lint**

Run: `pnpm lint`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add src/components/events/types.ts \
  src/components/events/event-detail.container.tsx \
  src/components/events/event-detail.view.tsx
git commit -m "feat(agenda): integrate agenda cards into event detail page"
```

---

## Task 16: Build Verification

- [ ] **Step 1: Run full build**

Run: `pnpm build`
Expected: TypeScript check passes, Vite bundle succeeds.

If there are type errors from placeholder hooks not matching expected shapes, fix the hook return types to satisfy the containers.

- [ ] **Step 2: Run lint**

Run: `pnpm lint`
Expected: No errors.

- [ ] **Step 3: Verify storybook compiles**

Run: `pnpm storybook --ci` (starts storybook in CI mode, exits on build error)
Expected: All stories compile and render.

- [ ] **Step 4: Final commit if any fixes were needed**

```bash
git add -A
git commit -m "fix: resolve build and lint issues from admin interface implementation"
```
