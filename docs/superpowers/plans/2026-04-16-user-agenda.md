# M7 — User Agenda Submission Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add user-facing agenda submission and published schedule display to `/events/[eventId]`, with no new routes.

**Architecture:** All changes live in the existing event detail page. The `load` function gains two non-fatal SDK calls (`getAgendaMyList`, `getAgendaSchedule`). Two new form actions handle submit and edit. Three new components (`AgendaDialog`, `AgendaMyList`, `AgendaSchedule`) are wired into `+page.svelte`.

**Tech Stack:** SvelteKit 5 (runes), sveltekit-superforms + Zod, Bits UI Dialog, DaisyUI 5, dayjs, marked, option-t, hey-api SDK, Playwright E2E tests against Hono mock server.

---

## File map

| File                                                | Change                                                |
| --------------------------------------------------- | ----------------------------------------------------- |
| `src/lib/schemas/agenda.ts`                         | Make `description` required; add `max(255)` to `name` |
| `src/lib/schemas/agenda.test.ts`                    | Update unit tests to match new schema                 |
| `src/lib/components/AgendaDialog.svelte`            | New — submit/edit dialog                              |
| `src/lib/components/AgendaMyList.svelte`            | New — sidebar card with compact item rows             |
| `src/lib/components/AgendaSchedule.svelte`          | New — main content timeline card                      |
| `src/routes/(app)/events/[eventId]/+page.server.ts` | Add load calls + two actions                          |
| `src/routes/(app)/events/[eventId]/+page.svelte`    | Wire all three components; derive `canSubmit`         |
| `tests/e2e/events-agenda.spec.ts`                   | New — 12 E2E test cases                               |

---

## Task 1: Fix agendaItemSchema and its unit tests

**Files:**

- Modify: `src/lib/schemas/agenda.ts`
- Modify: `src/lib/schemas/agenda.test.ts`

- [ ] **Step 1: Update the schema**

Replace the contents of `src/lib/schemas/agenda.ts`:

```ts
import { z } from 'zod';

// Submit/Update form: name + description
// description is required — backend stores it as base64 markdown for both
// postAgendaSubmit and patchAgendaUpdate.
export const agendaItemSchema = z.object({
	name: z.string().min(1, '请填写名称').max(255, '名称最多 255 字'),
	description: z.string().min(1, '请填写描述')
});

// Schedule form: set start/end time on an approved agenda item
export const agendaScheduleSchema = z.object({
	start_time: z.string().min(1, '请填写开始时间'),
	end_time: z.string().min(1, '请填写结束时间')
});

export type AgendaItemFormData = z.infer<typeof agendaItemSchema>;
export type AgendaScheduleFormData = z.infer<typeof agendaScheduleSchema>;
```

- [ ] **Step 2: Update the unit tests**

Replace the contents of `src/lib/schemas/agenda.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { agendaItemSchema, agendaScheduleSchema } from './agenda';

describe('agendaItemSchema', () => {
	it('accepts name and description', () => {
		expect(agendaItemSchema.safeParse({ name: '开幕式', description: '活动开场' }).success).toBe(
			true
		);
	});

	it('rejects empty name', () => {
		expect(agendaItemSchema.safeParse({ name: '', description: '描述' }).success).toBe(false);
	});

	it('rejects name over 255 chars', () => {
		expect(agendaItemSchema.safeParse({ name: 'a'.repeat(256), description: '描述' }).success).toBe(
			false
		);
	});

	it('rejects missing description', () => {
		expect(agendaItemSchema.safeParse({ name: '开幕式' }).success).toBe(false);
	});

	it('rejects empty description', () => {
		expect(agendaItemSchema.safeParse({ name: '开幕式', description: '' }).success).toBe(false);
	});
});

describe('agendaScheduleSchema', () => {
	it('accepts start and end time', () => {
		expect(
			agendaScheduleSchema.safeParse({
				start_time: '2026-05-01T10:00:00Z',
				end_time: '2026-05-01T11:30:00Z'
			}).success
		).toBe(true);
	});

	it('rejects empty start_time', () => {
		expect(
			agendaScheduleSchema.safeParse({ start_time: '', end_time: '2026-05-01T11:30:00Z' }).success
		).toBe(false);
	});
});
```

- [ ] **Step 3: Run unit tests and verify they pass**

