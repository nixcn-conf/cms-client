# Admin Events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the admin events feature — CRUD, agenda management, attendance table, and stats — gated to Lv30+ users.

**Architecture:** New `(app)/(admin)` SvelteKit route group with a single Lv30+ permission gate in its layout. Event detail uses hybrid tabs (real sub-routes, tab-bar UI in shared `[eventId]/+layout.svelte`). All data-fetching is SSR-only via `createApiClient(event)` + `loadSdk`/`callSdk`.

**Tech Stack:** SvelteKit 2 + Svelte 5 runes, DaisyUI 5, `marked` (already installed — markdown preview), svelte-dnd-action (drag-and-drop), sveltekit-superforms + Zod, Playwright E2E against Hono mock.

---

## File Map

**New files:**

- `src/lib/schemas/events.ts` — event Zod schema + type
- `src/lib/schemas/agenda.ts` — agenda item Zod schema + type
- `src/lib/schemas/events.test.ts` — unit tests
- `src/lib/schemas/agenda.test.ts` — unit tests
- `src/lib/server/events.ts` — `encodeEventBody` helper (Node-only, uses Buffer)
- `src/lib/components/MarkdownEditor.svelte` — textarea + edit/preview tab using `marked`
- `src/lib/components/EventForm.svelte` — shared create/edit form
- `src/routes/(app)/(admin)/+layout.server.ts` — Lv30+ permission gate
- `src/routes/(app)/(admin)/events/+page.server.ts` — admin list load
- `src/routes/(app)/(admin)/events/+page.svelte` — admin list UI
- `src/routes/(app)/(admin)/events/new/+page.server.ts` — create action
- `src/routes/(app)/(admin)/events/new/+page.svelte` — create form page
- `src/routes/(app)/(admin)/events/[eventId]/+layout.server.ts` — shared event info load
- `src/routes/(app)/(admin)/events/[eventId]/+layout.svelte` — tab bar
- `src/routes/(app)/(admin)/events/[eventId]/+page.server.ts` — update + delete actions
- `src/routes/(app)/(admin)/events/[eventId]/+page.svelte` — edit tab
- `src/routes/(app)/(admin)/events/[eventId]/agenda/+page.server.ts` — agenda load + CRUD actions
- `src/routes/(app)/(admin)/events/[eventId]/agenda/+page.svelte` — DnD agenda page
- `src/routes/(app)/(admin)/events/[eventId]/attendance/+page.server.ts`
- `src/routes/(app)/(admin)/events/[eventId]/attendance/+page.svelte`
- `src/routes/(app)/(admin)/events/[eventId]/stats/+page.server.ts`
- `src/routes/(app)/(admin)/events/[eventId]/stats/+page.svelte`
- `tests/e2e/admin-events.spec.ts` — 12 E2E tests

**Modified files:**

- `src/routes/(app)/+layout.svelte` — add admin nav section for Lv30+
- `tests/e2e/helpers/fixtures.ts` — add `superAdminUser` fixture
- `docs/superpowers/overview.md` — flip M4 status

---

### Task 1: Install packages, schemas, and encodeEventBody

**Files:**

- Create: `src/lib/schemas/events.ts`
- Create: `src/lib/schemas/events.test.ts`
- Create: `src/lib/schemas/agenda.ts`
- Create: `src/lib/schemas/agenda.test.ts`
- Create: `src/lib/server/events.ts`

- [ ] **Step 1: Install packages**

```bash
cd /path/to/cms-client-svelte
pnpm add svelte-dnd-action
```

Expected: package added to `package.json`. `marked` is already installed from M3 — no bytemd needed.

- [ ] **Step 2: Write event schema unit tests**

`src/lib/schemas/events.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { eventSchema } from './events';

const valid = {
	name: '春日聚会',
	subtitle: '副标题',
	start_time: '2026-05-01T09:00:00Z',
	end_time: '2026-05-02T18:00:00Z',
	type: 'party' as const,
	enable_kyc: false,
	is_agenda_published: false
};

describe('eventSchema', () => {
	it('accepts a valid payload', () => {
		expect(eventSchema.safeParse(valid).success).toBe(true);
	});

	it('rejects end_time before start_time', () => {
		const result = eventSchema.safeParse({ ...valid, end_time: '2026-04-30T00:00:00Z' });
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error.issues[0].path).toContain('end_time');
		}
	});

	it('rejects empty name', () => {
		const result = eventSchema.safeParse({ ...valid, name: '' });
		expect(result.success).toBe(false);
	});

	it('rejects invalid thumbnail URL', () => {
		const result = eventSchema.safeParse({ ...valid, thumbnail: 'not-a-url' });
		expect(result.success).toBe(false);
	});

	it('accepts empty thumbnail string', () => {
		expect(eventSchema.safeParse({ ...valid, thumbnail: '' }).success).toBe(true);
	});
});
```

- [ ] **Step 3: Run tests — verify they fail**

```bash
pnpm test:unit src/lib/schemas/events.test.ts
```

Expected: FAIL — `events.ts` not found.

- [ ] **Step 4: Write event schema**

`src/lib/schemas/events.ts`:

```ts
import { z } from 'zod';

export const eventSchema = z
	.object({
		name: z.string().min(1, '请填写活动名称'),
		subtitle: z.string().min(1, '请填写副标题'),
		start_time: z.string().datetime('请选择有效的开始时间'),
		end_time: z.string().datetime('请选择有效的结束时间'),
		quota: z.coerce.number().int().positive().optional(),
		type: z.enum(['official', 'party']),
		enable_kyc: z.boolean().default(false),
		is_agenda_published: z.boolean().default(false),
		thumbnail: z.string().url('请输入有效的图片 URL').or(z.literal('')).optional(),
		description: z.string().optional(),
		attendanceGuide: z.string().optional()
	})
	.refine((d) => new Date(d.end_time) > new Date(d.start_time), {
		message: '结束时间必须晚于开始时间',
		path: ['end_time']
	});

export type EventFormData = z.infer<typeof eventSchema>;
```

- [ ] **Step 5: Run event schema tests — verify they pass**

```bash
pnpm test:unit src/lib/schemas/events.test.ts
```

Expected: all 5 tests PASS.

- [ ] **Step 6: Write agenda schema unit tests**

`src/lib/schemas/agenda.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { agendaItemSchema } from './agenda';

describe('agendaItemSchema', () => {
	it('accepts title only', () => {
		expect(agendaItemSchema.safeParse({ title: '开幕式', is_published: false }).success).toBe(true);
	});

	it('rejects empty title', () => {
		expect(agendaItemSchema.safeParse({ title: '' }).success).toBe(false);
	});

	it('accepts all fields', () => {
		expect(
			agendaItemSchema.safeParse({
				title: '主题演讲',
				description: '详细介绍',
				start_time: '2026-05-01T10:00:00Z',
				end_time: '2026-05-01T11:30:00Z',
				is_published: true
			}).success
		).toBe(true);
	});
});
```

- [ ] **Step 7: Write agenda schema**

`src/lib/schemas/agenda.ts`:

