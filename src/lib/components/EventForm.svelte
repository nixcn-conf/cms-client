<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { Dialog } from 'bits-ui';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import MarkdownEditor from './MarkdownEditor.svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { EventFormData } from '$lib/schemas/events';
	import { toLocalDatetimeStr } from '$lib/utils/time';

	let {
		form: formData,
		action,
		isEdit = false,
		userLevel = 30,
		rawStartTime = '',
		rawEndTime = ''
	}: {
		form: SuperValidated<EventFormData>;
		/** SvelteKit form action — e.g. '?/create' or '?/update' */
		action: string;
		isEdit?: boolean;
		userLevel?: number;
		rawStartTime?: string;
		rawEndTime?: string;
	} = $props();

	let saved = $state(false);

	// Navigate after the toast has been visible for 1.5 s.
	// Using $effect keeps goto() out of the superforms callback, avoiding the
	// svelte/no-navigation-without-resolve lint rule (which doesn't apply here
	// but fires as a false-positive on goto calls inside form callbacks).
	$effect(() => {
		if (!saved) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		const timer = setTimeout(() => void goto(`${base}/admin/events`), 1500);
		return () => clearTimeout(timer);
	});

	const { form, errors, enhance, submitting } = untrack(() =>
		superForm(formData, {
			dataType: 'form',
			resetForm: false,
			onUpdated: ({ form: f }) => {
				if (isEdit && f.valid) saved = true;
			},
			onSubmit: ({ formData: fd }) => {
				for (const field of ['start_time', 'end_time']) {
					const val = fd.get(field);
					if (typeof val === 'string' && val) {
						fd.set(field, new Date(val).toISOString());
					}
				}
			}
		})
	);

	$effect(() => {
		if (rawStartTime) $form.start_time = toLocalDatetimeStr(rawStartTime);
		if (rawEndTime) $form.end_time = toLocalDatetimeStr(rawEndTime);
	});

	// Separate $state for markdown fields so MarkdownEditor can bind:value.
	// The textarea inside MarkdownEditor carries name="description"/name="attendanceGuide"
	// so FormData on submit always reflects the current text — no hidden input needed.
	let description = $state($form.description ?? '');
	let attendanceGuide = $state($form.attendanceGuide ?? '');
	let deleteOpen = $state(false);
</script>

<form method="POST" {action} use:enhance class="flex flex-col gap-4">
	{#if $errors._errors?.[0]}
		<div class="alert alert-soft alert-error">
			<span>{$errors._errors[0]}</span>
		</div>
	{/if}

	<!-- 基本信息 -->
	<fieldset class="fieldset rounded-box border border-base-300/40 bg-base-100 p-4">
		<legend class="fieldset-legend">基本信息</legend>

		<label class="form-control w-full">
			<div class="label"><span class="label-text">活动名称 *</span></div>
			<input
				name="name"
				class="input-bordered input w-full {$errors.name ? 'input-error' : ''}"
				bind:value={$form.name}
				placeholder="活动名称"
			/>
			{#if $errors.name}<span class="fieldset-label text-error">{$errors.name[0]}</span>{/if}
		</label>

		<label class="form-control w-full">
			<div class="label"><span class="label-text">副标题 *</span></div>
			<input
				name="subtitle"
				class="input-bordered input w-full {$errors.subtitle ? 'input-error' : ''}"
				bind:value={$form.subtitle}
				placeholder="副标题"
			/>
			{#if $errors.subtitle}<span class="fieldset-label text-error">{$errors.subtitle[0]}</span
				>{/if}
		</label>

		<div class="grid grid-cols-2 gap-4">
			<label class="form-control w-full">
				<div class="label"><span class="label-text">开始时间 *</span></div>
				<input
					type="datetime-local"
					name="start_time"
					class="input-bordered input w-full {$errors.start_time ? 'input-error' : ''}"
					bind:value={$form.start_time as string}
				/>
				{#if $errors.start_time}<span class="fieldset-label text-error"
						>{$errors.start_time[0]}</span
					>{/if}
			</label>
			<label class="form-control w-full">
				<div class="label"><span class="label-text">结束时间 *</span></div>
				<input
					type="datetime-local"
					name="end_time"
					class="input-bordered input w-full {$errors.end_time ? 'input-error' : ''}"
					bind:value={$form.end_time as string}
				/>
				{#if $errors.end_time}<span class="fieldset-label text-error">{$errors.end_time[0]}</span
					>{/if}
			</label>
		</div>

		<div class="grid grid-cols-2 gap-4">
			<label class="form-control w-full">
				<div class="label"><span class="label-text">名额上限（留空为不限）</span></div>
				<input
					type="number"
					name="quota"
					class="input-bordered input w-full"
					bind:value={$form.quota}
					min="1"
					placeholder="不限"
				/>
			</label>
			<label class="form-control w-full">
				<div class="label"><span class="label-text">类型</span></div>
				<select
					name="type"
					class="select-bordered select w-full"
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
	<fieldset class="fieldset rounded-box border border-base-300/40 bg-base-100 p-4">
		<legend class="fieldset-legend">设置</legend>
		<label class="form-control w-full">
			<div class="label"><span class="label-text">封面图 URL</span></div>
			<input
				name="thumbnail"
				class="input-bordered input w-full {$errors.thumbnail ? 'input-error' : ''}"
				bind:value={$form.thumbnail}
				placeholder="https://..."
			/>
			{#if $errors.thumbnail}<span class="fieldset-label text-error">{$errors.thumbnail[0]}</span
				>{/if}
		</label>
		<div class="mt-3 flex gap-6">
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
	<fieldset class="fieldset rounded-box border border-base-300/40 bg-base-100 p-4">
		<legend class="fieldset-legend">内容</legend>
		<div class="form-control w-full">
			<div class="label"><span class="label-text">活动描述</span></div>
			<MarkdownEditor name="description" bind:value={description} />
		</div>
		<div class="form-control mt-4 w-full">
			<div class="label"><span class="label-text">参会指南（仅已报名用户可见）</span></div>
			<MarkdownEditor name="attendanceGuide" bind:value={attendanceGuide} />
		</div>
	</fieldset>

	<!-- Actions -->
	<div class="flex items-center gap-3 pt-2">
		<button type="submit" class="btn flex-1 btn-primary" disabled={$submitting}>
			{#if $submitting}<span class="loading loading-sm loading-spinner"></span>{/if}
			保存
		</button>
		{#if isEdit}
			<Dialog.Root bind:open={deleteOpen}>
				<Dialog.Trigger type="button" class="btn btn-outline btn-error">删除活动</Dialog.Trigger>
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

{#if saved}
	<div class="toast toast-end toast-top z-50">
		<div class="alert alert-success">
			<span>保存成功</span>
		</div>
	</div>
{/if}
