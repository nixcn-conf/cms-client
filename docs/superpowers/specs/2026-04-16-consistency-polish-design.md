# Design Spec: UI Consistency Polish

**Date:** 2026-04-16
**Scope:** Cross-page consistency pass — cards, buttons, badges, typography, and tab navigation

---

## Context

The app has accumulated four categories of visual inconsistency across its pages and components:

1. **Page title typography** — the workbench uses `font-display font-light italic` while every other page uses `font-sans font-semibold`. Readers perceive two different design systems.
2. **Card backgrounds** — workbench cards use `bg-base-100` (same as the page background, creating no lift), EventCard uses `bg-base-200`, and ProfileCard uses a manually-specified border/radius without the `.card` class. `bg-base-300` is the clearest surface-against-background signal.
3. **CTA link chips** — the WorkbenchWelcome and WorkbenchProfile cards use hand-rolled chip buttons (`border border-base-300 px-4 py-3 …`) instead of DaisyUI `.btn.btn-ghost`. WorkbenchCurrentEvent's "立即签到" trigger also uses custom classes.
4. **Badge/status chips** — EventCard, the workbench event components, the event detail hero, and `AgendaMyList` use custom `inline-flex` chips with manual border/color styling. ProfileCard and the admin users table already use DaisyUI `.badge`. Two systems for the same concept.
5. **Tab navigation** — the events list page uses a hand-rolled tab switcher with manual `border-b-2` active state instead of DaisyUI `.tabs.tabs-border`.
6. **Missed cards** — the event detail page and both agenda components (`AgendaMyList`, `AgendaSchedule`) use `bg-base-200` and were not in the initial card audit.

The fix unifies everything to the DaisyUI primitives already in use on the majority of pages.

---

## Decisions

| Category       | Decision                                                           |
| -------------- | ------------------------------------------------------------------ |
| Page titles    | `font-sans font-semibold tracking-tight` on all pages              |
| Card surfaces  | `bg-base-300` on all top-level cards                               |
| CTA buttons    | `.btn.btn-ghost` (secondary) / `.btn.btn-primary` (primary action) |
| Status badges  | `.badge.badge-soft.badge-{color}` everywhere                       |
| Tab navigation | `.tabs.tabs-border` with `tab-active` (DaisyUI native)             |

---

## Files and Changes

### `src/routes/(app)/+page.svelte`

- `h1` classes: `font-display font-light tracking-tight italic` → `font-sans font-semibold tracking-tight`
- Workbench subtitle span: `text-[0.58rem]` → `text-[0.6rem]` (matches all other pages)

### `src/lib/components/WorkbenchWelcome.svelte`

- Card: `bg-base-100` → `bg-base-300`
- Two CTA `<a>` chips → `<a class="btn btn-ghost">` (keep icon children, remove all manual border/padding/color classes)

### `src/lib/components/WorkbenchCurrentEvent.svelte`

- Card: `bg-base-100` → `bg-base-300`
- "进行中" chip → `<span class="badge badge-soft badge-primary">` (keep the `<span class="size-[5px] animate-pulse …">` dot as a child)
- "待开始" chip → `<span class="badge badge-soft badge-warning">`
- "已签到" chip → `<span class="badge badge-soft badge-success">`
- `Dialog.Trigger` "立即签到": replace custom `bg-primary/10` classes → `class="btn btn-primary w-full"` (keep icon child)

### `src/lib/components/WorkbenchProfile.svelte`

- Card: `bg-base-100` → `bg-base-300`
- Bottom CTA link "完善资料 →": replace custom chip classes → `class="btn btn-ghost w-full mt-auto"`

### `src/lib/components/WorkbenchUpcoming.svelte`

- Card: `bg-base-100` → `bg-base-300`
- Inner event slot cards: `bg-base-200/50` → `bg-base-100/50` (lighter than outer card to maintain hierarchy)
- "待开始" chip → `<span class="badge badge-soft badge-warning badge-sm">`

### `src/lib/components/EventCard.svelte`