```ts
import { z } from 'zod';

export const agendaItemSchema = z.object({
	title: z.string().min(1, '请填写议程标题'),
	description: z.string().optional(),
	start_time: z.string().datetime().optional(),
	end_time: z.string().datetime().optional(),
	is_published: z.boolean().default(false)
});

export type AgendaItemFormData = z.infer<typeof agendaItemSchema>;
```

- [ ] **Step 8: Run agenda schema tests — verify they pass**

```bash
pnpm test:unit src/lib/schemas/agenda.test.ts
```

Expected: all 3 tests PASS.

- [ ] **Step 9: Write encodeEventBody helper**

`src/lib/server/events.ts`:

```ts
import type { EventFormData } from '$lib/schemas/events';

/**
 * Maps the camelCase Zod form output to the API's snake_case fields and
 * base64-encodes markdown content. Uses Buffer (Node-only) — never import
 * this file from .svelte client code.
 */
export function encodeEventBody(data: EventFormData) {
	return {
		name: data.name,
		subtitle: data.subtitle,
		start_time: data.start_time,
		end_time: data.end_time,
		quota: data.quota,
		type: data.type,
		enable_kyc: data.enable_kyc,
		is_agenda_published: data.is_agenda_published,
		thumbnail: data.thumbnail || undefined,
		description: data.description ? Buffer.from(data.description).toString('base64') : undefined,
		attendance_guide: data.attendanceGuide
			? Buffer.from(data.attendanceGuide).toString('base64')
			: undefined
	};
}
```

- [ ] **Step 10: Commit**

