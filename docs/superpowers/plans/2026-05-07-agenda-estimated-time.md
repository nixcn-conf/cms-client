# Agenda Estimated Time Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a required "Estimated Time (minutes)" number field to the agenda submit form that appends `预计时间：X 分钟` to the description before Base64-encoding it for the backend.

**Architecture:** A new `agendaSubmitSchema` (extending `agendaItemSchema`) carries `estimatedTime`. The single `agendaForm` in the page `load` function switches to this wider schema. The `submitAgenda` action validates against it and concatenates the value onto the description. Edit mode is untouched.

**Tech Stack:** SvelteKit, sveltekit-superforms, Zod, Svelte 5 runes, DaisyUI 5

---

## File Map

| File                                                | Change                                                                      |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| `src/lib/schemas/agenda.ts`                         | Add `agendaSubmitSchema` + `AgendaSubmitFormData` export                    |
| `src/routes/(app)/events/[eventId]/+page.server.ts` | Import new types; add `submitSchema` cast; update `load` and `submitAgenda` |
| `src/lib/components/AgendaMyList.svelte`            | Widen `formData` prop type                                                  |
| `src/lib/components/AgendaDialog.svelte`            | Widen `formData` prop type; add field in submit mode                        |

---

### Task 1: Add `agendaSubmitSchema` to the schema file

**Files:**

- Modify: `src/lib/schemas/agenda.ts`

- [ ] **Step 1: Add the submit schema and its type**

  In `src/lib/schemas/agenda.ts`, insert after the `AgendaItemFormData` type export (line 17):

  ```ts
  export const agendaSubmitSchema = agendaItemSchema.extend({
  	estimatedTime: z.coerce.number().int().min(1, '请填写预计时间').max(999, '时间最多 999 分钟')
  });

  export type AgendaSubmitFormData = z.infer<typeof agendaSubmitSchema>;
  ```

  The full file should now look like:

  ```ts
  import { z } from 'zod';

  // Submit/Update form: name + description
  // description is required — backend stores it as base64 markdown for both
  // postAgendaSubmit and patchAgendaUpdate.
  export const agendaItemSchema = z.object({
  	name: z.string().min(1, '请填写名称').max(255, '名称最多 255 字'),
  	description: z.string().min(1, '请填写描述')
  });

  export type AgendaItemFormData = z.infer<typeof agendaItemSchema>;

  export const agendaSubmitSchema = agendaItemSchema.extend({
  	estimatedTime: z.coerce.number().int().min(1, '请填写预计时间').max(999, '时间最多 999 分钟')
  });

  export type AgendaSubmitFormData = z.infer<typeof agendaSubmitSchema>;

  // Schedule form: set start/end time on an approved agenda item
  export const agendaScheduleSchema = z.object({
  	start_time: z.string().min(1, '请填写开始时间'),
  	end_time: z.string().min(1, '请填写结束时间')
  });

  export type AgendaScheduleFormData = z.infer<typeof agendaScheduleSchema>;

  // Approve form: set start/end time as part of the approval action
  export const agendaApproveSchema = z.object({
  	start_time: z.string().min(1, '请填写开始时间'),
  	end_time: z.string().min(1, '请填写结束时间')
  });

  export type AgendaApproveFormData = z.infer<typeof agendaApproveSchema>;

  /**
   * Validates that an agenda slot falls within the event's time bounds and that
   * end is after start. Returns an error message string on failure, null on success.
   *
   * `startTime` / `endTime` are datetime-local strings ("YYYY-MM-DDTHH:mm").
   * `evStart` / `evEnd` are ISO 8601 strings from the API.
   * Both sides are compared as UTC milliseconds — timezone-safe.
   */
  export function validateAgendaTimeRange(
  	startTime: string,
  	endTime: string,
  	evStart: string,
  	evEnd: string
  ): string | null {
  	const start = new Date(startTime);
  	const end = new Date(endTime);
  	const evStartDate = new Date(evStart);
  	const evEndDate = new Date(evEnd);
  	if (start < evStartDate) return '开始时间不能早于活动开始时间';
  	if (end > evEndDate) return '结束时间不能晚于活动结束时间';
  	if (start >= end) return '结束时间必须晚于开始时间';
  	return null;
  }
  ```

- [ ] **Step 2: Run type check**

  ```bash
  pnpm check
  ```

  Expected: no errors.

- [ ] **Step 3: Commit**

  ```bash
  git add src/lib/schemas/agenda.ts
  git commit -m "feat: add agendaSubmitSchema with estimatedTime field"
  ```