- Card: `bg-base-200` → `bg-base-300`
- Image overlay type badge: replace manual border/text classes → `<span class="badge badge-soft uppercase absolute top-2.5 right-2.5 {ev.type === 'party' ? 'badge-error' : 'badge-secondary'}">` (DaisyUI badge does not add `uppercase` by default; keep it explicitly so "Party"/"Official" preserve their label casing)
- "需要 KYC" chip → `<span class="badge badge-soft badge-warning badge-sm"><ShieldCheck class="size-2.5" />需要 KYC</span>`
- "已报名" chip → `<span class="badge badge-soft badge-success badge-sm"><Ticket class="size-2.5" />已报名</span>`
- "进行中" chip → `<span class="badge badge-soft badge-primary badge-sm">进行中</span>`

### `src/lib/components/ProfileCard.svelte`

- Outer wrapper `div`: `overflow-hidden rounded-[--radius-box] border border-base-300/40` → `card overflow-hidden bg-base-300 card-border`
- Inner structure (`p-6` wrapper and two-column layout) is **unchanged**
- `allow_public` badge already uses `badge badge-soft` — no change needed

### `src/routes/(app)/(admin)/admin/events/+page.svelte`

- Per-row type badge: replace manual `rounded-[--radius-field] border px-1.5 py-0.5 …` classes → `badge badge-soft badge-sm {ev.type === 'party' ? 'badge-error' : 'badge-secondary'}`

### `src/routes/(app)/(admin-lv40)/admin/users/+page.svelte`

- Permission badges: `badge {permissionBadgeClass(…)} badge-sm` → `badge badge-soft {permissionBadgeClass(…)} badge-sm` (add `badge-soft` only)

### `src/routes/(app)/events/+page.svelte`

- Tab switcher: replace custom `flex border-b` + manual `border-b-2 border-primary` active state → `<div class="tabs tabs-border mb-6">` with `<button class="tab {tab === 'all' ? 'tab-active' : ''}">` pattern
- Joined count badge in the tab: custom `rounded-full border border-primary/28 bg-primary/12` span → `<span class="badge badge-soft badge-primary badge-sm">`

### `src/routes/(app)/events/[eventId]/+page.svelte`

- Hero badges (3 inline-flex chips): "需要 KYC", "已报名", type badge → `badge badge-soft badge-{warning|success|error|secondary}` with `uppercase` kept on text (same treatment as EventCard type badge)
- 4 content/sidebar cards: `card bg-base-200` → `card bg-base-300` (description, attendance guide, empty state, sidebar)

### `src/lib/components/AgendaMyList.svelte`

- Card: `card bg-base-200` → `card bg-base-300`
- Agenda status badges: `badge badge-sm {badgeClass(…)}` → `badge badge-soft badge-sm {badgeClass(…)}` (add `badge-soft`)

### `src/lib/components/AgendaSchedule.svelte`

- Card: `card bg-base-200` → `card bg-base-300`

---

## Out of Scope

- `WorkbenchWelcome` greeting typography ("你好，X") — content, not a heading
- Admin events table event name style (`font-display italic`) — row-level label, not a page title
- `ProfileCard` copy-link button (dashed border is intentional semantic styling for a copyable URL)
- Form inputs, table layout, spacing scales
- Any animation/transition changes

---

## Verification

1. `pnpm check` — no TypeScript or Svelte errors
2. `pnpm lint` — no lint/formatting errors
3. Visual smoke test at each route:
   - `/app/` — workbench: title is semibold, all cards are base-300, chips are DaisyUI ghost buttons, status badges are badge-soft
   - `/app/profile/:id` — ProfileCard uses `.card.bg-base-300`, badges unchanged
   - `/app/events` — tab switcher uses DaisyUI tabs, count badge is badge-soft, EventCard background is base-300
   - `/app/events/:id` — hero badges are badge-soft, all 4 content cards are base-300
   - `/app/admin/events` — row type badges render as badge-soft
   - `/app/admin/users` — permission badges have the badge-soft fill
   - Event detail agenda section — AgendaMyList and AgendaSchedule cards are base-300
4. No regressions: dialog trigger "立即签到" still opens the QR dialog; join/checkin/agenda flows unchanged