```bash
git add src/lib/schemas/events.ts src/lib/schemas/events.test.ts \
        src/lib/schemas/agenda.ts src/lib/schemas/agenda.test.ts \
        src/lib/server/events.ts package.json pnpm-lock.yaml
git commit -m "feat(admin-events): schemas, encodeEventBody, and new packages

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 2: Permission gate and sidebar nav

**Files:**

- Create: `src/routes/(app)/(admin)/+layout.server.ts`
- Modify: `src/routes/(app)/+layout.svelte`

- [ ] **Step 1: Write permission gate**

`src/routes/(app)/(admin)/+layout.server.ts`:

```ts
import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user || locals.user.permission_level < 30) {
		error(403, '权限不足');
	}
};
```

- [ ] **Step 2: Add admin nav item to layout**

In `src/routes/(app)/+layout.svelte`, find the `<ul class="menu ...">` block and add the admin section after the existing `{#each allNav ...}` loop. Also add the `Settings` icon import.

Change the `<script>` imports line from:

```svelte
import {(Menu, LogOut, User)} from '@lucide/svelte';
```

to:

```svelte
import {(Menu, LogOut, User, Settings)} from '@lucide/svelte';
```

After the closing `{/each}` and before `</ul>`, add:

```svelte
			{#if data.user?.permission_level >= 30}
				<li class="menu-title mt-2">
					<span class="font-mono text-[0.6rem] tracking-[0.15em] opacity-40 uppercase">管理</span>
				</li>
				<li>
					{@const adminHref = resolve('/admin/events' as '/')}
					<a
						href={adminHref}
						class:menu-active={page.url.pathname.startsWith(adminHref)}
						onclick={() => (drawerOpen = false)}
					>
						<Settings class="size-4 shrink-0" />
						<span>管理活动</span>
					</a>
				</li>
			{/if}
```

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

Expected: no type errors. If `resolve('/admin/events' as '/')` causes a type issue, it's the same cast used elsewhere in the file (e.g. `/profile` cast) — safe to use.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/+layout.server.ts \
        src/routes/\(app\)/+layout.svelte
git commit -m "feat(admin-events): permission gate and sidebar nav item

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 3: Admin event list page

**Files:**

- Create: `src/routes/(app)/(admin)/events/+page.server.ts`
- Create: `src/routes/(app)/(admin)/events/+page.svelte`

- [ ] **Step 1: Write load function**

`src/routes/(app)/(admin)/events/+page.server.ts`:

```ts
import { getEventList } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventList({ client: api, query: { offset: 0, limit: 50 } })
	);
	return { events: result.data?.items ?? [] };
};
```

- [ ] **Step 2: Write list page**

`src/routes/(app)/(admin)/events/+page.svelte`:

```svelte
<script lang="ts">
	import { base, resolve } from '$app/paths';
	import dayjs from 'dayjs';
	import { Plus, Pencil } from '@lucide/svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<div class="mx-auto max-w-4xl">
	<div class="mb-6 flex items-end justify-between">
		<div>
			<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">管理活动</h1>
			<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">Admin · Events</p>
		</div>
		<a href="{base}/admin/events/new" class="btn btn-primary">
			<Plus class="size-4" />新建活动
		</a>
	</div>

	{#if data.events.length === 0}
		<div class="rounded-[--radius-box] border border-dashed border-base-300/50 py-16 text-center">
			<p class="font-mono text-sm text-base-content/30">暂无活动 — 点击右上角新建</p>
		</div>
	{:else}
		<!-- Dense editorial table: entire row is a link, staggered slide-in on load -->
		<div class="overflow-hidden rounded-[--radius-box] border border-base-300/40">
			<!-- Column headers -->
			<div
				class="grid grid-cols-[1fr_9rem_4.5rem_2.5rem] border-b border-base-300/40 bg-base-200/60 px-4 py-2"
			>
				<span class="font-mono text-[0.58rem] tracking-[0.18em] text-base-content/30 uppercase"
					>活动</span
				>
				<span class="font-mono text-[0.58rem] tracking-[0.18em] text-base-content/30 uppercase"
					>日期</span
				>
				<span
					class="text-center font-mono text-[0.58rem] tracking-[0.18em] text-base-content/30 uppercase"
					>报名</span
				>
				<span></span>
			</div>

			{#each data.events as ev, i (ev.event_id)}
				<a
					href="{base}/admin/events/{ev.event_id}"
					class="group grid grid-cols-[1fr_9rem_4.5rem_2.5rem] items-center gap-0
                 border-b border-base-300/20 px-4 py-3 transition-all
                 duration-150 last:border-b-0 hover:bg-primary/[0.04] hover:pl-5"
					style="animation: adminRowIn 0.22s ease both; animation-delay: {i * 22}ms"
				>
					<!-- Name + badge -->
					<div class="min-w-0 pr-4">
						<div class="flex items-center gap-2">
							<span class="truncate font-display text-sm leading-snug font-semibold italic"
								>{ev.name}</span
							>
							<span
								class="shrink-0 rounded-[--radius-field] border px-1.5 py-0.5
                       font-mono text-[0.52rem] tracking-widest uppercase
                       {ev.type === 'party'
									? 'border-error/40 text-error/70'
									: 'border-secondary/40 text-secondary/70'}">{ev.type}</span
							>
						</div>
						<span class="block truncate font-sans text-xs text-base-content/35">{ev.subtitle}</span>
					</div>

					<!-- Date range -->
					<div class="font-mono text-xs leading-relaxed text-base-content/40">
						<span class="block">{dayjs(ev.start_time).format('YYYY-MM-DD')}</span>
						<span class="block">{dayjs(ev.end_time).format('YYYY-MM-DD')}</span>
					</div>

					<!-- Join count -->
					<div class="text-center font-mono text-sm font-medium text-base-content/60">
						{ev.join_count ?? 0}{#if ev.quota}<span class="text-[0.7rem] text-base-content/25"
								>/{ev.quota}</span
							>{/if}
					</div>

					<!-- Arrow indicator -->
					<div
						class="text-right font-mono text-sm text-base-content/20 transition-colors duration-150 group-hover:text-primary"
					>
						→
					</div>
				</a>
			{/each}
		</div>
	{/if}
</div>

<style>
	@keyframes adminRowIn {
		from {
			opacity: 0;
			transform: translateX(-8px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}
</style>
```

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/events/+page.server.ts \
        src/routes/\(app\)/\(admin\)/events/+page.svelte
git commit -m "feat(admin-events): admin event list page

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 4: MarkdownEditor component

**Files:**

- Create: `src/lib/components/MarkdownEditor.svelte`

Plain textarea with an edit/preview tab switcher. `marked` is already installed from M3. The textarea always renders (CSS-hidden on preview tab) so the form field is always present on submit — no hidden input needed. Uses `$bindable` so the parent can `bind:value`.

- [ ] **Step 1: Write the component**

`src/lib/components/MarkdownEditor.svelte`:

```svelte
<script lang="ts">
	import { marked } from 'marked';

	let {
		value = $bindable(''),
		name,
		placeholder = '支持 Markdown 格式'
	}: {
		value?: string;
		name: string;
		placeholder?: string;
	} = $props();

	let tab = $state<'edit' | 'preview'>('edit');

	// marked.parse returns string | Promise<string> in v5+.
	// Pass { async: false } to force the synchronous string return.
	const preview = $derived(marked.parse(value, { async: false }) as string);
</script>

<div class="flex flex-col">
	<div
		role="tablist"
		class="tabs-border tabs rounded-t-[--radius-box] border border-b-0 border-base-300"
	>
		<button
			type="button"
			role="tab"
			class="tab {tab === 'edit' ? 'tab-active' : ''}"
			onclick={() => (tab = 'edit')}>编辑</button
		>
		<button
			type="button"
			role="tab"
			class="tab {tab === 'preview' ? 'tab-active' : ''}"
			onclick={() => (tab = 'preview')}>预览</button
		>
	</div>

	<!-- Always in DOM so the form always submits the current value -->
	<textarea
		{name}
		{placeholder}
		class="textarea-bordered textarea min-h-[240px] w-full rounded-t-none font-mono text-sm
           {tab === 'preview' ? 'hidden' : ''}"
		bind:value
	></textarea>

	{#if tab === 'preview'}
		<div
			class="prose prose-sm min-h-[240px] max-w-none rounded-b-[--radius-box]
             border border-base-300 p-4 dark:prose-invert"
		>
			{#if value.trim()}
				{@html preview}
			{:else}
				<p class="text-base-content/30 italic">（无内容）</p>
			{/if}
		</div>
	{/if}
</div>
```

- [ ] **Step 2: Run pnpm check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/MarkdownEditor.svelte
git commit -m "feat(admin-events): MarkdownEditor — textarea + preview tab

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 5: EventForm shared component

**Files:**

- Create: `src/lib/components/EventForm.svelte`

Shared by the create and edit pages. Accepts the superforms `form` object, `isEdit`, and `userLevel`. Renders all fields, two MarkdownEditor instances, and (edit-only) a delete confirm dialog.

- [ ] **Step 1: Write EventForm**

`src/lib/components/EventForm.svelte`:

```svelte
<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { base } from '$app/paths';
	import { Dialog } from 'bits-ui';
	import MarkdownEditor from './MarkdownEditor.svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { EventFormData } from '$lib/schemas/events';

	let {
		form: formData,
		action,
		isEdit = false,
		userLevel = 30
	}: {
		form: SuperValidated<EventFormData>;
		/** SvelteKit form action — e.g. '?/create' or '?/update' */
		action: string;
		isEdit?: boolean;
		userLevel?: number;
	} = $props();

	const { form, errors, enhance, submitting } = superForm(formData, { dataType: 'form' });

	// Separate $state for markdown fields so MarkdownEditor can bind:value.
	// The textarea inside MarkdownEditor carries name="description"/name="attendanceGuide"
	// so FormData on submit always reflects the current text — no hidden input needed.
	let description = $state($form.description ?? '');
	let attendanceGuide = $state($form.attendanceGuide ?? '');
	let deleteOpen = $state(false);
</script>

<form method="POST" {action} use:enhance class="flex flex-col gap-6">
	{#if $errors._errors}
		<div class="alert alert-soft alert-error">
			<span>{$errors._errors[0]}</span>
		</div>
	{/if}

	<!-- 基本信息 -->
	<fieldset class="fieldset">
		<legend class="fieldset-legend">基本信息</legend>

		<label class="form-control">
			<div class="label"><span class="label-text">活动名称 *</span></div>
			<input
				name="name"
				class="input-bordered input {$errors.name ? 'input-error' : ''}"
				bind:value={$form.name}
				placeholder="活动名称"
			/>
			{#if $errors.name}<span class="fieldset-label text-error">{$errors.name[0]}</span>{/if}
		</label>

		<label class="form-control">
			<div class="label"><span class="label-text">副标题 *</span></div>
			<input
				name="subtitle"
				class="input-bordered input {$errors.subtitle ? 'input-error' : ''}"
				bind:value={$form.subtitle}
				placeholder="副标题"
			/>
			{#if $errors.subtitle}<span class="fieldset-label text-error">{$errors.subtitle[0]}</span
				>{/if}
		</label>

		<div class="grid grid-cols-2 gap-4">
			<label class="form-control">
				<div class="label"><span class="label-text">开始时间 *</span></div>
				<input
					type="datetime-local"
					name="start_time"
					class="input-bordered input {$errors.start_time ? 'input-error' : ''}"
					bind:value={$form.start_time}
				/>
				{#if $errors.start_time}<span class="fieldset-label text-error"
						>{$errors.start_time[0]}</span
					>{/if}
			</label>
			<label class="form-control">
				<div class="label"><span class="label-text">结束时间 *</span></div>
				<input
					type="datetime-local"
					name="end_time"
					class="input-bordered input {$errors.end_time ? 'input-error' : ''}"
					bind:value={$form.end_time}
				/>
				{#if $errors.end_time}<span class="fieldset-label text-error">{$errors.end_time[0]}</span
					>{/if}
			</label>
		</div>

		<div class="grid grid-cols-2 gap-4">
			<label class="form-control">
				<div class="label"><span class="label-text">名额上限（留空为不限）</span></div>
				<input
					type="number"
					name="quota"
					class="input-bordered input"
					bind:value={$form.quota}
					min="1"
					placeholder="不限"
				/>
			</label>
			<label class="form-control">
				<div class="label"><span class="label-text">类型</span></div>
				<select
					name="type"
					class="select-bordered select"
					bind:value={$form.type}
					disabled={userLevel < 40}
				>
					<option value="party">Party</option>
					<option value="official">Official</option>
				</select>
				{#if userLevel < 40}
					<span class="fieldset-label opacity-50">仅 Lv40 管理员可修改</span>
				{/if}
			</label>
		</div>
	</fieldset>

	<!-- 设置 -->
	<fieldset class="fieldset">
		<legend class="fieldset-legend">设置</legend>
		<label class="form-control">
			<div class="label"><span class="label-text">封面图 URL</span></div>
			<input
				name="thumbnail"
				class="input-bordered input {$errors.thumbnail ? 'input-error' : ''}"
				bind:value={$form.thumbnail}
				placeholder="https://..."
			/>
			{#if $errors.thumbnail}<span class="fieldset-label text-error">{$errors.thumbnail[0]}</span
				>{/if}
		</label>
		<div class="flex gap-6 pt-1">
			<label class="flex cursor-pointer items-center gap-2">
				<input type="checkbox" name="enable_kyc" class="checkbox" bind:checked={$form.enable_kyc} />
				<span class="label-text">启用 KYC</span>
			</label>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					name="is_agenda_published"
					class="checkbox"
					bind:checked={$form.is_agenda_published}
				/>
				<span class="label-text">发布议程</span>
			</label>
		</div>
	</fieldset>

	<!-- 内容 -->
	<fieldset class="fieldset">
		<legend class="fieldset-legend">内容</legend>
		<div class="form-control">
			<div class="label"><span class="label-text">活动描述</span></div>
			<MarkdownEditor name="description" bind:value={description} />
		</div>
		<div class="form-control mt-4">
			<div class="label"><span class="label-text">参会指南（仅已报名用户可见）</span></div>
			<MarkdownEditor name="attendanceGuide" bind:value={attendanceGuide} />
		</div>
	</fieldset>

	<!-- Actions -->
	<div class="flex items-center gap-3">
		<button type="submit" class="btn flex-1 btn-primary" disabled={$submitting}>
			{#if $submitting}<span class="loading loading-sm loading-spinner"></span>{/if}
			保存
		</button>
		{#if isEdit}
			<Dialog.Root bind:open={deleteOpen}>
				<Dialog.Trigger class="btn btn-outline btn-error">删除活动</Dialog.Trigger>
				<Dialog.Portal>
					<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
					<Dialog.Content class="modal-open modal">
						<div class="modal-box">
							<Dialog.Title class="text-lg font-bold">确认删除？</Dialog.Title>
							<p class="py-4">此操作不可撤销，活动数据将永久删除。</p>
							<div class="modal-action">
								<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
								<form method="POST" action="?/delete">
									<button type="submit" class="btn btn-error">确认删除</button>
								</form>
							</div>
						</div>
					</Dialog.Content>
				</Dialog.Portal>
			</Dialog.Root>
		{/if}
	</div>
</form>
```

- [ ] **Step 2: Run pnpm check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/EventForm.svelte
git commit -m "feat(admin-events): shared EventForm component

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 6: Event create page

**Files:**

- Create: `src/routes/(app)/(admin)/events/new/+page.server.ts`
- Create: `src/routes/(app)/(admin)/events/new/+page.svelte`

- [ ] **Step 1: Write create page server**

`src/routes/(app)/(admin)/events/new/+page.server.ts`:

```ts
import { fail, redirect } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod } from 'sveltekit-superforms/adapters';
import { postEventCreate } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import { encodeEventBody } from '$lib/server/events';
import { eventSchema } from '$lib/schemas/events';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async () => {
	const form = await superValidate(zod(eventSchema));
	return { form };
};

export const actions: Actions = {
	create: async (event) => {
		const form = await superValidate(event.request, zod(eventSchema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		const body = {
			...encodeEventBody(form.data),
			// Lv30 cannot create official events
			type: event.locals.user!.permission_level < 40 ? 'party' : form.data.type
		};

		const result = await callSdk(() => postEventCreate({ client: api, body }));
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);

		const newId = unwrapOk(result).data!.event_id;
		redirect(303, `/app/admin/events/${newId}`);
	}
};
```

- [ ] **Step 2: Write create page UI**

`src/routes/(app)/(admin)/events/new/+page.svelte`:

```svelte
<script lang="ts">
	import { base } from '$app/paths';
	import EventForm from '$lib/components/EventForm.svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<div class="mx-auto max-w-2xl">
	<div class="mb-6">
		<a href="{base}/admin/events" class="btn mb-4 btn-ghost btn-sm">← 返回列表</a>
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">新建活动</h1>
	</div>
	<EventForm
		form={data.form}
		action="?/create"
		isEdit={false}
		userLevel={data.user?.permission_level ?? 30}
	/>
</div>
```

Note: `data.user` comes from the root `(app)/+layout.server.ts` which returns `{ user: locals.user }`. The `(admin)/+layout.server.ts` doesn't return anything — the `user` is already available through the inherited layout data.

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/events/new/
git commit -m "feat(admin-events): event create page

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 7: Event detail shared layout and tab bar

**Files:**

- Create: `src/routes/(app)/(admin)/events/[eventId]/+layout.server.ts`
- Create: `src/routes/(app)/(admin)/events/[eventId]/+layout.svelte`

- [ ] **Step 1: Write shared layout server**

`src/routes/(app)/(admin)/events/[eventId]/+layout.server.ts`:

```ts
import { getEventInfo } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventInfo({ client: api, query: { event_id: event.params.eventId } })
	);
	const ev = result.data!;
	// Decode base64 markdown for the edit form
	const description = ev.description ? Buffer.from(ev.description, 'base64').toString('utf-8') : '';
	const attendanceGuide = ev.attendance_guide
		? Buffer.from(ev.attendance_guide, 'base64').toString('utf-8')
		: '';
	return { ev, description, attendanceGuide };
};
```

- [ ] **Step 2: Write tab bar layout**

`src/routes/(app)/(admin)/events/[eventId]/+layout.svelte`:

```svelte
<script lang="ts">
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: import('svelte').Snippet } = $props();

	const eventId = $derived(data.ev.event_id);
	const basePath = $derived(`${base}/admin/events/${eventId}`);

	const isEdit = $derived(page.url.pathname === basePath);
	const isAgenda = $derived(page.url.pathname === `${basePath}/agenda`);
	const isAttendance = $derived(page.url.pathname === `${basePath}/attendance`);
	const isStats = $derived(page.url.pathname === `${basePath}/stats`);
</script>

<div class="mx-auto max-w-4xl">
	<div class="mb-4">
		<a href="{base}/admin/events" class="btn btn-ghost btn-sm">← 活动列表</a>
		<h1 class="mt-2 font-sans text-xl font-semibold">{data.ev.name}</h1>
	</div>

	<div role="tablist" class="tabs-border mb-6 tabs">
		{#each [{ href: basePath, label: '编辑', active: isEdit }, { href: `${basePath}/agenda`, label: '议程', active: isAgenda }, { href: `${basePath}/attendance`, label: '出席', active: isAttendance }, { href: `${basePath}/stats`, label: '统计', active: isStats }] as t}
			<a
				href={t.href}
				role="tab"
				class="tab font-mono text-[0.78rem] tracking-wide
               {t.active ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
				>{t.label}</a
			>
		{/each}
	</div>

	{@render children()}
</div>
```

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/events/\[eventId\]/+layout.server.ts \
        src/routes/\(app\)/\(admin\)/events/\[eventId\]/+layout.svelte
git commit -m "feat(admin-events): event detail shared layout and tab bar

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 8: Event edit page

**Files:**

- Create: `src/routes/(app)/(admin)/events/[eventId]/+page.server.ts`
- Create: `src/routes/(app)/(admin)/events/[eventId]/+page.svelte`

- [ ] **Step 1: Write edit page server**

`src/routes/(app)/(admin)/events/[eventId]/+page.server.ts`:

```ts
import { fail, redirect } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod } from 'sveltekit-superforms/adapters';
import { patchEventUpdate, deleteEventDelete } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import { encodeEventBody } from '$lib/server/events';
import { eventSchema } from '$lib/schemas/events';
import { isErr, unwrapErr } from 'option-t/plain_result';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { ev, description, attendanceGuide } = await parent();
	const form = await superValidate(
		{
			name: ev.name ?? '',
			subtitle: ev.subtitle ?? '',
			start_time: ev.start_time ?? '',
			end_time: ev.end_time ?? '',
			quota: ev.quota,
			type: (ev.type as 'official' | 'party') ?? 'party',
			enable_kyc: ev.enable_kyc ?? false,
			is_agenda_published: ev.is_agenda_published ?? false,
			thumbnail: ev.thumbnail ?? '',
			description,
			attendanceGuide
		},
		zod(eventSchema)
	);
	return { form };
};

export const actions: Actions = {
	update: async (event) => {
		const form = await superValidate(event.request, zod(eventSchema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		const encoded = encodeEventBody(form.data);
		const body = {
			event_id: event.params.eventId,
			...encoded,
			// Lv30 cannot change event type — omit the field entirely
			...(event.locals.user!.permission_level < 40 ? { type: undefined } : {})
		};

		const result = await callSdk(() => patchEventUpdate({ client: api, body }));
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	delete: async (event) => {
		const api = createApiClient(event);
		const result = await callSdk(() =>
			deleteEventDelete({ client: api, body: { event_id: event.params.eventId } })
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
		redirect(303, '/app/admin/events');
	}
};
```

- [ ] **Step 2: Write edit page UI**

`src/routes/(app)/(admin)/events/[eventId]/+page.svelte`:

```svelte
<script lang="ts">
	import EventForm from '$lib/components/EventForm.svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<EventForm
	form={data.form}
	action="?/update"
	isEdit={true}
	userLevel={data.user?.permission_level ?? 30}
/>
```

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

Expected: no errors. Note: the `deleteEventDelete` body shape (`{ event_id }` vs query param) should be verified against the generated SDK types in `src/lib/api/types.gen.ts`. Adjust to `query: { event_id }` if the endpoint is a DELETE with query params.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/events/\[eventId\]/+page.server.ts \
        src/routes/\(app\)/\(admin\)/events/\[eventId\]/+page.svelte
git commit -m "feat(admin-events): event edit page with update and delete

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 9: Agenda management page

**Files:**

- Create: `src/routes/(app)/(admin)/events/[eventId]/agenda/+page.server.ts`
- Create: `src/routes/(app)/(admin)/events/[eventId]/agenda/+page.svelte`

- [ ] **Step 1: Write agenda server**

`src/routes/(app)/(admin)/events/[eventId]/agenda/+page.server.ts`:

```ts
import { fail } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod } from 'sveltekit-superforms/adapters';
import { getAgendaList, postAgendaSubmit, patchAgendaUpdate, patchAgendaSchedule } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk, callSdk } from '$lib/server/errors';
import { agendaItemSchema } from '$lib/schemas/agenda';
import { isErr, unwrapErr } from 'option-t/plain_result';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getAgendaList({ client: api, query: { event_id: event.params.eventId } })
	);
	const createForm = await superValidate(zod(agendaItemSchema));
	const updateForm = await superValidate(zod(agendaItemSchema));
	return { items: result.data?.items ?? [], createForm, updateForm };
};

export const actions: Actions = {
	create: async (event) => {
		const form = await superValidate(event.request, zod(agendaItemSchema));
		if (!form.valid) return fail(400, { form });
		const api = createApiClient(event);
		const result = await callSdk(() =>
			postAgendaSubmit({
				client: api,
				body: { event_id: event.params.eventId, ...form.data }
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	update: async (event) => {
		const fd = await event.request.formData();
		const agenda_id = fd.get('agenda_id') as string;
		const form = await superValidate(fd, zod(agendaItemSchema));
		if (!form.valid) return fail(400, { form });
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaUpdate({ client: api, body: { agenda_id, ...form.data } })
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	delete: async (event) => {
		const fd = await event.request.formData();
		const agenda_id = fd.get('agenda_id') as string;
		const api = createApiClient(event);
		// NOTE: If patchAgendaUpdate does not accept a `deleted` flag, check
		// the SDK for a dedicated delete endpoint. Adapt accordingly.
		const result = await callSdk(() =>
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			patchAgendaUpdate({ client: api, body: { agenda_id, deleted: true } as any })
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
	},

	reorder: async (event) => {
		const fd = await event.request.formData();
		const rawItems = fd.get('items') as string;
		// items is JSON array of { agenda_id, start_time?, end_time? }
		const items: { agenda_id: string; start_time?: string; end_time?: string }[] =
			JSON.parse(rawItems);
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaSchedule({
				client: api,
				body: { event_id: event.params.eventId, items }
			})
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
	}
};
```

- [ ] **Step 2: Write agenda page UI**

`src/routes/(app)/(admin)/events/[eventId]/agenda/+page.svelte`:

```svelte
<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { superForm } from 'sveltekit-superforms';
	import { Dialog } from 'bits-ui';
	import { dndzone } from 'svelte-dnd-action';
	import { GripVertical, Pencil, Trash2, Plus } from '@lucide/svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	// Map items — svelte-dnd-action needs an `id` field by default;
	// use itemIdKey option to avoid remapping.
	let items = $state([...data.items]);

	let createOpen = $state(false);
	let editOpen = $state(false);
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let editingItem = $state<any>(null);

	const {
		form: createForm,
		errors: createErrors,
		enhance: createEnhance,
		submitting: createSubmitting
	} = superForm(data.createForm, {
		dataType: 'form',
		onResult: ({ result }) => {
			if (result.type === 'success') {
				createOpen = false;
				invalidateAll();
			}
		}
	});

	const {
		form: updateForm,
		errors: updateErrors,
		enhance: updateEnhance,
		submitting: updateSubmitting
	} = superForm(data.updateForm, {
		dataType: 'form',
		onResult: ({ result }) => {
			if (result.type === 'success') {
				editOpen = false;
				invalidateAll();
			}
		}
	});

	function openEdit(item: (typeof items)[number]) {
		editingItem = item;
		$updateForm.title = item.title ?? '';
		$updateForm.description = item.description ?? '';
		$updateForm.start_time = item.start_time ?? '';
		$updateForm.end_time = item.end_time ?? '';
		$updateForm.is_published = item.is_published ?? false;
		editOpen = true;
	}

	function handleConsider(e: CustomEvent<{ items: typeof items }>) {
		items = e.detail.items;
	}

	async function handleFinalize(e: CustomEvent<{ items: typeof items }>) {
		items = e.detail.items;
		const fd = new FormData();
		fd.set('items', JSON.stringify(items.map((i) => ({ agenda_id: i.agenda_id }))));
		const res = await fetch('?/reorder', { method: 'POST', body: fd });
		if (!res.ok) await invalidateAll();
	}
</script>

<div>
	<div class="mb-4 flex items-center justify-between">
		<span class="text-sm text-base-content/60">议程项目 ({items.length})</span>
		<button class="btn btn-sm btn-primary" onclick={() => (createOpen = true)}>
			<Plus class="size-3.5" />新增
		</button>
	</div>

	{#if items.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无议程，点击「新增」添加。</p>
			</div>
		</div>
	{:else}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<ul
			class="flex flex-col gap-2"
			use:dndzone={{ items, flipDurationMs: 200, itemIdKey: 'agenda_id' }}
			onconsider={handleConsider}
			onfinalize={handleFinalize}
		>
			{#each items as item (item.agenda_id)}
				<li class="card bg-base-100 card-border">
					<div class="card-body flex-row items-center gap-3 py-3">
						<GripVertical class="size-4 shrink-0 cursor-grab text-base-content/30" />
						<div class="min-w-0 flex-1">
							<p class="font-medium">{item.title}</p>
							{#if item.start_time}
								<p class="font-mono text-xs text-base-content/40">
									{item.start_time} — {item.end_time ?? '?'}
								</p>
							{/if}
						</div>
						{#if item.is_published}
							<span class="badge badge-soft badge-sm badge-success">已发布</span>
						{:else}
							<span class="badge badge-ghost badge-sm">待审核</span>
						{/if}
						<button class="btn btn-ghost btn-xs" onclick={() => openEdit(item)} aria-label="编辑">
							<Pencil class="size-3.5" />
						</button>
						<form method="POST" action="?/delete">
							<input type="hidden" name="agenda_id" value={item.agenda_id} />
							<button
								type="submit"
								class="btn text-error btn-ghost btn-xs"
								aria-label="删除"
								onclick={(e) => {
									if (!confirm('确认删除此议程项？')) e.preventDefault();
								}}
							>
								<Trash2 class="size-3.5" />
							</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
		<p class="mt-2 text-center font-mono text-xs text-base-content/30">
			拖拽调整顺序，松手自动保存
		</p>
	{/if}
</div>

<!-- Create dialog -->
<Dialog.Root bind:open={createOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">新增议程</Dialog.Title>
				<form method="POST" action="?/create" use:createEnhance class="mt-4 flex flex-col gap-3">
					{#if $createErrors._errors}
						<div class="alert alert-soft text-sm alert-error">{$createErrors._errors[0]}</div>
					{/if}
					<input
						name="title"
						class="input-bordered input {$createErrors.title ? 'input-error' : ''}"
						placeholder="议程标题 *"
						bind:value={$createForm.title}
					/>
					<input
						name="description"
						class="input-bordered input"
						placeholder="描述（可选）"
						bind:value={$createForm.description}
					/>
					<div class="grid grid-cols-2 gap-3">
						<input
							type="datetime-local"
							name="start_time"
							class="input-bordered input"
							bind:value={$createForm.start_time}
						/>
						<input
							type="datetime-local"
							name="end_time"
							class="input-bordered input"
							bind:value={$createForm.end_time}
						/>
					</div>
					<label class="flex items-center gap-2">
						<input
							type="checkbox"
							name="is_published"
							class="checkbox"
							bind:checked={$createForm.is_published}
						/>
						<span class="text-sm">立即发布</span>
					</label>
					<div class="modal-action mt-2">
						<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
						<button type="submit" class="btn btn-primary" disabled={$createSubmitting}>
							{#if $createSubmitting}<span class="loading loading-sm loading-spinner"></span>{/if}
							保存
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<!-- Edit dialog -->
<Dialog.Root bind:open={editOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">编辑议程</Dialog.Title>
				<form method="POST" action="?/update" use:updateEnhance class="mt-4 flex flex-col gap-3">
					{#if $updateErrors._errors}
						<div class="alert alert-soft text-sm alert-error">{$updateErrors._errors[0]}</div>
					{/if}
					<input type="hidden" name="agenda_id" value={editingItem?.agenda_id} />
					<input
						name="title"
						class="input-bordered input {$updateErrors.title ? 'input-error' : ''}"
						placeholder="议程标题 *"
						bind:value={$updateForm.title}
					/>
					<input
						name="description"
						class="input-bordered input"
						placeholder="描述（可选）"
						bind:value={$updateForm.description}
					/>
					<div class="grid grid-cols-2 gap-3">
						<input
							type="datetime-local"
							name="start_time"
							class="input-bordered input"
							bind:value={$updateForm.start_time}
						/>
						<input
							type="datetime-local"
							name="end_time"
							class="input-bordered input"
							bind:value={$updateForm.end_time}
						/>
					</div>
					<label class="flex items-center gap-2">
						<input
							type="checkbox"
							name="is_published"
							class="checkbox"
							bind:checked={$updateForm.is_published}
						/>
						<span class="text-sm">已发布</span>
					</label>
					<div class="modal-action mt-2">
						<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
						<button type="submit" class="btn btn-primary" disabled={$updateSubmitting}>
							{#if $updateSubmitting}<span class="loading loading-sm loading-spinner"></span>{/if}
							保存
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
```

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

Expected: no errors. If `svelte-dnd-action` types are missing, run `pnpm add -D @types/svelte-dnd-action` (if available) or add a `declare module 'svelte-dnd-action'` stub in `src/app.d.ts`.

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/events/\[eventId\]/agenda/
git commit -m "feat(admin-events): agenda CRUD and DnD reordering

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 10: Attendance page

**Files:**

- Create: `src/routes/(app)/(admin)/events/[eventId]/attendance/+page.server.ts`
- Create: `src/routes/(app)/(admin)/events/[eventId]/attendance/+page.svelte`

- [ ] **Step 1: Write attendance server**

`src/routes/(app)/(admin)/events/[eventId]/attendance/+page.server.ts`:

```ts
import { getEventAttendance } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventAttendance({ client: api, query: { event_id: event.params.eventId } })
	);
	return { attendees: result.data?.items ?? [] };
};
```

- [ ] **Step 2: Write attendance UI**

`src/routes/(app)/(admin)/events/[eventId]/attendance/+page.svelte`:

```svelte
<script lang="ts">
	import dayjs from 'dayjs';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	const checkedIn = $derived(data.attendees.filter((a) => a.is_checked_in).length);
</script>

<div>
	<div class="mb-4 flex items-center gap-3">
		<span class="text-sm text-base-content/60">出席名单 ({data.attendees.length})</span>
		<span class="badge badge-ghost font-mono badge-sm">
			已签到 {checkedIn} / {data.attendees.length}
		</span>
	</div>

	{#if data.attendees.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无出席记录。</p>
			</div>
		</div>
	{:else}
		<div class="overflow-x-auto">
			<table class="table table-sm">
				<thead>
					<tr>
						<th>用户名</th>
						<th>报名时间</th>
						<th class="text-center">KYC</th>
						<th class="text-center">签到</th>
					</tr>
				</thead>
				<tbody>
					{#each data.attendees as a (a.user_id)}
						<tr>
							<td class="font-mono text-sm">{a.username ?? a.user_id}</td>
							<td class="font-mono text-xs text-base-content/50">
								{a.joined_at ? dayjs(a.joined_at).format('MM-DD HH:mm') : '—'}
							</td>
							<td class="text-center">
								{#if a.kyc_status === 'pass'}
									<span class="text-success">✓</span>
								{:else if a.kyc_status === 'fail'}
									<span class="text-error">✗</span>
								{:else}
									<span class="text-base-content/30">—</span>
								{/if}
							</td>
							<td class="text-center">
								{#if a.is_checked_in}
									<span class="text-success">✓</span>
								{:else}
									<span class="text-base-content/30">—</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
```

Note: field names (`username`, `joined_at`, `kyc_status`, `is_checked_in`, `user_id`) should be verified against the SDK type for `getEventAttendance`'s response items. Adjust to match the actual generated type.

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/events/\[eventId\]/attendance/
git commit -m "feat(admin-events): attendance read-only table

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 11: Stats page

**Files:**

- Create: `src/routes/(app)/(admin)/events/[eventId]/stats/+page.server.ts`
- Create: `src/routes/(app)/(admin)/events/[eventId]/stats/+page.svelte`

- [ ] **Step 1: Write stats server**

`src/routes/(app)/(admin)/events/[eventId]/stats/+page.server.ts`:

```ts
import { getEventStats } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventStats({ client: api, query: { event_id: event.params.eventId } })
	);
	return { stats: result.data! };
};
```

- [ ] **Step 2: Write stats UI**

`src/routes/(app)/(admin)/events/[eventId]/stats/+page.svelte`:

```svelte
<script lang="ts">
	import type { PageData } from './$types';
	const { data }: { data: PageData } = $props();
</script>

<div>
	<!-- Four stat cards: large monospaced numerals, inset gradient accent, no border on the card itself -->
	<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
		{#each [{ value: data.stats.join_count ?? 0, label: '已报名', color: 'text-primary', bg: 'from-primary/15 via-primary/5 to-transparent' }, { value: data.stats.kyc_pass_rate != null ? `${Math.round(data.stats.kyc_pass_rate * 100)}%` : '—', label: 'KYC 通过率', color: 'text-secondary', bg: 'from-secondary/15 via-secondary/5 to-transparent' }, { value: data.stats.checkin_count ?? 0, label: '已签到', color: 'text-warning', bg: 'from-warning/15 via-warning/5 to-transparent' }, { value: data.stats.agenda_submission_count ?? 0, label: '议程提交', color: 'text-accent', bg: 'from-accent/15 via-accent/5 to-transparent' }] as stat}
			<div
				class="relative overflow-hidden rounded-[--radius-box] border border-base-300/30 bg-base-100 px-6 py-8 text-center"
			>
				<!-- Diagonal gradient flood from top-left -->
				<div class="pointer-events-none absolute inset-0 bg-gradient-to-br {stat.bg}"></div>
				<div class="relative">
					<div class="font-mono text-5xl leading-none font-bold tabular-nums {stat.color}">
						{stat.value}
					</div>
					<div
						class="mt-3 font-mono text-[0.6rem] tracking-[0.22em] text-base-content/35 uppercase"
					>
						{stat.label}
					</div>
				</div>
			</div>
		{/each}
	</div>
	<p class="mt-4 text-center font-mono text-[0.62rem] tracking-wide text-base-content/25">
		最后更新：加载时 · 刷新页面获取最新数据
	</p>
</div>
```

Note: field names (`join_count`, `kyc_pass_rate`, `checkin_count`, `agenda_submission_count`) should be verified against the SDK type for `getEventStats`. Adjust as needed.

- [ ] **Step 3: Run pnpm check**

```bash
pnpm check
```

- [ ] **Step 4: Commit**

```bash
git add src/routes/\(app\)/\(admin\)/events/\[eventId\]/stats/
git commit -m "feat(admin-events): stats page with four stat cards

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 12: E2E tests

**Files:**

- Modify: `tests/e2e/helpers/fixtures.ts` — add `superAdminUser` fixture
- Create: `tests/e2e/admin-events.spec.ts`

- [ ] **Step 1: Add superAdminUser fixture**

In `tests/e2e/helpers/fixtures.ts`, change the type parameter and add the new fixture:

```ts
import { test as base, expect } from '@playwright/test';
import type { ServiceUserUserInfoData } from '$lib/api';
import { mock } from './mock';
import { loginAsMockUser } from './auth';

export const test = base.extend<{
	_autoResetMock: void;
	loggedInUser: ServiceUserUserInfoData;
	superAdminUser: ServiceUserUserInfoData;
}>({
	_autoResetMock: [
		// eslint-disable-next-line no-empty-pattern
		async ({}, use) => {
			await mock.clear();
			await use();
		},
		{ auto: true }
	],

	loggedInUser: async ({ page, _autoResetMock }, use) => {
		void _autoResetMock;
		const user = await loginAsMockUser(page);
		await use(user);
	},

	superAdminUser: async ({ page, _autoResetMock }, use) => {
		void _autoResetMock;
		const user = await loginAsMockUser(page, {
			user: { permission_level: 40, email: 'admin@test.local', username: 'superadmin' }
		});
		await use(user);
	}
});

export { expect };
```

- [ ] **Step 2: Write admin-events.spec.ts**

`tests/e2e/admin-events.spec.ts`:

```ts
import { test, expect } from './helpers/fixtures';
import { mock } from './helpers/mock';

// ─── Shared mock data ────────────────────────────────────────────────────────

const adminEvent = {
	event_id: 'adm1',
	name: '管理员测试活动',
	subtitle: '副标题',
	type: 'party',
	enable_kyc: false,
	is_joined: false,
	is_checked_in: false,
	start_time: '2026-06-01T09:00:00Z',
	end_time: '2026-06-02T18:00:00Z',
	owner: '1'
};

const adminEvent2 = {
	...adminEvent,
	event_id: 'adm2',
	name: '第二个活动',
	owner: 'other-user'
};

async function overrideEventList(items: (typeof adminEvent)[]) {
	await mock.override('GET', '/event/list', {
		status: 200,
		body: { status: 200, data: { items, total: items.length } }
	});
}

async function overrideEventInfo(ev = adminEvent) {
	await mock.override('GET', '/event/info', {
		status: 200,
		body: { status: 200, data: ev }
	});
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test('permission gate blocks Lv10 user', async ({ page, loggedInUser }) => {
	void loggedInUser; // Lv10 by default
	await page.goto('/app/admin/events');
	await page.waitForLoadState('networkidle');
	// Expect 403 error page
	await expect(page.getByText(/权限不足/)).toBeVisible();
});

test('admin list shows events for Lv30 user', async ({ page, loggedInUser }) => {
	// Override user to Lv30
	await mock.override('GET', '/user/info', {
		status: 200,
		body: { status: 200, data: { ...loggedInUser, permission_level: 30 } }
	});
	await overrideEventList([adminEvent]);
	await page.goto('/app/admin/events');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('管理员测试活动')).toBeVisible();
	await expect(page.getByRole('link', { name: '新建活动' })).toBeVisible();
});

test('Lv40 admin sees all events', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventList([adminEvent, adminEvent2]);
	await page.goto('/app/admin/events');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('管理员测试活动')).toBeVisible();
	await expect(page.getByText('第二个活动')).toBeVisible();
});

