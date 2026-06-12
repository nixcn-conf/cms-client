# Timezone Handling Design

**Date:** 2026-06-12
**Status:** Draft

## Problem

The app stores and receives event times as UTC ISO 8601 strings from the backend. The frontend
currently has three categories of timezone bugs:

1. **Write bug (root cause of incorrect event times):** `datetime-local` inputs produce
   `"YYYY-MM-DDTHH:mm"` strings with no timezone indicator. Server-side conversion via
   `new Date(str).toISOString()` treats the string as the Node.js process's local time (UTC in
   production), so a UTC+8 user entering `08:00` gets stored as `08:00Z` (= `16:00 UTC+8`) instead
   of `00:00Z`.

2. **Pre-fill bug:** Edit forms populate `datetime-local` inputs by slicing UTC ISO strings to 16
   chars (`"…T08:00Z"` → `"…T08:00"`), displaying the UTC wall-clock time in a field that expects
   local time.

3. **Display bug:** All formatted time output uses `dayjs.utc(t).format(…)`, which shows UTC
   wall-clock times instead of the user's local time.

## Approach

Fix all three layers with **browser-side timezone handling**. The browser's JavaScript engine
interprets `new Date("YYYY-MM-DDTHH:mm")` (no suffix) as local time, so moving the UTC conversion
to the browser is both correct and simple — no timezone libraries or server cookies required.

Display uses `dayjs(t).format(…)` (no `.utc()`), which dayjs formats in local time in the browser.
The Node.js SSR pass formats in UTC (Node runs in UTC), causing a brief hydration update on the
initial page load. This is acceptable for an authenticated app where SSR is for FCP, not SEO.

## Shared Utility

**`src/lib/utils/time.ts`** — the single place for browser-side time conversion:

```ts
/**
 * Convert a UTC ISO string (from the API) to the "YYYY-MM-DDTHH:mm" format
 * that <input type="datetime-local"> expects, expressed in the browser's local timezone.
 * Call only in browser context.
 */
export function toLocalDatetimeStr(utcISO: string): string {
	const d = new Date(utcISO);
	const pad = (n: number) => n.toString().padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
```

No other exports in this file at this time.

## Write Path Fix

The fix is applied in superforms' `onSubmit` callback, which fires in the browser before the
`FormData` is sent to the server. Each form that contains `datetime-local` inputs converts the
field values from local time to UTC ISO before posting.

```ts
// pattern used in every affected superForm() call
onSubmit: ({ formData }) => {
	for (const field of ['start_time', 'end_time']) {
		const val = formData.get(field);
		if (typeof val === 'string' && val) {
			formData.set(field, new Date(val).toISOString());
		}
	}
};
```

**Affected forms:**

- `EventForm.svelte` — event create and update
- Agenda approve form in `admin/events/[eventId]/agenda/+page.svelte`
- Agenda schedule form in `admin/events/[eventId]/agenda/+page.svelte`

After this fix the server receives UTC ISO strings. `toRFC3339` in `src/lib/server/events.ts`
becomes a pass-through (`new Date(utcISO).toISOString()` on a UTC ISO string is a no-op) and is
simplified to `return dt ?? undefined`. The agenda server actions' `new Date(fd.start_time).toISOString()`
calls are similarly correct once they receive UTC ISO input — leave them as-is.

**Schema change:** `src/lib/schemas/events.ts` changes `z.string().datetime({ local: true })` to
`z.string().datetime()` for both `start_time` and `end_time`. The `{ local: true }` variant accepts
strings without a timezone suffix; the server now receives strings ending in `Z`, which the standard
`.datetime()` validator requires.

The `validateAgendaTimeRange` function in `src/lib/schemas/agenda.ts` already uses `new Date()` for
comparison and handles UTC ISO strings correctly. Its docstring comment is updated to reflect that
it now receives UTC ISO strings rather than datetime-local strings.

## Pre-fill Path Fix

### Event edit form

`admin/events/[eventId]/+page.server.ts` currently calls `toDatetimeLocal(ev.start_time)` (a
`.slice(0, 16)`) to set the superforms default. Instead, the server passes the raw UTC ISO strings
as separate page data fields and leaves the superforms defaults empty:

```ts
// +page.server.ts load change
return {
	form, // start_time / end_time defaults are empty strings
	rawStartTime: ev.start_time, // raw UTC ISO for client-side conversion
	rawEndTime: ev.end_time
};
```

`EventForm.svelte` receives optional `rawStartTime` / `rawEndTime` props (only present in edit
mode) and uses `$effect` to convert them on mount:

```ts
$effect(() => {
	if (rawStartTime) $form.start_time = toLocalDatetimeStr(rawStartTime);
	if (rawEndTime) $form.end_time = toLocalDatetimeStr(rawEndTime);
});
```

### Agenda schedule dialog pre-fill

`admin/events/[eventId]/agenda/+page.svelte` pre-fills the schedule dialog from an existing item's
times when the admin opens it. The current `.slice(0, 16)` is replaced with `toLocalDatetimeStr`:

```ts
$scheduleForm.start_time = item.start_time ? toLocalDatetimeStr(item.start_time) : '';
$scheduleForm.end_time = item.end_time ? toLocalDatetimeStr(item.end_time) : '';
```

