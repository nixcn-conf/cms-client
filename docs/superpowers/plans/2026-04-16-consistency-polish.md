# Consistency Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify card surfaces, badge styles, button patterns, typography, and tab navigation across all 13 affected files so the app presents a single coherent DaisyUI-based design system.

**Architecture:** Pure class-swap pass — no logic changes, no new components, no schema changes. Every edit is a Tailwind/DaisyUI class substitution on existing markup. No unit tests are needed (there is no new logic); verification is `pnpm check` + `pnpm lint` + visual smoke test.

**Tech Stack:** SvelteKit 5 (runes), DaisyUI 5, Tailwind CSS 4, Bits UI (dialog triggers)

**Spec:** `docs/superpowers/specs/2026-04-16-consistency-polish-design.md`

---

## File Map

| File                                                     | Change category                 |
| -------------------------------------------------------- | ------------------------------- |
| `src/routes/(app)/+page.svelte`                          | Typography                      |
| `src/lib/components/WorkbenchWelcome.svelte`             | Card bg, CTA buttons            |
| `src/lib/components/WorkbenchCurrentEvent.svelte`        | Card bg, badges, primary button |
| `src/lib/components/WorkbenchProfile.svelte`             | Card bg, CTA button             |
| `src/lib/components/WorkbenchUpcoming.svelte`            | Card bg, inner slot bg, badge   |
| `src/lib/components/EventCard.svelte`                    | Card bg, badges                 |
| `src/lib/components/ProfileCard.svelte`                  | Card outer wrapper              |
| `src/routes/(app)/events/+page.svelte`                   | Tabs, count badge               |
| `src/routes/(app)/events/[eventId]/+page.svelte`         | Card bgs, hero badges           |
| `src/lib/components/AgendaMyList.svelte`                 | Card bg, badges                 |
| `src/lib/components/AgendaSchedule.svelte`               | Card bg                         |
| `src/routes/(app)/(admin)/admin/events/+page.svelte`     | Badge                           |
| `src/routes/(app)/(admin-lv40)/admin/users/+page.svelte` | Badge                           |

---

### Task 1: Page title typography — workbench `+page.svelte`

**Files:**

- Modify: `src/routes/(app)/+page.svelte`

- [ ] **Fix the h1 and subtitle classes**

  In `src/routes/(app)/+page.svelte`, find the `<h1>` inside the `lg:flex` header block and update:

  ```svelte
  <!-- BEFORE -->
  <h1 class="font-display text-[1.75rem] font-light tracking-tight italic">工作台</h1>
  <span class="font-mono text-[0.58rem] tracking-[0.2em] text-base-content/25 uppercase">
  	Workbench · Overview
  </span>

  <!-- AFTER -->
  <h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">工作台</h1>
  <span class="font-mono text-[0.6rem] tracking-[0.2em] text-base-content/25 uppercase">
  	Workbench · Overview
  </span>
  ```

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add src/routes/\(app\)/+page.svelte
  git commit -m "fix(ui): unify workbench page title to font-sans semibold"
  ```

---

### Task 2: Workbench card backgrounds + CTA buttons

**Files:**

- Modify: `src/lib/components/WorkbenchWelcome.svelte`
- Modify: `src/lib/components/WorkbenchCurrentEvent.svelte`
- Modify: `src/lib/components/WorkbenchProfile.svelte`
- Modify: `src/lib/components/WorkbenchUpcoming.svelte`

#### WorkbenchWelcome.svelte

- [ ] **Card background**

  ```svelte
  <!-- BEFORE -->
  <div class="card bg-base-100 card-border">

  <!-- AFTER -->
  <div class="card bg-base-300 card-border">
  ```

- [ ] **CTA chip → .btn.btn-ghost (browse events link)**

  ```svelte
  <!-- BEFORE -->
  <a
    href={resolve('/events' as '/')}
    class="flex items-center justify-center gap-2 rounded-md border border-base-300 px-4 py-3 text-sm text-base-content/60 transition-colors hover:border-primary/60 hover:text-primary"
  >
    <CalendarDays aria-hidden="true" class="size-4" />浏览活动
  </a>

  <!-- AFTER -->
  <a href={resolve('/events' as '/')} class="btn btn-ghost">
    <CalendarDays aria-hidden="true" class="size-4" />浏览活动
  </a>
  ```

- [ ] **CTA chip → .btn.btn-ghost (profile link)**

  ```svelte
  <!-- BEFORE -->
  <a
    href={resolve(`/profile/${user.user_id}` as '/')}
    class="flex items-center justify-center gap-2 rounded-md border border-base-300 px-4 py-3 text-sm text-base-content/60 transition-colors hover:border-primary/60 hover:text-primary"
  >
    <User aria-hidden="true" class="size-4" />个人资料
  </a>

  <!-- AFTER -->
  <a href={resolve(`/profile/${user.user_id}` as '/')} class="btn btn-ghost">
    <User aria-hidden="true" class="size-4" />个人资料
  </a>
  ```

#### WorkbenchCurrentEvent.svelte

- [ ] **Card background**

  ```svelte
  <!-- BEFORE -->
  <div class="card relative overflow-hidden bg-base-100 card-border">

  <!-- AFTER -->
  <div class="card relative overflow-hidden bg-base-300 card-border">
  ```

- [ ] **"进行中" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center gap-1.5 rounded border border-primary/20 bg-primary/10 px-2 py-1 font-mono text-[0.6rem] text-primary"
  >
  	<span class="size-[5px] animate-pulse rounded-full bg-current"></span>进行中
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-primary">
  	<span class="size-[5px] animate-pulse rounded-full bg-current"></span>进行中
  </span>
  ```