test('create event redirects to edit page', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await mock.override('POST', '/event/create', {
		status: 200,
		body: { status: 200, data: { event_id: 'new1' } }
	});
	await overrideEventInfo({ ...adminEvent, event_id: 'new1' });
	await page.goto('/app/admin/events/new');
	await page.waitForLoadState('networkidle');
	await page.getByLabel(/活动名称/).fill('新活动');
	await page.getByLabel(/副标题/).fill('副标题');
	// Set start/end via datetime-local inputs
	await page.locator('input[name="start_time"]').fill('2026-06-01T09:00');
	await page.locator('input[name="end_time"]').fill('2026-06-02T18:00');
	await page.locator('select[name="type"]').selectOption('party');
	await page.getByRole('button', { name: '保存' }).click();
	await page.waitForURL('**/admin/events/new1');
	await expect(page.getByText('管理员测试活动')).toBeVisible();
});

test('edit event saves successfully', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await mock.override('PATCH', '/event/update', {
		status: 200,
		body: { status: 200 }
	});
	await page.goto('/app/admin/events/adm1');
	await page.waitForLoadState('networkidle');
	// Form should be pre-populated
	await expect(page.locator('input[name="name"]')).toHaveValue('管理员测试活动');
	// Change name and save
	await page.locator('input[name="name"]').fill('已修改名称');
	await page.getByRole('button', { name: '保存' }).click();
	await page.waitForLoadState('networkidle');
	// No error alert means success
	await expect(page.getByRole('alert')).not.toBeVisible();
});