This runs inside a click handler (browser-only context), so `toLocalDatetimeStr` is safe to call
directly. The approve dialog resets fields to `''` (no pre-fill), so no change is needed there.

## Display Path Fix

All `dayjs.utc(t)` calls are replaced with `dayjs(t)` (dropping `.utc()`). In the browser, dayjs
formats in the local timezone; in Node.js (SSR), it formats in UTC. The SSR output is replaced
during hydration.

**Complete list of changed call sites:**

| File                                                                          | Format string           | Type             |
| ----------------------------------------------------------------------------- | ----------------------- | ---------------- |
| `src/lib/components/EventCard.svelte:18-19`                                   | `YYYY.MM.DD`            | date             |
| `src/lib/components/WorkbenchCurrentEvent.svelte:15`                          | `MM-DD HH:mm`           | date+time        |
| `src/lib/components/WorkbenchUpcoming.svelte:17`                              | `MM-DD HH:mm`           | date+time        |
| `src/lib/components/AgendaSchedule.svelte:13`                                 | `M月D日`                | date (group key) |
| `src/lib/components/AgendaSchedule.svelte:38,41`                              | `HH:mm`                 | time             |
| `src/lib/components/AgendaMyList.svelte:80-81`                                | `MM-DD HH:mm` / `HH:mm` | date+time        |
| `src/routes/(app)/events/[eventId]/+page.svelte:23-24`                        | `YYYY年MM月DD日`        | date             |
| `src/routes/(app)/(admin)/admin/events/+page.svelte:69-70`                    | `YYYY-MM-DD`            | date             |
| `src/routes/(app)/(admin)/admin/events/[eventId]/agenda/+page.svelte:249-250` | `MM-DD HH:mm` / `HH:mm` | date+time        |
| `src/routes/(app)/(admin)/admin/events/[eventId]/attendance/+page.svelte:66`  | `MM-DD HH:mm`           | date+time        |

Note: `AgendaSchedule.svelte` uses the formatted date string as a `{#each}` group key. Using
local date for grouping is correct behaviour — agenda items that span UTC midnight will be grouped
by the day they appear locally to the user.

## Paths That Do Not Change

All `new Date(utcISO)` comparisons for `isOngoing`, `inRange`, `canSubmit`, workbench sorting, and
the server-side `new Date() >= new Date(freshEv.start_time)` guard correctly handle UTC ISO strings
in both Node.js and the browser. No changes to these.

## File Change Summary

| File                                                                      | Change                                                                                                                       |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/utils/time.ts`                                                   | **New** — exports `toLocalDatetimeStr`                                                                                       |
| `src/lib/schemas/events.ts`                                               | `datetime({ local: true })` → `datetime()` for both time fields                                                              |
| `src/lib/schemas/agenda.ts`                                               | Comment-only update to `validateAgendaTimeRange` docstring                                                                   |
| `src/lib/server/events.ts`                                                | `toRFC3339` simplified to pass-through (`return dt ?? undefined`)                                                            |
| `src/lib/components/EventForm.svelte`                                     | Add `rawStartTime`/`rawEndTime` props; `$effect` pre-fill; `onSubmit` UTC conversion                                         |
| `src/lib/components/AgendaSchedule.svelte`                                | Drop `.utc()` from all dayjs calls                                                                                           |
| `src/lib/components/AgendaMyList.svelte`                                  | Drop `.utc()` from all dayjs calls                                                                                           |
| `src/lib/components/EventCard.svelte`                                     | Drop `.utc()` from date-display derived values                                                                               |
| `src/lib/components/WorkbenchCurrentEvent.svelte`                         | Drop `.utc()` from `fmt`                                                                                                     |
| `src/lib/components/WorkbenchUpcoming.svelte`                             | Drop `.utc()` from `fmt`                                                                                                     |
| `src/routes/(app)/events/[eventId]/+page.svelte`                          | Drop `.utc()` from date derived values                                                                                       |
| `src/routes/(app)/(admin)/admin/events/+page.svelte`                      | Drop `.utc()` from date display                                                                                              |
| `src/routes/(app)/(admin)/admin/events/[eventId]/+page.server.ts`         | Remove `toDatetimeLocal`; add `rawStartTime`/`rawEndTime` to returned data                                                   |
| `src/routes/(app)/(admin)/admin/events/[eventId]/agenda/+page.svelte`     | `onSubmit` UTC conversion for approve+schedule forms; `toLocalDatetimeStr` for schedule pre-fill; drop `.utc()` from display |
| `src/routes/(app)/(admin)/admin/events/[eventId]/attendance/+page.svelte` | Drop `.utc()` from `joined_at` display                                                                                       |

## Testing

- **Unit tests** (`pnpm test:unit`): The `eventSchema` test fixtures already use `Z`-suffixed
  UTC ISO strings (`'2026-05-01T09:00:00Z'`) and require no changes — `z.string().datetime()`
  accepts them without modification.
- **E2E tests** (`pnpm test:e2e`): No mock changes needed — mocks already return UTC ISO strings.
  Verify that the event detail page shows the correct local time after the fix.
- Manual verification: create an event in the admin form at a known local time, confirm the event
  list and workbench show the correct local time and that `isOngoing` fires at the right moment.