- [ ] **"待开始" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center rounded border border-amber-400/20 bg-amber-400/10 px-2 py-1 font-mono text-[0.6rem] text-amber-400"
  >
  	待开始
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-warning">待开始</span>
  ```

- [ ] **"已签到" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center rounded border border-primary/20 bg-primary/10 px-2 py-1 font-mono text-[0.6rem] text-primary"
  >
  	已签到
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-success">已签到</span>
  ```

- [ ] **"立即签到" Dialog.Trigger**

  ```svelte
  <!-- BEFORE -->
  <Dialog.Trigger
  	class="flex w-full items-center justify-center gap-2 rounded-md border border-primary/25 bg-primary/10 px-4 py-3 text-sm text-primary transition-colors hover:bg-primary/20"
  >
  	<QrCode aria-hidden="true" class="size-4" />立即签到
  </Dialog.Trigger>

  <!-- AFTER -->
  <Dialog.Trigger class="btn w-full btn-primary">
  	<QrCode aria-hidden="true" class="size-4" />立即签到
  </Dialog.Trigger>
  ```

#### WorkbenchProfile.svelte

- [ ] **Card background**

  ```svelte
  <!-- BEFORE -->
  <div class="card h-full bg-base-100 card-border">

  <!-- AFTER -->
  <div class="card h-full bg-base-300 card-border">
  ```

- [ ] **Bottom CTA link chip → .btn.btn-ghost**

  ```svelte
  <!-- BEFORE -->
  <a
    href={resolve(`/profile/${userId}` as '/')}
    class="mt-auto flex items-center justify-center gap-2 rounded-md border border-base-300 px-4 py-3 text-sm text-base-content/60 transition-colors hover:border-primary/60 hover:text-primary"
  >
    完善资料 →
  </a>

  <!-- AFTER -->
  <a href={resolve(`/profile/${userId}` as '/')} class="btn btn-ghost mt-auto w-full">
    完善资料 →
  </a>
  ```

#### WorkbenchUpcoming.svelte

- [ ] **Outer card background**

  ```svelte
  <!-- BEFORE -->
  <div class="card bg-base-100 card-border">

  <!-- AFTER -->
  <div class="card bg-base-300 card-border">
  ```

- [ ] **Inner slot card background** (the filled slot `<a>` element)

  ```svelte
  <!-- BEFORE -->
  class="group flex flex-col gap-2 rounded-lg border border-base-300 bg-base-200/50 p-4 transition-colors
  hover:border-base-content/20"

  <!-- AFTER -->
  class="group flex flex-col gap-2 rounded-lg border border-base-300 bg-base-100/50 p-4 transition-colors
  hover:border-base-content/20"
  ```