test('delete event redirects to list', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await mock.override('DELETE', '/event/delete', {
		status: 200,
		body: { status: 200 }
	});
	await overrideEventList([]);
	await page.goto('/app/admin/events/adm1');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: '删除活动' }).click();
	// Confirm in bits-ui dialog
	await page.getByRole('button', { name: '确认删除' }).click();
	await page.waitForURL('**/admin/events');
});

test('agenda tab lists items', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await mock.override('GET', '/agenda/list', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: [
					{ agenda_id: 'ag1', title: '开幕式', is_published: true },
					{ agenda_id: 'ag2', title: '主题演讲', is_published: false }
				]
			}
		}
	});
	await page.goto('/app/admin/events/adm1/agenda');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('开幕式')).toBeVisible();
	await expect(page.getByText('主题演讲')).toBeVisible();
});

test('agenda create adds new item', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await mock.override('GET', '/agenda/list', {
		status: 200,
		body: { status: 200, data: { items: [] } }
	});
	await mock.override('POST', '/agenda/submit', {
		status: 200,
		body: { status: 200, data: { agenda_id: 'agNew' } }
	});
	// After create, list returns the new item
	await page.goto('/app/admin/events/adm1/agenda');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: '新增' }).click();
	await page.locator('input[name="title"]').first().fill('新议程');
	await mock.override('GET', '/agenda/list', {
		status: 200,
		body: {
			status: 200,
			data: { items: [{ agenda_id: 'agNew', title: '新议程', is_published: false }] }
		}
	});
	await page.getByRole('button', { name: '保存' }).click();
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('新议程')).toBeVisible();
});