---

### Task 2: Update the page server to use `agendaSubmitSchema`

**Files:**

- Modify: `src/routes/(app)/events/[eventId]/+page.server.ts`

- [ ] **Step 1: Update imports**

  Replace the existing agenda schema imports (lines 18–19):

  ```ts
  import { agendaItemSchema } from '$lib/schemas/agenda';
  import type { AgendaItemFormData } from '$lib/schemas/agenda';
  ```

  With:

  ```ts
  import { agendaItemSchema, agendaSubmitSchema } from '$lib/schemas/agenda';
  import type { AgendaItemFormData, AgendaSubmitFormData } from '$lib/schemas/agenda';
  ```

- [ ] **Step 2: Add the `submitSchema` cast**

  After line 26 (the existing `itemSchema` cast):

  ```ts
  // sveltekit-superforms ZodObjectType constraint doesn't accept typed ZodObject directly
  // in strict mode — cast required, same pattern as other pages in this project.
  const itemSchema = agendaItemSchema as unknown as ZodObjectType;
  ```

  Add:

  ```ts
  const submitSchema = agendaSubmitSchema as unknown as ZodObjectType;
  ```

- [ ] **Step 3: Update `load` to initialise `agendaForm` with `submitSchema`**

  Find line 91 in the `load` function:

  ```ts
  const agendaForm = (await superValidate(zod(itemSchema))) as SuperValidated<AgendaItemFormData>;
  ```

  Replace with:

  ```ts
  const agendaForm = (await superValidate(
  	zod(submitSchema)
  )) as SuperValidated<AgendaSubmitFormData>;
  ```

- [ ] **Step 4: Update `submitAgenda` action to validate and concatenate**

  Find the `submitAgenda` action (starting around line 145). Replace the validation and description handling:

  Current code (lines 146–149):

  ```ts
  const raw = await event.request.formData();
  const form = await superValidate(raw, zod(itemSchema));
  if (!form.valid) return fail(400, { form });
  const fd = form.data as unknown as AgendaItemFormData;
  ```

  Replace with:

  ```ts
  const raw = await event.request.formData();
  const form = await superValidate(raw, zod(submitSchema));
  if (!form.valid) return fail(400, { form });
  const fd = form.data as unknown as AgendaSubmitFormData;
  ```

  Then find the `postAgendaSubmit` call body (around line 178–186):

  ```ts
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
  ```

  Replace with:

  ```ts
  const fullDescription = `${fd.description}\n\n预计时间：${fd.estimatedTime} 分钟`;
  const result = await callSdk(() =>
  	postAgendaSubmit({
  		client: api,
  		body: {
  			event_id: eventId,
  			name: fd.name,
  			description: Buffer.from(fullDescription).toString('base64')
  		}
  	})
  );
  ```

- [ ] **Step 5: Run type check**

  ```bash
  pnpm check
  ```

  Expected: no errors.

- [ ] **Step 6: Commit**

  ```bash
  git add src/routes/\(app\)/events/\[eventId\]/+page.server.ts
  git commit -m "feat: use agendaSubmitSchema in submitAgenda action; append estimated time to description"
  ```

---

### Task 3: Update component prop types and add the UI field

**Files:**

- Modify: `src/lib/components/AgendaMyList.svelte`
- Modify: `src/lib/components/AgendaDialog.svelte`

- [ ] **Step 1: Update `AgendaMyList.svelte` prop type**

  In `src/lib/components/AgendaMyList.svelte`, replace the import and prop type.

  Replace line 6:

  ```ts
  import type { AgendaItemFormData } from '$lib/schemas/agenda';
  ```

  With:

  ```ts
  import type { AgendaSubmitFormData } from '$lib/schemas/agenda';
  ```

  Replace in the props destructuring (line 18):

  ```ts
  formData: SuperValidated<AgendaItemFormData>;
  ```

  With:

  ```ts
  formData: SuperValidated<AgendaSubmitFormData>;
  ```