- [ ] **"待开始" badge inside slot**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center rounded border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 font-mono text-[0.58rem] text-amber-400"
  >
  	待开始
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-sm badge-warning">待开始</span>
  ```

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add src/lib/components/WorkbenchWelcome.svelte \
          src/lib/components/WorkbenchCurrentEvent.svelte \
          src/lib/components/WorkbenchProfile.svelte \
          src/lib/components/WorkbenchUpcoming.svelte
  git commit -m "fix(ui): workbench cards bg-base-300, btn-ghost CTAs, badge-soft status chips"
  ```

---

### Task 3: EventCard

**Files:**

- Modify: `src/lib/components/EventCard.svelte`

- [ ] **Card background**

  ```svelte
  <!-- BEFORE -->
  <div class="card flex flex-col overflow-hidden bg-base-200">

  <!-- AFTER -->
  <div class="card flex flex-col overflow-hidden bg-base-300">
  ```

- [ ] **Image overlay type badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="absolute top-2.5 right-2.5 rounded-[--radius-field] border px-1.5 py-0.5 font-mono text-[0.575rem] tracking-widest uppercase
      {event.type === 'party'
  		? 'border-error/60 text-error/80'
  		: 'border-secondary/60 text-secondary/80'}"
  >
  	{event.type === 'party' ? 'Party' : 'Official'}
  </span>

  <!-- AFTER -->
  <span
  	class="absolute top-2.5 right-2.5 badge badge-soft uppercase
      {event.type === 'party' ? 'badge-error' : 'badge-secondary'}"
  >
  	{event.type === 'party' ? 'Party' : 'Official'}
  </span>
  ```

- [ ] **"需要 KYC" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center gap-1 rounded-[--radius-field] border border-warning/60 px-1.5 py-0.5 font-mono text-[0.575rem] tracking-widest text-warning uppercase"
  >
  	<ShieldCheck class="size-2.5" />需要 KYC
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-sm badge-warning">
  	<ShieldCheck class="size-2.5" />需要 KYC
  </span>
  ```

- [ ] **"已报名" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center gap-1 rounded-[--radius-field] border border-success/60 px-1.5 py-0.5 font-mono text-[0.575rem] tracking-widest text-success uppercase"
  >
  	<Ticket class="size-2.5" />已报名
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-sm badge-success">
  	<Ticket class="size-2.5" />已报名
  </span>
  ```

- [ ] **"进行中" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="rounded-[--radius-field] border border-primary/60 px-1.5 py-0.5 font-mono text-[0.575rem] tracking-widest text-primary uppercase"
  >
  	进行中
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-sm badge-primary">进行中</span>
  ```

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add src/lib/components/EventCard.svelte
  git commit -m "fix(ui): EventCard bg-base-300 and badge-soft status chips"
  ```

---

### Task 4: ProfileCard outer wrapper

**Files:**

- Modify: `src/lib/components/ProfileCard.svelte`

- [ ] **Replace outer container**

  The outer `<div>` is the very first element in the template (after the `<script>` block):

  ```svelte
  <!-- BEFORE -->
  <div class="overflow-hidden rounded-[--radius-box] border border-base-300/40">

  <!-- AFTER -->
  <div class="card overflow-hidden bg-base-300 card-border">
  ```

  The inner `<div class="p-6">` and everything inside it is **unchanged**.

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add src/lib/components/ProfileCard.svelte
  git commit -m "fix(ui): ProfileCard uses .card.bg-base-300.card-border"
  ```

---

### Task 5: Events list page — tabs and count badge

**Files:**

- Modify: `src/routes/(app)/events/+page.svelte`