test('agenda edit updates item title', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await mock.override('GET', '/agenda/list', {
		status: 200,
		body: {
			status: 200,
			data: { items: [{ agenda_id: 'ag1', title: '开幕式', is_published: true }] }
		}
	});
	await mock.override('PATCH', '/agenda/update', { status: 200, body: { status: 200 } });
	await page.goto('/app/admin/events/adm1/agenda');
	await page.waitForLoadState('networkidle');
	await page.locator('button[aria-label="编辑"]').first().click();
	await page.locator('input[name="title"]').last().fill('已修改标题');
	await mock.override('GET', '/agenda/list', {
		status: 200,
		body: {
			status: 200,
			data: { items: [{ agenda_id: 'ag1', title: '已修改标题', is_published: true }] }
		}
	});
	await page.getByRole('button', { name: '保存' }).last().click();
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('已修改标题')).toBeVisible();
});

test('attendance tab shows table rows', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await mock.override('GET', '/event/attendance', {
		status: 200,
		body: {
			status: 200,
			data: {
				items: [
					{
						user_id: 'u1',
						username: 'alice',
						joined_at: '2026-05-01T10:00:00Z',
						kyc_status: 'pass',
						is_checked_in: true
					},
					{
						user_id: 'u2',
						username: 'bob',
						joined_at: '2026-05-02T09:00:00Z',
						kyc_status: 'fail',
						is_checked_in: false
					}
				]
			}
		}
	});
	await page.goto('/app/admin/events/adm1/attendance');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('alice')).toBeVisible();
	await expect(page.getByText('bob')).toBeVisible();
});