- [ ] **Step 2: Update `AgendaDialog.svelte` prop type and add the field**

  In `src/lib/components/AgendaDialog.svelte`:

  **2a.** Replace the schema import on line 8:

  ```ts
  import type { AgendaItemFormData } from '$lib/schemas/agenda';
  ```

  With:

  ```ts
  import type { AgendaSubmitFormData } from '$lib/schemas/agenda';
  ```

  **2b.** Replace the `formData` prop type in the `$props()` destructuring (line 20):

  ```ts
  formData: SuperValidated<AgendaItemFormData>;
  ```

  With:

  ```ts
  formData: SuperValidated<AgendaSubmitFormData>;
  ```

  **2c.** Add the estimated time field block after the description `</div>` (after line 106) and before the action buttons `<div>` (line 108):

  ```svelte
  {#if mode === 'submit'}
  	<div class="flex flex-col gap-1">
  		<label for="agenda-estimated-time" class="text-sm font-medium">预计时间（分钟）</label>
  		<input
  			id="agenda-estimated-time"
  			name="estimatedTime"
  			type="number"
  			min="1"
  			max="999"
  			class="input w-full {$errors.estimatedTime ? 'input-error' : ''}"
  			bind:value={$form.estimatedTime}
  		/>
  		{#if $errors.estimatedTime}
  			<p class="text-xs text-error">{$errors.estimatedTime}</p>
  		{/if}
  	</div>
  {/if}
  ```

  The complete `AgendaDialog.svelte` after changes:

  ```svelte
  <script lang="ts">
  	import { Dialog } from 'bits-ui';
  	import { base } from '$app/paths';
  	import { invalidateAll } from '$app/navigation';
  	import { superForm } from 'sveltekit-superforms';
  	import type { SuperValidated } from 'sveltekit-superforms';
  	import { untrack, type Snippet } from 'svelte';
  	import type { AgendaSubmitFormData } from '$lib/schemas/agenda';
  	import type { DataAgenda } from '$lib/api';

  	let {
  		mode,
  		eventId,
  		formData,
  		item,
  		children
  	}: {
  		mode: 'submit' | 'edit';
  		eventId: string;
  		formData: SuperValidated<AgendaSubmitFormData>;
  		item?: DataAgenda;
  		children: Snippet;
  	} = $props();

  	let open = $state(false);

  	const { form, errors, enhance, submitting, reset } = untrack(() =>
  		superForm(formData, {
  			dataType: 'form',
  			onResult: ({ result }) => {
  				if (result.type === 'success') {
  					open = false;
  					reset();
  					invalidateAll();
  				}
  			}
  		})
  	);

  	$effect(() => {
  		if (open && mode === 'edit' && item) {
  			$form.name = item.name ?? '';
  			$form.description = item.description ?? '';
  		} else if (!open) {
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

  				<div class="flex flex-col gap-1">
  					<label for="agenda-description" class="text-sm font-medium">描述</label>
  					<textarea
  						id="agenda-description"
  						name="description"
  						class="textarea w-full {$errors.description ? 'textarea-error' : ''}"
  						placeholder="简短描述"
  						rows="4"
  						bind:value={$form.description}
  					></textarea>
  					{#if $errors.description}
  						<p class="text-xs text-error">{$errors.description}</p>
  					{/if}
  				</div>

  				{#if mode === 'submit'}
  					<div class="flex flex-col gap-1">
  						<label for="agenda-estimated-time" class="text-sm font-medium">预计时间（分钟）</label
  						>
  						<input
  							id="agenda-estimated-time"
  							name="estimatedTime"
  							type="number"
  							min="1"
  							max="999"
  							class="input w-full {$errors.estimatedTime ? 'input-error' : ''}"
  							bind:value={$form.estimatedTime}
  						/>
  						{#if $errors.estimatedTime}
  							<p class="text-xs text-error">{$errors.estimatedTime}</p>
  						{/if}
  					</div>
  				{/if}

  				<div class="mt-2 flex justify-end gap-2">
  					<Dialog.Close type="button" class="btn btn-ghost">取消</Dialog.Close>
  					<button type="submit" class="btn btn-primary" disabled={$submitting}>
  						{#if $submitting}<span class="loading loading-sm loading-spinner"></span>{/if}
  						{mode === 'submit' ? '提交' : '保存'}
  					</button>
  				</div>
  			</form>
  		</Dialog.Content>
  	</Dialog.Portal>
  </Dialog.Root>
  ```

- [ ] **Step 3: Run type check and lint**

  ```bash
  pnpm check
  ```

  Expected: no errors.

  ```bash
  pnpm lint:fix
  ```

  Expected: no errors or only auto-fixed formatting.

- [ ] **Step 4: Commit**

  ```bash
  git add src/lib/components/AgendaMyList.svelte src/lib/components/AgendaDialog.svelte
  git commit -m "feat: add estimated time input to agenda submit dialog"
  ```