```bash
pnpm test:unit src/lib/schemas/agenda.test.ts
```

Expected: all 7 tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/lib/schemas/agenda.ts src/lib/schemas/agenda.test.ts
git commit -m "feat(agenda): make description required in agendaItemSchema, add name max(255)"
```

---

## Task 2: Extend the event detail load with myAgendas and agendaSchedule

**Files:**

- Modify: `src/routes/(app)/events/[eventId]/+page.server.ts`

The existing file imports `getEventGuide`, `getEventInfo`, `postEventJoin`, `postKycSession` from `$lib/api`. We add `getAgendaMyList` and `getAgendaSchedule`.

- [ ] **Step 1: Add the two new SDK imports**

In `src/routes/(app)/events/[eventId]/+page.server.ts`, change the `$lib/api` import line from:

```ts
import { getEventGuide, getEventInfo, postEventJoin, postKycSession } from '$lib/api';
```

to:

```ts
import {
	getAgendaMyList,
	getAgendaSchedule,
	getEventGuide,
	getEventInfo,
	postEventJoin,
	postKycSession
} from '$lib/api';
```

- [ ] **Step 2: Add the missing option-t import**

The existing file already imports `isErr`, `isOk`, `unwrapErr`, `unwrapOk` from `option-t/plain_result`. Verify that `isOk` and `unwrapOk` are present — they are needed for the new non-fatal calls (same pattern as `getEventGuide`). No change needed if already present.

- [ ] **Step 3: Add type imports for DataAgenda and DataAgendaDoc**

Add to the top-level imports:

```ts
import type { DataAgenda, DataAgendaDoc } from '$lib/api';
```

- [ ] **Step 4: Append the two new load calls**

In the `load` function, after the existing `attendanceGuideHtml` block and before `return`, add:

```ts
// Third call: user's own agenda submissions — only when joined.
// Non-fatal: on failure myAgendas stays [] and the sidebar card shows empty state.
let myAgendas: DataAgenda[] = [];
if (ev.is_joined) {
	const agendaResult = await callSdk(() =>
		getAgendaMyList({ client: api, query: { event_id: event.params.eventId } })
	);
	if (isOk(agendaResult)) {
		myAgendas = (unwrapOk(agendaResult).data ?? []).map((a) => ({
			...a,
			// Decode base64 description server-side so the edit dialog pre-fills
			// with readable text. Buffer is Node built-in; atob is browser-only.
			description: a.description
				? Buffer.from(a.description, 'base64').toString('utf-8')
				: undefined
		}));
	}
}

// Fourth call: published schedule — only fetch when is_agenda_published is true.
// GET /agenda/schedule returns 403 when not published; guard to avoid the error.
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
}