test('stats tab shows four stat cards', async ({ page, superAdminUser }) => {
	void superAdminUser;
	await overrideEventInfo();
	await mock.override('GET', '/event/stats', {
		status: 200,
		body: {
			status: 200,
			data: { join_count: 142, kyc_pass_rate: 0.87, checkin_count: 98, agenda_submission_count: 24 }
		}
	});
	await page.goto('/app/admin/events/adm1/stats');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('142')).toBeVisible();
	await expect(page.getByText('87%')).toBeVisible();
	await expect(page.getByText('98')).toBeVisible();
	await expect(page.getByText('24')).toBeVisible();
});
```

- [ ] **Step 3: Run E2E tests**

```bash
pnpm test:e2e tests/e2e/admin-events.spec.ts
```

Expected: 12 tests pass. If any fail, check:

- API path mismatches (e.g. `/event/create` vs `/events/create`) — inspect mock-server logs
- Selector mismatches — use `page.pause()` to inspect live DOM
- Missing mock overrides — look for `mock: no override for ...` in test output

- [ ] **Step 4: Commit**

```bash
git add tests/e2e/helpers/fixtures.ts tests/e2e/admin-events.spec.ts
git commit -m "test(admin-events): 12 E2E tests covering all admin flows

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 13: Final checks and overview update

**Files:**

- Modify: `docs/superpowers/overview.md`

- [ ] **Step 1: Run full check and lint**

```bash
pnpm check && pnpm lint:fix
```

Fix any remaining type errors or lint warnings. If `pnpm lint:fix` changes files, stage them before the next commit.

- [ ] **Step 2: Run all tests**

```bash
pnpm test
```

Expected: all unit tests pass, all E2E tests pass (including pre-existing auth, profile, events suites).

- [ ] **Step 3: Update overview.md**

In `docs/superpowers/overview.md`, update the M4 row from:

```markdown
| 4 | Admin events | ⏳ pending | — | — | — |
```

to:

```markdown
| 4 | Admin events | ✅ shipped | [2026-04-15-admin-events-design.md](specs/2026-04-15-admin-events-design.md) | [2026-04-15-admin-events.md](plans/2026-04-15-admin-events.md) | `main` |
```

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers/overview.md
git commit -m "docs: flip M4 admin events to shipped in overview

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```
