# Agenda Author Display Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the presenter's linked name beneath each item in the published agenda schedule on the event detail page.

**Architecture:** The backend's `GET /agenda/schedule` now returns `ServiceAgendaAgendaListItem[]` (includes `user_profile`). We fix the stale `DataAgendaDoc` type references and add a conditional author link in the `AgendaSchedule` component.

**Tech Stack:** SvelteKit, Svelte 5 runes, TypeScript, DaisyUI 5, `$app/paths` resolve

---

## Files

- Modify: `src/routes/(app)/events/[eventId]/+page.server.ts` — fix import + type annotation
- Modify: `src/lib/components/AgendaSchedule.svelte` — fix import/type, add author link

---

### Task 1: Fix type references in `+page.server.ts`

`DataAgendaDoc` was removed from the SDK. The load function still references it in the import and the `agendaSchedule` variable type.

**Files:**

- Modify: `src/routes/(app)/events/[eventId]/+page.server.ts`

- [ ] **Step 1: Update the import**

On line 14, change:

```ts
import type { DataAgenda, DataAgendaDoc } from '$lib/api';
```

to:

```ts
import type { DataAgenda, ServiceAgendaAgendaListItem } from '$lib/api';
```

- [ ] **Step 2: Update the variable type annotation**

On line 73, change:

```ts
let agendaSchedule: Array<DataAgendaDoc & { descriptionHtml: string | null }> = [];
```

to:

```ts
let agendaSchedule: Array<ServiceAgendaAgendaListItem & { descriptionHtml: string | null }> = [];
```

- [ ] **Step 3: Verify types compile**

```bash
pnpm check
```

Expected: no errors mentioning `DataAgendaDoc`.

---

### Task 2: Update `AgendaSchedule.svelte` — fix type and add author link

**Files:**

- Modify: `src/lib/components/AgendaSchedule.svelte`

- [ ] **Step 1: Fix the import and type alias**

Replace the current `<script>` block top (lines 1–7):

```svelte
<script lang="ts">
	import dayjs from '$lib/dayjs';
	import type { DataAgendaDoc } from '$lib/api';

	type Item = DataAgendaDoc & { descriptionHtml: string | null };
```

with:

```svelte
<script lang="ts">
	import dayjs from '$lib/dayjs';
	import { resolve } from '$app/paths';
	import type { ServiceAgendaAgendaListItem } from '$lib/api';

	type Item = ServiceAgendaAgendaListItem & { descriptionHtml: string | null };
```

- [ ] **Step 2: Add the author link beneath the item name**

In the content column (currently around line 45), after:

```svelte
<div class="font-sans text-sm font-medium">{item.name}</div>
```

add:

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

`resolve` builds a base-path-aware URL (`/app/profile/…`). The block is conditional — items where the backend returns no `user_profile` render cleanly. `nickname ?? username` matches the fallback pattern used on the admin agenda page.

- [ ] **Step 3: Run full type check**

```bash
pnpm check
```

Expected: exits 0, no errors.

- [ ] **Step 4: Lint and auto-format**

```bash
pnpm lint:fix
```

Expected: exits 0 (or only prints files it reformatted — no unfixable lint errors).

- [ ] **Step 5: Commit**

```bash
git add src/lib/components/AgendaSchedule.svelte src/routes/\(app\)/events/\[eventId\]/+page.server.ts
git commit -m "$(cat <<'EOF'
feat: display agenda author on event detail page

Show the presenter's linked name beneath each item in the
published schedule. Fixes stale DataAgendaDoc refs now that
getAgendaSchedule returns ServiceAgendaAgendaListItem[].

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```