return { ev, descriptionHtml, attendanceGuideHtml, myAgendas, agendaSchedule };
```

- [ ] **Step 5: Replace the existing `return` statement**

Remove the old `return { ev, descriptionHtml, attendanceGuideHtml };` — it is now replaced by the `return` at the end of step 4.

- [ ] **Step 6: Run type-check**

```bash
pnpm check
```

Expected: no errors. If `DataAgenda` or `DataAgendaDoc` are not found, verify they are exported from `src/lib/api/types.gen.ts` (they are — `export type DataAgenda` and `export type DataAgendaDoc` exist in that file).

- [ ] **Step 7: Commit**

```bash
git add src/routes/(app)/events/[eventId]/+page.server.ts
git commit -m "feat(agenda): extend event detail load with myAgendas and agendaSchedule"
```

---

## Task 3: Add ?/submitAgenda and ?/editAgenda actions

**Files:**

- Modify: `src/routes/(app)/events/[eventId]/+page.server.ts`

- [ ] **Step 1: Add superforms imports**

Add to the imports at the top of `+page.server.ts`:

```ts
import { superValidate, setError } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { postAgendaSubmit, patchAgendaUpdate } from '$lib/api';
import { agendaItemSchema } from '$lib/schemas/agenda';
import type { AgendaItemFormData } from '$lib/schemas/agenda';
```

Note: `postAgendaSubmit` and `patchAgendaUpdate` go into the existing `$lib/api` import — merge them there rather than adding a second import line.

- [ ] **Step 2: Add the schema cast alias**

Immediately after the imports, before the `export const load`, add:

```ts
// sveltekit-superforms ZodObjectType constraint doesn't accept typed ZodObject directly
// in strict mode — cast required, same pattern as other pages in this project.
const itemSchema = agendaItemSchema as unknown as ZodObjectType;
```

- [ ] **Step 3: Add ?/submitAgenda action**

In the `actions` object alongside `join` and `kycSession`, add:

```ts
	submitAgenda: async (event) => {
		const raw = await event.request.formData();
		const form = await superValidate(raw, zod(itemSchema));
		if (!form.valid) return fail(400, { form });
		const fd = form.data as unknown as AgendaItemFormData;
		const eventId = event.params.eventId;

		const api = createApiClient(event);

		// Re-check blocking rules server-side (race-condition defence).
		const freshEvent = await callSdk(() =>
			getEventInfo({ client: api, query: { event_id: eventId } })
		);
		if (isErr(freshEvent)) return setError(form, '', unwrapErr(freshEvent).message);
		const freshEv = unwrapOk(freshEvent).data!;

		if (freshEv.is_agenda_published) {
			return setError(form, '', '议程已发布，无法再提交');
		}
		if (new Date() >= new Date(freshEv.start_time)) {
			return setError(form, '', '活动已开始，无法再提交议程');
		}

		// Count pending submissions.
		const myList = await callSdk(() =>
			getAgendaMyList({ client: api, query: { event_id: eventId } })
		);
		if (isErr(myList)) return setError(form, '', unwrapErr(myList).message);
		const pendingCount = (unwrapOk(myList).data ?? []).filter(
			(a) => a.status === 'pending'
		).length;
		if (pendingCount >= 5) {
			return setError(form, '', '您已提交 5 个待审核议程，请等待审核后再提交');
		}

		const result = await callSdk(() =>
			postAgendaSubmit({
				client: api,
				body: {
					event_id: eventId,
					name: fd.name,
					description: Buffer.from(fd.description).toString('base64')
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},
```

- [ ] **Step 4: Add ?/editAgenda action**

In the same `actions` object, add:

```ts
	editAgenda: async (event) => {
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(itemSchema));
		if (!form.valid) return fail(400, { form });
		const fd = form.data as unknown as AgendaItemFormData;

		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaUpdate({
				client: api,
				body: {
					agenda_id,
					name: fd.name,
					description: Buffer.from(fd.description).toString('base64')
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},
```

- [ ] **Step 5: Run type-check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/routes/(app)/events/[eventId]/+page.server.ts
git commit -m "feat(agenda): add ?/submitAgenda and ?/editAgenda actions to event detail page"
```

---

## Task 4: AgendaSchedule.svelte — published timeline card

**Files:**

- Create: `src/lib/components/AgendaSchedule.svelte`

- [ ] **Step 1: Create the component**

```svelte
<script lang="ts">
	import dayjs from 'dayjs';
	import type { DataAgendaDoc } from '$lib/api';

	let {
		items
	}: {
		items: Array<DataAgendaDoc & { descriptionHtml: string | null }>;
	} = $props();
</script>

<div class="card bg-base-200">
	<div class="card-body">
		<h2 class="card-title font-sans text-base">活动议程</h2>
		<div class="divide-y divide-base-300">
			{#each items as item}
				<div class="flex gap-4 py-3">
					<!-- Time column -->
					<div class="w-16 shrink-0 text-right">
						<p class="font-mono text-xs text-primary">
							{dayjs(item.start_time).format('HH:mm')}
						</p>
						<p class="font-mono text-xs text-base-content/40">
							– {dayjs(item.end_time).format('HH:mm')}
						</p>
					</div>
					<!-- Content column -->
					<div class="min-w-0 flex-1">
						<p class="font-sans text-sm font-medium">{item.name}</p>
						{#if item.descriptionHtml}
							<div class="prose prose-sm mt-1 max-w-none dark:prose-invert">
								<!-- eslint-disable svelte/no-at-html-tags -->
								{@html item.descriptionHtml}
								<!-- eslint-enable svelte/no-at-html-tags -->
							</div>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>
```

- [ ] **Step 2: Run type-check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/AgendaSchedule.svelte
git commit -m "feat(agenda): add AgendaSchedule timeline component"
```

---

## Task 5: AgendaDialog.svelte — submit/edit dialog

**Files:**

- Create: `src/lib/components/AgendaDialog.svelte`

The dialog is reused for both submit (mode = `'submit'`) and edit (mode = `'edit'`). It receives superforms data from the parent page via a `form` prop rather than calling `superValidate` internally — this is the established pattern in this project (see admin agenda page).

- [ ] **Step 1: Create the component**

```svelte
<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { superForm } from 'sveltekit-superforms';
	import { invalidateAll } from '$app/navigation';
	import { base } from '$app/paths';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { DataAgenda } from '$lib/api';
	import type { AgendaItemFormData } from '$lib/schemas/agenda';
	import type { Snippet } from 'svelte';

	let {
		mode,
		eventId,
		formData,
		item,
		children
	}: {
		mode: 'submit' | 'edit';
		eventId: string;
		formData: SuperValidated<AgendaItemFormData>;
		item?: DataAgenda;
		children: Snippet;
	} = $props();

	let open = $state(false);

	const { form, errors, enhance, submitting, reset } = superForm(formData, {
		dataType: 'form',
		onResult: ({ result }) => {
			if (result.type === 'success') {
				open = false;
				reset();
				invalidateAll();
			}
		}
	});

	// Pre-fill fields when opening in edit mode.
	$effect(() => {
		if (open && mode === 'edit' && item) {
			$form.name = item.name ?? '';
			$form.description = item.description ?? '';
		}
		if (!open) {
			reset();
		}
	});

	const title = $derived(mode === 'submit' ? '提交议程' : '编辑议程');
	const actionUrl = $derived(
		mode === 'submit'
			? `${base}/events/${eventId}?/submitAgenda`
			: `${base}/events/${eventId}?/editAgenda`
	);
</script>

<Dialog.Root bind:open>
	{@render children()}

	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
		<Dialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[--radius-box] bg-base-100 p-6 shadow-2xl"
		>
			<Dialog.Title class="mb-4 font-sans text-base font-semibold">{title}</Dialog.Title>

			<form method="POST" action={actionUrl} use:enhance class="flex flex-col gap-4">
				{#if $errors._errors?.[0]}
					<div role="alert" class="alert alert-soft text-sm alert-error">
						{$errors._errors[0]}
					</div>
				{/if}

				{#if mode === 'edit' && item}
					<input type="hidden" name="agenda_id" value={item.agenda_id} />
				{/if}

				<!-- 名称 -->
				<div class="flex flex-col gap-1">
					<label for="agenda-name" class="text-sm font-medium">名称</label>
					<label class="input w-full {$errors.name ? 'input-error' : ''}">
						<input
							id="agenda-name"
							name="name"
							type="text"
							placeholder="议程标题"
							maxlength="255"
							bind:value={$form.name}
						/>
					</label>
					{#if $errors.name}
						<p class="text-xs text-error">{$errors.name}</p>
					{/if}
				</div>

				<!-- 描述 -->
				<div class="flex flex-col gap-1">
					<label for="agenda-description" class="text-sm font-medium">描述</label>
					<textarea
						id="agenda-description"
						name="description"
						class="textarea w-full {$errors.description ? 'textarea-error' : ''}"
						placeholder="简短描述（支持 Markdown）"
						rows="4"
						bind:value={$form.description}
					></textarea>
					{#if $errors.description}
						<p class="text-xs text-error">{$errors.description}</p>
					{/if}
				</div>

				<div class="mt-2 flex justify-end gap-2">
					<Dialog.Close type="button" class="btn btn-ghost">取消</Dialog.Close>
					<button type="submit" class="btn btn-primary" disabled={$submitting}>
						{#if $submitting}
							<span class="loading loading-sm loading-spinner"></span>
						{/if}
						{mode === 'submit' ? '提交' : '保存'}
					</button>
				</div>
			</form>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
```

- [ ] **Step 2: Run type-check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/AgendaDialog.svelte
git commit -m "feat(agenda): add AgendaDialog submit/edit component"
```

---

## Task 6: AgendaMyList.svelte — sidebar card

**Files:**

- Create: `src/lib/components/AgendaMyList.svelte`

- [ ] **Step 1: Create the component**

```svelte
<script lang="ts">
	import dayjs from 'dayjs';
	import type { DataAgenda } from '$lib/api';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { agendaItemSchema } from '$lib/schemas/agenda';
	import type { AgendaItemFormData } from '$lib/schemas/agenda';
	import AgendaDialog from './AgendaDialog.svelte';

	let {
		myAgendas,
		eventId,
		canSubmit,
		formData
	}: {
		myAgendas: DataAgenda[];
		eventId: string;
		canSubmit: boolean;
		formData: SuperValidated<AgendaItemFormData>;
	} = $props();

	function badgeClass(status: string | undefined) {
		switch (status) {
			case 'approved':
				return 'badge-success';
			case 'rejected':
				return 'badge-error';
			default:
				return 'badge-neutral';
		}
	}

	function badgeLabel(status: string | undefined) {
		switch (status) {
			case 'approved':
				return '已通过';
			case 'rejected':
				return '已拒绝';
			default:
				return '待审核';
		}
	}
</script>

<div class="card bg-base-200">
	<div class="card-body gap-3">
		<!-- Header row -->
		<div class="flex items-center justify-between">
			<p class="font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-35">我的议程</p>
			{#if canSubmit}
				<AgendaDialog mode="submit" {eventId} {formData}>
					<button type="button" class="btn btn-ghost btn-xs">+ 提交</button>
				</AgendaDialog>
			{/if}
		</div>

		{#if myAgendas.length === 0}
			<p class="text-center text-sm text-base-content/40">暂无议程提交</p>
		{:else}
			<div class="divide-y divide-base-300">
				{#each myAgendas as agenda}
					<!-- Wrap row + time in one block so divide-y only draws between items -->
					<div class="py-2">
						<div class="flex items-center gap-2">
							<!-- Name -->
							<p class="min-w-0 flex-1 truncate text-sm">{agenda.name}</p>
							<!-- Badge -->
							<span class="badge badge-sm {badgeClass(agenda.status)}">
								{badgeLabel(agenda.status)}
							</span>
							<!-- Edit button (pending only, while submission is open) -->
							{#if agenda.status === 'pending' && canSubmit}
								<AgendaDialog mode="edit" {eventId} {formData} item={agenda}>
									<button type="button" class="btn btn-ghost btn-xs">编辑</button>
								</AgendaDialog>
							{/if}
						</div>
						<!-- Time range — only for approved + scheduled -->
						{#if agenda.status === 'approved' && agenda.start_time}
							<p class="mt-0.5 font-mono text-xs text-base-content/40">
								{dayjs(agenda.start_time).format('MM-DD HH:mm')} – {dayjs(agenda.end_time).format(
									'HH:mm'
								)}
							</p>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>
```

- [ ] **Step 2: Run type-check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/AgendaMyList.svelte
git commit -m "feat(agenda): add AgendaMyList sidebar component"
```

---

## Task 7: Wire components into +page.svelte and +page.server.ts load forms

**Files:**

- Modify: `src/routes/(app)/events/[eventId]/+page.server.ts`
- Modify: `src/routes/(app)/events/[eventId]/+page.svelte`

`AgendaDialog` uses superforms, which requires a `SuperValidated` form object to be initialised server-side and passed down via `load`. Add that to the load function, then wire up the page.

- [ ] **Step 1: Add form initialisation to load**

`superValidate`, `zod`, `ZodObjectType`, `agendaItemSchema`, `AgendaItemFormData`, and the `itemSchema` alias were all added in Task 3. No new imports needed.

In the `load` function, before the `return`, add:

In the `load` function, before the `return`, add:

```ts
const agendaForm = await superValidate(zod(itemSchema));
```

And extend the return:

```ts
return { ev, descriptionHtml, attendanceGuideHtml, myAgendas, agendaSchedule, agendaForm };
```

- [ ] **Step 2: Update +page.svelte imports and script**

In `src/routes/(app)/events/[eventId]/+page.svelte`, add the new imports at the top of `<script>`:

```ts
import { browser } from '$app/environment'; // already present
import AgendaDialog from '$lib/components/AgendaDialog.svelte';
import AgendaMyList from '$lib/components/AgendaMyList.svelte';
import AgendaSchedule from '$lib/components/AgendaSchedule.svelte';
```

Note: `browser` is already imported. Add only the three agenda imports.

After the existing `$derived` declarations, add:

```ts
// canSubmit: submission window is open when user is joined, agenda not yet published,
// and the event hasn't started. Guard with browser (same pattern as inRange).
const canSubmit = $derived(
	browser
		? ev.is_joined === true &&
				ev.is_agenda_published !== true &&
				new Date() < new Date(ev.start_time)
		: false
);
```

- [ ] **Step 3: Add AgendaSchedule to the main content column**

In `+page.svelte`, inside the main content column `<div class="flex h-full flex-col gap-6">`, add the schedule card between the attendance guide block and the empty-state fallback:

```svelte
{#if data.agendaSchedule.length > 0}
	<AgendaSchedule items={data.agendaSchedule} />
{/if}
```

The empty-state fallback condition must also account for the schedule:

```svelte
		{#if !data.descriptionHtml && !data.attendanceGuideHtml && data.agendaSchedule.length === 0}
```

- [ ] **Step 4: Add AgendaMyList to the sidebar**

In `+page.svelte`, inside `<aside>`, after the closing `</div>` of the existing sticky card, add:

```svelte
{#if ev.is_joined}
	<AgendaMyList
		eventId={ev.event_id}
		myAgendas={data.myAgendas}
		{canSubmit}
		formData={data.agendaForm}
	/>
{/if}
```

- [ ] **Step 5: Run type-check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 6: Run dev server and manually verify the page loads**

```bash
pnpm dev
```

Navigate to `/app/events/<any-event-id>` (requires VPN to backend, or use a mocked event). Verify the page renders without console errors. Kill the dev server when done.

- [ ] **Step 7: Commit**

```bash
git add src/routes/(app)/events/[eventId]/+page.server.ts src/routes/(app)/events/[eventId]/+page.svelte
git commit -m "feat(agenda): wire AgendaSchedule, AgendaMyList, AgendaDialog into event detail page"
```

---

## Task 8: E2E tests

**Files:**

- Create: `tests/e2e/events-agenda.spec.ts`

All tests use `loggedInUser` fixture and the mock server. A joined event requires overrides for `GET /event/info`, `GET /event/guide`, and `GET /agenda/my-list` at minimum (because `is_joined: true` triggers both the guide and agenda-list fetches in `load`).

- [ ] **Step 1: Create the test file**

```ts
import { expect } from '@playwright/test';
import { test } from './helpers/fixtures';
import { mock } from './helpers/mock';

// ─── Shared fixtures ─────────────────────────────────────────────────────────

const baseEvent = {
	event_id: 'ea1',
	name: '议程测试活动',
	subtitle: 'Agenda spec test',
	type: 'official',
	enable_kyc: false,
	is_joined: false,
	is_checked_in: false,
	is_agenda_published: false,
	start_time: '2099-06-01T09:00:00Z',
	end_time: '2099-06-02T18:00:00Z'
};

const joinedEvent = { ...baseEvent, is_joined: true };

// Helpers
async function overrideEventInfo(ev: typeof baseEvent) {
	await mock.override('GET', '/event/info', {
		status: 200,
		body: { status: 200, data: ev }
	});
}

async function overrideGuideEmpty() {
	await mock.override('GET', '/event/guide', {
		status: 200,
		body: { status: 200, data: { attendance_guide: null } }
	});
}

async function overrideMyAgendas(items: object[]) {
	await mock.override('GET', '/agenda/my-list', {
		status: 200,
		body: { status: 200, data: items }
	});
}

async function overrideSchedule(items: object[]) {
	await mock.override('GET', '/agenda/schedule', {
		status: 200,
		body: { status: 200, data: items }
	});
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test('not joined — no 我的议程 card', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(baseEvent); // is_joined: false
	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('我的议程')).not.toBeVisible();
});

test('joined, no submissions — empty state and + 提交 button visible', async ({
	page,
	loggedInUser
}) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('我的议程')).toBeVisible();
	await expect(page.getByText('暂无议程提交')).toBeVisible();
	await expect(page.getByRole('button', { name: '+ 提交' })).toBeVisible();
});

test('agenda published — no + 提交 or 编辑 buttons; 活动议程 card visible', async ({
	page,
	loggedInUser
}) => {
	void loggedInUser;
	const publishedEvent = { ...joinedEvent, is_agenda_published: true };
	const pendingAgenda = {
		agenda_id: 'ag1',
		name: '我的提案',
		status: 'pending',
		start_time: null,
		end_time: null
	};
	const scheduleItem = {
		agenda_id: 'ag2',
		name: '主题演讲',
		description: null,
		start_time: '2099-06-01T10:00:00Z',
		end_time: '2099-06-01T10:30:00Z',
		status: 'approved'
	};
	await overrideEventInfo(publishedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([pendingAgenda]);
	await overrideSchedule([scheduleItem]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	// Submit and edit buttons absent (agenda published)
	await expect(page.getByRole('button', { name: '+ 提交' })).not.toBeVisible();
	await expect(page.getByRole('button', { name: '编辑' })).not.toBeVisible();
	// Published schedule card visible
	await expect(page.getByText('活动议程')).toBeVisible();
	await expect(page.getByText('主题演讲')).toBeVisible();
});

test('event started — no + 提交 or 编辑 buttons', async ({ page, loggedInUser }) => {
	void loggedInUser;
	// past start_time triggers canSubmit = false
	const startedEvent = {
		...joinedEvent,
		start_time: '2000-01-01T00:00:00Z',
		end_time: '2000-01-02T00:00:00Z'
	};
	const pendingAgenda = {
		agenda_id: 'ag1',
		name: '我的提案',
		status: 'pending',
		start_time: null,
		end_time: null
	};
	await overrideEventInfo(startedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([pendingAgenda]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('button', { name: '+ 提交' })).not.toBeVisible();
	await expect(page.getByRole('button', { name: '编辑' })).not.toBeVisible();
});

test('5 pending items — + 提交 button hidden', async ({ page, loggedInUser }) => {
	void loggedInUser;
	const pendingItems = Array.from({ length: 5 }, (_, i) => ({
		agenda_id: `ag${i}`,
		name: `议程 ${i + 1}`,
		status: 'pending',
		start_time: null,
		end_time: null
	}));
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas(pendingItems);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('button', { name: '+ 提交' })).not.toBeVisible();
});

test('successful submit — dialog closes and list refreshes', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([]);
	await mock.override('POST', '/agenda/submit', {
		status: 200,
		body: { status: 200, data: { agenda_id: 'ag-new' } }
	});

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	// Open dialog
	await page.getByRole('button', { name: '+ 提交' }).click();
	await expect(page.getByRole('heading', { name: '提交议程' })).toBeVisible();

	// Fill form
	await page.getByLabel('名称').fill('我的新议程');
	await page.getByLabel('描述').fill('这是一个测试提案。');

	// Register the post-submit my-list override before clicking 提交
	await overrideMyAgendas([
		{ agenda_id: 'ag-new', name: '我的新议程', status: 'pending', start_time: null, end_time: null }
	]);

	await page.getByRole('button', { name: '提交', exact: true }).click();
	await page.waitForLoadState('networkidle');

	// Dialog closed, new item visible
	await expect(page.getByRole('heading', { name: '提交议程' })).not.toBeVisible();
	await expect(page.getByText('我的新议程')).toBeVisible();
});

test('submit validation — empty name shows inline error', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: '+ 提交' }).click();
	await expect(page.getByRole('heading', { name: '提交议程' })).toBeVisible();

	// Submit with empty name (no description either)
	await page.getByRole('button', { name: '提交', exact: true }).click();

	await expect(page.getByText('请填写名称')).toBeVisible();
	// Dialog remains open
	await expect(page.getByRole('heading', { name: '提交议程' })).toBeVisible();
});

test('successful edit — dialog pre-fills and list refreshes', async ({ page, loggedInUser }) => {
	void loggedInUser;
	const pendingAgenda = {
		agenda_id: 'ag1',
		name: '原始标题',
		// description comes back decoded from load (plain text, not base64)
		description: '原始描述',
		status: 'pending',
		start_time: null,
		end_time: null
	};
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([pendingAgenda]);
	await mock.override('PATCH', '/agenda/update', {
		status: 200,
		body: { status: 200, data: {} }
	});

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: '编辑' }).click();
	await expect(page.getByRole('heading', { name: '编辑议程' })).toBeVisible();

	// Verify pre-fill
	await expect(page.getByLabel('名称')).toHaveValue('原始标题');
	await expect(page.getByLabel('描述')).toHaveValue('原始描述');

	// Update
	await page.getByLabel('名称').fill('修改后的标题');

	// Register refreshed list before saving
	await overrideMyAgendas([{ ...pendingAgenda, name: '修改后的标题' }]);

	await page.getByRole('button', { name: '保存', exact: true }).click();
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('heading', { name: '编辑议程' })).not.toBeVisible();
	await expect(page.getByText('修改后的标题')).toBeVisible();

	// Verify PATCH was called with correct agenda_id
	const reqs = await mock.requests('PATCH', '/agenda/update');
	expect(reqs).toHaveLength(1);
	expect(reqs[0].body.agenda_id).toBe('ag1');
});

test('badge variants — correct badge per status', async ({ page, loggedInUser }) => {
	void loggedInUser;
	const agendas = [
		{ agenda_id: 'a1', name: '待审核项', status: 'pending', start_time: null, end_time: null },
		{ agenda_id: 'a2', name: '已通过项', status: 'approved', start_time: null, end_time: null },
		{ agenda_id: 'a3', name: '已拒绝项', status: 'rejected', start_time: null, end_time: null }
	];
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas(agendas);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('待审核')).toBeVisible();
	await expect(page.getByText('已通过')).toBeVisible();
	await expect(page.getByText('已拒绝')).toBeVisible();
});

test('approved + scheduled item shows time range', async ({ page, loggedInUser }) => {
	void loggedInUser;
	const agendas = [
		{
			agenda_id: 'a1',
			name: '主题演讲',
			status: 'approved',
			start_time: '2099-06-01T10:00:00Z',
			end_time: '2099-06-01T10:30:00Z'
		},
		{
			agenda_id: 'a2',
			name: '待审核项',
			status: 'pending',
			start_time: null,
			end_time: null
		}
	];
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas(agendas);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	// Approved item shows time
	await expect(page.getByText(/06-01 10:00/)).toBeVisible();
	// Pending item has no time
	const pendingRow = page.getByText('待审核项').locator('..');
	await expect(pendingRow.getByText(/\d{2}-\d{2}/)).not.toBeVisible();
});

test('published schedule renders timeline items', async ({ page, loggedInUser }) => {
	void loggedInUser;
	const publishedEvent = { ...baseEvent, is_agenda_published: true };
	const descMd = Buffer.from('关于 **NixOS** 的分享。').toString('base64');
	const scheduleItems = [
		{
			agenda_id: 'ag1',
			name: '分享：NixOS 日常',
			description: descMd,
			start_time: '2099-06-01T10:00:00Z',
			end_time: '2099-06-01T10:30:00Z',
			status: 'approved'
		},
		{
			agenda_id: 'ag2',
			name: '自由讨论',
			description: null,
			start_time: '2099-06-01T10:30:00Z',
			end_time: '2099-06-01T11:00:00Z',
			status: 'approved'
		}
	];
	await overrideEventInfo(publishedEvent);
	await overrideSchedule(scheduleItems);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('活动议程')).toBeVisible();
	await expect(page.getByText('分享：NixOS 日常')).toBeVisible();
	await expect(page.getByText('自由讨论')).toBeVisible();
	// Rendered markdown description
	await expect(page.getByText('NixOS')).toBeVisible();
	// Time column entries
	await expect(page.getByText('10:00').first()).toBeVisible();
});

test('schedule absent when not published', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(baseEvent); // is_agenda_published: false, is_joined: false
	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('活动议程')).not.toBeVisible();
});
```

- [ ] **Step 2: Run E2E tests**

```bash
pnpm test:e2e tests/e2e/events-agenda.spec.ts
```

Expected: all 12 tests pass.

- [ ] **Step 3: Run full test suite to check for regressions**

```bash
pnpm test:unit && pnpm test:e2e
```

Expected: all existing tests still pass.

- [ ] **Step 4: Run lint**

```bash
pnpm lint:fix
```

Expected: no unfixable errors.

- [ ] **Step 5: Final type-check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add tests/e2e/events-agenda.spec.ts
git commit -m "test(agenda): add 12 E2E tests for M7 user agenda submission and schedule view"
```

---

## Task 9: Update overview.md

**Files:**

- Modify: `docs/superpowers/overview.md`

- [ ] **Step 1: Mark M7 as shipped**

In the status table, change:

```markdown
| 7 | User agenda submit | ⏳ pending | — | — | — |
```

to:

```markdown
| 7 | User agenda submit | ✅ shipped | [2026-04-16-user-agenda-design.md](specs/2026-04-16-user-agenda-design.md) | [2026-04-16-user-agenda.md](plans/2026-04-16-user-agenda.md) | `main` |
```

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/overview.md
git commit -m "docs(overview): mark M7 user agenda submission as shipped"
```
