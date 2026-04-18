# M8 — Workbench (Design Spec)

Status: **Draft** — 2026-04-16. Eighth feature milestone. Replaces the Foundation placeholder at `/` with a full four-card dashboard, and adds bio editing to the profile form (missed in M2).

## Goal

Two distinct deliverables in one milestone:

1. **Workbench dashboard.** Replace the `(app)/+page.svelte` placeholder with a bento-grid dashboard giving the user an at-a-glance view of their joined events and profile state.
2. **Bio editing.** Add the `bio` field to the profile edit form (`ProfileCard.svelte`) with a Markdown edit/preview toggle, completing the profile feature originally scoped to M2.

No new routes for either deliverable.

## Non-goals

- **Infinite-scroll / pagination on the event list.** A single `limit: 50` fetch is sufficient for community-scale event counts; pagination adds complexity for negligible benefit.
- **Real-time check-in status updates.** The "已签到" badge is set at page load; it does not poll.
- **Avatar upload.** Still out of scope (would require a file storage integration).
- **Light theme.** Deferred to M9 (Polish).

## Aesthetic direction

The workbench uses a **"Precision Instrument"** aesthetic: dark navy base (`#0b0e17`) with a dot-grid overlay, teal-green accent (`#5bb8a0`, riffing on NixOS's palette), Fraunces italic for the greeting headline, and IBM Plex Mono for all data readouts. Cards are lightly bordered panels, not heavy-shadowed boxes. A NixOS snowflake SVG watermarks the page bottom-right at 4% opacity.

A reference mockup was produced during brainstorming at `.superpowers/brainstorm/*/content/workbench-design-v1.html`.

## Architecture

### Files changed

**Bio (profile fix):**

```
src/lib/schemas/profile.ts
  └── add bio: z.string().trim().max(500).optional()

src/routes/(app)/profile/[userId]/+page.server.ts
  ├── load: decode bio (base64→utf-8), render bioHtml, include bio in form init
  └── update action: re-encode bio (utf-8→base64) before patchUserUpdate

src/lib/components/ProfileCard.svelte
  ├── view mode: replace skeleton with {#if bioHtml}{@html bioHtml}{:else}暂无简介{/if}
  └── edit mode: add <MarkdownEditor name="bio" bind:value={bio} /> and let bio = $state(...)
```

**Workbench:**

```
src/routes/(app)/+page.server.ts     ← new load; replaces the no-op pass-through
src/routes/(app)/+page.svelte        ← replace placeholder with bento layout
src/lib/components/WorkbenchWelcome.svelte       ← new
src/lib/components/WorkbenchCurrentEvent.svelte  ← new
src/lib/components/WorkbenchUpcoming.svelte      ← new
src/lib/components/WorkbenchProfile.svelte       ← new
static/nixos.svg                     ← new: NixOS snowflake asset
```

No new routes. No new route groups. No new server endpoints.

### Load (`+page.server.ts`)

Two data sources:

1. **User** — already available as `event.locals.user` (hydrated by `hooks.server.ts`). No extra SDK call.
2. **Events** — one `loadSdk` call (fatal; throws to `+error.svelte` on failure):

```ts
const result = await loadSdk(() =>
	getEventList({
		client: api,
		query: { offset: 0, limit: 50, sort_by: 'start_time', sort_order: 'asc' }
	})
);
const items = result.data?.items ?? [];
```

All derivations are pure server-side functions computed from `items` and `event.locals.user`. No client-side fetch anywhere.

### Event derivation

All logic runs in `load`, using a single `now = new Date()` snapshot:

```ts
const joinedEvents = items.filter((e) => e.is_joined);
const joinedCount = joinedEvents.length;

// Ongoing: started and not yet ended
const ongoingEvent =
	joinedEvents.find((e) => new Date(e.start_time) <= now && new Date(e.end_time) >= now) ?? null;

// Nearest upcoming: soonest future start among joined (list is already asc by start_time)
const nextUpcoming = !ongoingEvent
	? (joinedEvents.find((e) => new Date(e.start_time) > now) ?? null)
	: null;

const currentEvent = ongoingEvent ?? nextUpcoming;

// Upcoming: future joined events, skip currentEvent (to avoid showing it twice), cap at 3
const upcomingEvents = joinedEvents
	.filter((e) => new Date(e.start_time) > now && e.event_id !== currentEvent?.event_id)
	.slice(0, 3);
```

Profile completeness:

```ts
const profileFields = {
	nickname: !!user.nickname,
	subtitle: !!user.subtitle,
	avatar: !!user.avatar,
	bio: !!user.bio // raw base64 — truthy check only, no decode needed
};
const profileScore = Object.values(profileFields).filter(Boolean).length; // 0–4
```

Page return value:

```ts
return { user, joinedCount, currentEvent, upcomingEvents, profileFields, profileScore };
```

## Components

### WorkbenchWelcome

Props: `user: ServiceUserUserInfoData`, `joinedCount: number`

Renders the greeting card (top-left 2/3 column):

- Fraunces italic greeting: `你好，<em>{user.nickname ?? user.username}</em>`
- Subline: `{user.email}` in `font-mono text-xs`
- Two stat cells: **joined-event count** (IBM Plex Mono, teal) and **Lv{permission_level}** (dimmer)
- Two chip links: 浏览活动 → `/events`, 个人资料 → `/profile/{user.user_id}`

### WorkbenchCurrentEvent

Props: `event: ServiceEventEventListItems | null`, `permissionLevel: number`

Renders the current/upcoming event card (bottom-left 2/3 column, below Welcome):

**Empty state** (`event === null`): centred "暂无进行中或即将到来的活动" with a dimmed icon.

**Filled state:**

- Left accent stripe (3 px teal bar at card edge)
- Event name (`font-display`), venue from `event.subtitle` (dimmed)
- Start / End times in `font-mono`, labelled with `开始` / `结束` eyebrows
- Status badge:
  - `new Date(event.start_time) <= now` → pulsing dot + "进行中" (green)
  - otherwise → "待开始" (amber)
- "已签到" badge when `event.is_checked_in === true`
- "立即签到" button (links to `/checkin`) shown only when `permissionLevel >= 20`

`now` is not available at render time — pass an `isOngoing: boolean` derived prop from the load rather than re-deriving in the component.

### WorkbenchUpcoming

Props: `events: ServiceEventEventListItems[]` (0–3 items)

Renders the full-width upcoming schedule card (bottom row, all 3 columns):

- 3-column grid, always 3 slots rendered
- Filled slots: event name, time range in `font-mono`, status badge ("待开始" / "进行中"), `→` arrow; entire slot is an `<a href="/events/{event.event_id}">`
- Empty slots (when `events.length < 3`): dashed border, "暂无更多活动" centred, muted

### WorkbenchProfile

Props: `fields: { nickname: boolean, subtitle: boolean, avatar: boolean, bio: boolean }`, `score: number`, `userId: string`

Renders the profile completeness sidebar (right column, spans rows 1–2):

- SVG progress ring: `r = 38`, circumference ≈ 238.8 px; `stroke-dashoffset = 238.8 × (1 - score/4)`; rotated −90° so fill starts from top
- 4-item checklist: each row is a filled circle (teal) with checkmark when done, or a dashed circle when missing
- Labels: 昵称, 头像, 个性签名, 个人简介
- "完善资料 →" CTA link to `/profile/{userId}`

### Page layout (`+page.svelte`)

```svelte
<div class="relative mx-auto max-w-5xl px-4 py-6">
	<!-- NixOS watermark -->
	<img
		src="{base}/nixos.svg"
		alt=""
		aria-hidden="true"
		class="pointer-events-none fixed right-0 bottom-0 size-72 opacity-[0.04]"
	/>

	<!-- Page header -->
	<header>…工作台 / WORKBENCH · OVERVIEW…</header>

	<!-- Bento grid: 3 columns on lg+, single column on mobile -->
	<div class="grid grid-cols-1 gap-2.5 lg:grid-cols-[1fr_1fr_300px]">
		<WorkbenchWelcome class="lg:col-span-2" … />
		<WorkbenchProfile class="lg:row-span-2" … />
		<WorkbenchCurrentEvent class="lg:col-span-2" … />
		<WorkbenchUpcoming class="lg:col-span-3" … />
	</div>
</div>
```

On mobile all four cards stack in order: Welcome → Profile → Current Event → Upcoming.

## Bio editing

### Schema change

```ts
// src/lib/schemas/profile.ts
bio: z.string().trim().max(500).optional();
```

`ProfileInput` gains the `bio` field.

### Load change

```ts
// Alongside the existing form init object:
bio: user.bio ? Buffer.from(user.bio, 'base64').toString('utf-8') : '';

// New: pass rendered bio to view mode
const bioHtml = user.bio
	? String(await marked.parse(Buffer.from(user.bio, 'base64').toString('utf-8')))
	: null;
return { user, isSelf, form, bioHtml };
```

### Update action change

```ts
// Added to patchUserUpdate body:
bio: data.bio ? Buffer.from(data.bio).toString('base64') : undefined;
```

### ProfileCard changes

**View mode** — right column (replace skeleton):

```svelte
{#if bioHtml}
	<div class="prose prose-sm max-w-none p-5 dark:prose-invert">
		{@html bioHtml}
	</div>
{:else}
	<p class="p-5 text-sm text-base-content/30 italic">暂无简介</p>
{/if}
```

**Edit mode** — after the avatar/allowPublic fields, before the action buttons:

```svelte
<div class="flex flex-col gap-1.5">
	<label class="font-display text-sm text-base-content/60">个人简介</label>
	<MarkdownEditor name="bio" bind:value={bio} placeholder="支持 Markdown 格式，最多 500 字" />
	{#if $errorsStore.bio}
		<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.bio}</p>
	{/if}
</div>
```

Add `let bio = $state($formStore.bio ?? '')` to the component script alongside the other `$state` locals.

`bioHtml` is a new prop: `bioHtml: string | null`.

## Error handling and edge cases

- **Event list fails** — `loadSdk` throws; SvelteKit renders `+error.svelte`. No partial dashboard.
- **No joined events** — `joinedCount = 0`, `currentEvent = null`, `upcomingEvents = []`; all four cards render with their respective empty states.
- **`currentEvent` is upcoming (not yet started)** — `isOngoing = false` → amber "待开始" badge, no "立即签到" shortcut (checkin only makes sense for started events, regardless of staff level). Update `WorkbenchCurrentEvent` to gate the button on `isOngoing && permissionLevel >= 20`.
- **Profile bio decode fails** — wrap in `try/catch`; fall back to `bioHtml = null` (show "暂无简介"). Don't propagate the error.

## NixOS snowflake SVG

Add `static/nixos.svg` — a geometric 6-arm snowflake matching the NixOS logo shape. The watermark is rendered as `<img src="{base}/nixos.svg">` with `aria-hidden="true"` and `pointer-events-none fixed bottom-0 right-0 size-72 opacity-[0.04]`.

## Testing

E2E tests in `tests/e2e/workbench.spec.ts` (new file), using the `loggedInUser` fixture and `mock.override` per test.

| Test                           | `GET /event/list` override                           | Expected                                                          |
| ------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------- |
| No events                      | `{ items: [] }`                                      | Welcome: 0 joined; Current: empty state; Upcoming: 3 dashed slots |
| Joined ongoing                 | 1 joined, `start_time` in past, `end_time` in future | Current shows "进行中" badge                                      |
| Joined upcoming                | 1 joined, `start_time` in future                     | Current shows "待开始" badge; not in Upcoming row                 |
| Full upcoming                  | 4 joined future events                               | Current gets nearest; Upcoming shows next 3                       |
| Already checked in             | `is_checked_in: true`                                | "已签到" badge visible                                            |
| Staff user                     | `permission_level: 20`, ongoing event                | "立即签到" button visible                                         |
| Non-staff user                 | `permission_level: 10`, ongoing event                | No "立即签到" button                                              |
| Staff + upcoming (not started) | `permission_level: 20`, future event                 | No "立即签到" button                                              |
| Profile complete               | All 4 fields set on `GET /user/info`                 | Ring 100%, all items checked                                      |
| Profile incomplete (no bio)    | bio omitted                                          | Ring 75%, bio row dashed                                          |

Bio E2E: one test added to the existing profile spec — sets `GET /user/info` with a base64-encoded bio, asserts the decoded text appears in the preview pane on tab switch, submits, asserts `PATCH /user/update` body contains the re-encoded base64 string.