- [ ] **Replace the tab switcher with DaisyUI .tabs.tabs-border**

  ```svelte
  <!-- BEFORE -->
  <div class="mb-6 flex border-b border-base-300/70">
  	<button
  		class="tab px-4 py-2 text-sm transition-colors
        {tab === 'all'
  			? 'border-b-2 border-primary text-base-content'
  			: 'text-base-content/40 hover:text-base-content/70'}"
  		onclick={() => (tab = 'all')}
  	>
  		全部活动
  	</button>
  	<button
  		class="tab flex items-center gap-1.5 px-4 py-2 text-sm transition-colors
        {tab === 'joined'
  			? 'border-b-2 border-primary text-base-content'
  			: 'text-base-content/40 hover:text-base-content/70'}"
  		onclick={() => (tab = 'joined')}
  	>
  		已加入
  		{#if joinedCount > 0}
  			<span
  				class="rounded-full border border-primary/28 bg-primary/12 px-1.5 font-mono text-[0.58rem] text-primary"
  			>
  				{joinedCount}
  			</span>
  		{/if}
  	</button>
  </div>

  <!-- AFTER -->
  <div class="tabs-border mb-6 tabs">
  	<button class="tab {tab === 'all' ? 'tab-active' : ''}" onclick={() => (tab = 'all')}>
  		全部活动
  	</button>
  	<button
  		class="tab flex items-center gap-1.5 {tab === 'joined' ? 'tab-active' : ''}"
  		onclick={() => (tab = 'joined')}
  	>
  		已加入
  		{#if joinedCount > 0}
  			<span class="badge badge-soft badge-sm badge-primary">{joinedCount}</span>
  		{/if}
  	</button>
  </div>
  ```

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add "src/routes/(app)/events/+page.svelte"
  git commit -m "fix(ui): events tabs → DaisyUI tabs-border, count badge → badge-soft"
  ```

---

### Task 6: Event detail page — cards and hero badges

**Files:**

- Modify: `src/routes/(app)/events/[eventId]/+page.svelte`

- [ ] **Hero "需要 KYC" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center gap-1 rounded-[--radius-field] border border-warning/60 px-2 py-0.5 font-mono text-[0.575rem] tracking-widest text-warning uppercase"
  >
  	<ShieldCheck class="size-2.5" />需要 KYC
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft uppercase badge-warning">
  	<ShieldCheck class="size-2.5" />需要 KYC
  </span>
  ```

- [ ] **Hero "已报名" badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="inline-flex items-center gap-1 rounded-[--radius-field] border border-success/60 px-2 py-0.5 font-mono text-[0.575rem] tracking-widest text-success uppercase"
  >
  	<Ticket class="size-2.5" />已报名
  </span>

  <!-- AFTER -->
  <span class="badge badge-soft uppercase badge-success">
  	<Ticket class="size-2.5" />已报名
  </span>
  ```

- [ ] **Hero type badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="rounded-[--radius-field] border px-2 py-0.5 font-mono text-[0.575rem] tracking-widest uppercase
      {ev.type === 'party'
  		? 'border-error/60 text-error/80'
  		: 'border-secondary/60 text-secondary/80'}"
  >
  	{ev.type === 'party' ? 'Party' : 'Official'}
  </span>

  <!-- AFTER -->
  <span
  	class="badge badge-soft uppercase {ev.type === 'party' ? 'badge-error' : 'badge-secondary'}"
  >
  	{ev.type === 'party' ? 'Party' : 'Official'}
  </span>
  ```

- [ ] **Content cards: description and attendance guide** (two separate `<div class="card bg-base-200">`)

  Both have the same class string — update each:

  ```svelte
  <!-- BEFORE -->
  <div class="card bg-base-200">

  <!-- AFTER -->
  <div class="card bg-base-300">
  ```

  There are two instances plus the empty-state card:
  - Description card (wraps `data.descriptionHtml`)
  - Attendance guide card (wraps `data.attendanceGuideHtml`)
  - Empty state card (`card flex-1 bg-base-200`) → `card flex-1 bg-base-300`

