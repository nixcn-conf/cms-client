# Agenda Author Display — Design Spec

**Date:** 2026-06-04
**Status:** Approved

## Context

The public event detail page shows a published agenda schedule (`AgendaSchedule.svelte`) but currently does not display who is presenting each item. The backend's `GET /agenda/schedule` endpoint was updated to return `ServiceAgendaAgendaListItem[]` — the same type as the admin endpoint — which includes `user_profile?: { user_id, username, nickname }`. The old `DataAgendaDoc` type was removed from the generated SDK entirely. This spec covers wiring up the now-available author data so attendees can see the presenter name on the schedule.

## Scope

Show a linked presenter name beneath each agenda item title in the published schedule only. No changes to `AgendaMyList` or any admin views.

## Design

### Type fix (required regardless of feature)

`DataAgendaDoc` no longer exists. Two files reference it and must be updated to use `ServiceAgendaAgendaListItem`:

- `src/routes/(app)/events/[eventId]/+page.server.ts` — import and `agendaSchedule` variable type annotation
- `src/lib/components/AgendaSchedule.svelte` — import and local `Item` type alias

### Author display

In `AgendaSchedule.svelte`, directly below the `name` div inside each item, add:

```svelte
{#if item.user_profile}
  <p class="mt-0.5 text-xs text-base-content/50">
    <a href={resolve(`/profile/${item.user_profile.user_id}` as '/')}
       class="link link-hover">
      {item.user_profile.nickname ?? item.user_profile.username}
    </a>
  </p>
{/if}
```

- `resolve` from `$app/paths` for correct base-path-aware links (same pattern used throughout the app)
- Conditional on `user_profile` — items without author data render cleanly with no gap
- `nickname ?? username` fallback matches the existing admin page pattern
- Styling: `text-xs text-base-content/50` — subdued, consistent with the timestamp style in the same component; no label prefix

## Non-goals

- No avatar display (not available in `user_profile`)
- No "提交者：" label — the position (under the title) makes the relationship implicit for a public schedule view
- No changes to the admin agenda page (already shows author correctly)
