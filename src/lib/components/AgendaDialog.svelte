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
			$form.title = item.name ?? '';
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
					<div role="alert" class="alert alert-soft text-sm alert-error">{$errors._errors[0]}</div>
				{/if}

				{#if mode === 'edit' && item}
					<input type="hidden" name="agenda_id" value={item.agenda_id} />
				{/if}

				<div class="flex flex-col gap-1">
					<label for="agenda-name" class="text-sm font-medium">名称</label>
					<label class="input w-full {$errors.title ? 'input-error' : ''}">
						<input
							id="agenda-name"
							name="title"
							type="text"
							placeholder="议程标题"
							maxlength="255"
							bind:value={$form.title}
						/>
					</label>
					{#if $errors.title}
						<p class="text-xs text-error">{$errors.title}</p>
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
						<label for="agenda-estimated-time" class="text-sm font-medium">预计时间（分钟）</label>
						<input
							id="agenda-estimated-time"
							name="estimatedTime"
							type="number"
							min="1"
							max="999"
							placeholder="30"
							required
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