- [ ] **Sidebar card**

  ```svelte
  <!-- BEFORE -->
  <div class="card sticky top-5 bg-base-200">

  <!-- AFTER -->
  <div class="card sticky top-5 bg-base-300">
  ```

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add "src/routes/(app)/events/[eventId]/+page.svelte"
  git commit -m "fix(ui): event detail page bg-base-300 cards and badge-soft hero chips"
  ```

---

### Task 7: Agenda components

**Files:**

- Modify: `src/lib/components/AgendaMyList.svelte`
- Modify: `src/lib/components/AgendaSchedule.svelte`

#### AgendaMyList.svelte

- [ ] **Card background**

  ```svelte
  <!-- BEFORE -->
  <div class="card bg-base-200">

  <!-- AFTER -->
  <div class="card bg-base-300">
  ```

- [ ] **Agenda status badges** (the `badge` on each agenda item)

  ```svelte
  <!-- BEFORE -->
  <span class="badge badge-sm {badgeClass(agenda.status)}">{badgeLabel(agenda.status)}</span>

  <!-- AFTER -->
  <span class="badge badge-soft badge-sm {badgeClass(agenda.status)}"
  	>{badgeLabel(agenda.status)}</span
  >
  ```

#### AgendaSchedule.svelte

- [ ] **Card background**

  ```svelte
  <!-- BEFORE -->
  <div class="card bg-base-200">

  <!-- AFTER -->
  <div class="card bg-base-300">
  ```

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add src/lib/components/AgendaMyList.svelte \
          src/lib/components/AgendaSchedule.svelte
  git commit -m "fix(ui): agenda components bg-base-300, agenda status badge-soft"
  ```

---

### Task 8: Admin pages — badge-soft

**Files:**

- Modify: `src/routes/(app)/(admin)/admin/events/+page.svelte`
- Modify: `src/routes/(app)/(admin-lv40)/admin/users/+page.svelte`

#### admin/events/+page.svelte

- [ ] **Per-row type badge**

  ```svelte
  <!-- BEFORE -->
  <span
  	class="shrink-0 rounded-[--radius-field] border px-1.5 py-0.5
           font-mono text-[0.52rem] tracking-widest uppercase
           {ev.type === 'party'
  		? 'border-error/40 text-error/70'
  		: 'border-secondary/40 text-secondary/70'}">{ev.type}</span
  >

  <!-- AFTER -->
  <span
  	class="badge shrink-0 badge-soft badge-sm uppercase
           {ev.type === 'party' ? 'badge-error' : 'badge-secondary'}">{ev.type}</span
  >
  ```

#### admin/users/+page.svelte

- [ ] **Permission level badges — add badge-soft**

  Find the one location where permission badges are rendered (in the `<td>` for permission level, view mode):

  ```svelte
  <!-- BEFORE -->
  <span class="badge {permissionBadgeClass(user.permission_level ?? 0)} badge-sm">

  <!-- AFTER -->
  <span class="badge badge-soft {permissionBadgeClass(user.permission_level ?? 0)} badge-sm">
  ```

- [ ] **Run check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Commit**

  ```bash
  git add "src/routes/(app)/(admin)/admin/events/+page.svelte" \
          "src/routes/(app)/(admin-lv40)/admin/users/+page.svelte"
  git commit -m "fix(ui): admin event and user permission badges → badge-soft"
  ```

---

### Task 9: Final lint + verification

- [ ] **Run lint fix**

  ```bash
  pnpm lint:fix
  ```

- [ ] **Run full check**

  ```bash
  pnpm check
  ```

  Expected: 0 errors.

- [ ] **Visual smoke test** — start dev server and visit each route

  ```bash
  pnpm dev
  ```

  Check at each route:
  - `/app/` — workbench title is semibold (not italic), all 4 bento cards are visibly darker than the page bg, CTA links render as ghost buttons, status chips use DaisyUI badge fill
  - `/app/profile/:id` (your own profile) — ProfileCard outer container is darker than page, `allow_public` badge still renders
  - `/app/events` — tabs render with DaisyUI underline style; joined count renders as a small filled badge; EventCard bg is darker than before
  - `/app/events/:id` — hero badges render as badge-soft (colored fill), all 4 content/sidebar cards are visibly darker
  - Expand agenda section — AgendaMyList and AgendaSchedule cards are dark; agenda status badges show soft fill
  - `/app/admin/events` — row type badges render with soft fill
  - `/app/admin/users` — permission level badges render with soft fill
  - No dialogs broken: test join dialog, check-in QR dialog trigger

- [ ] **Commit any lint-fix changes** (if lint:fix produced diffs)

  ```bash
  git add -p   # stage only formatting changes
  git commit -m "chore: apply lint:fix after consistency polish"
  ```
