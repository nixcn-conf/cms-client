<script lang="ts">
	import { untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import dayjs from '$lib/dayjs';
	import { superForm } from 'sveltekit-superforms';
	import { Dialog } from 'bits-ui';
	import { Pencil, X, Clock, Check } from '@lucide/svelte';
	import type { PageData } from './$types';
	import type { ServiceAgendaAgendaListItem } from '$lib/api';
	import { validateAgendaTimeRange } from '$lib/schemas/agenda';
	import { toLocalDatetimeStr } from '$lib/utils/time';

	let { data }: { data: PageData } = $props();

	let activeTab = $state<'pending' | 'approved' | 'rejected'>('pending');

	const pendingItems = $derived(data.items.filter((i) => i.status === 'pending'));
	const approvedItems = $derived(
		data.items
			.filter((i) => i.status === 'approved')
			.sort((a, b) => {
				if (!a.start_time || a.start_time.startsWith('0001')) return 1;
				if (!b.start_time || b.start_time.startsWith('0001')) return -1;
				return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
			})
	);
	const rejectedItems = $derived(data.items.filter((i) => i.status === 'rejected'));

	let editOpen = $state(false);
	let scheduleOpen = $state(false);
	let approveOpen = $state(false);
	let editingItem = $state<ServiceAgendaAgendaListItem | null>(null);

	const {
		form: approveForm,
		errors: approveErrors,
		enhance: approveEnhance,
		submitting: approveSubmitting
	} = untrack(() =>
		superForm(data.approveForm, {
			dataType: 'form',
			onSubmit: ({ formData }) => {
				for (const field of ['start_time', 'end_time']) {
					const val = formData.get(field);
					if (typeof val === 'string' && val) {
						formData.set(field, new Date(val).toISOString());
					}
				}
			},
			onResult: ({ result }) => {
				if (result.type === 'success') {
					approveOpen = false;
					invalidateAll();
				}
			}
		})
	);

	const {
		form: updateForm,
		errors: updateErrors,
		enhance: updateEnhance,
		submitting: updateSubmitting
	} = untrack(() =>
		superForm(data.updateForm, {
			dataType: 'form',
			onResult: ({ result }) => {
				if (result.type === 'success') {
					editOpen = false;
					invalidateAll();
				}
			}
		})
	);

	const {
		form: scheduleForm,
		errors: scheduleErrors,
		enhance: scheduleEnhance,
		submitting: scheduleSubmitting
	} = untrack(() =>
		superForm(data.scheduleForm, {
			dataType: 'form',
			onSubmit: ({ formData }) => {
				for (const field of ['start_time', 'end_time']) {
					const val = formData.get(field);
					if (typeof val === 'string' && val) {
						formData.set(field, new Date(val).toISOString());
					}
				}
			},
			onResult: ({ result }) => {
				if (result.type === 'success') {
					scheduleOpen = false;
					invalidateAll();
				}
			}
		})
	);

	function openEdit(item: ServiceAgendaAgendaListItem) {
		editingItem = item;
		$updateForm.name = item.name ?? '';
		$updateForm.description = item.description ?? '';
		editOpen = true;
	}

	function openSchedule(item: ServiceAgendaAgendaListItem) {
		editingItem = item;
		// Pre-fill existing times if present; datetime-local expects "YYYY-MM-DDTHH:mm" in local time
		$scheduleForm.start_time = item.start_time ? toLocalDatetimeStr(item.start_time) : '';
		$scheduleForm.end_time = item.end_time ? toLocalDatetimeStr(item.end_time) : '';
		scheduleOpen = true;
	}

	function openApprove(item: ServiceAgendaAgendaListItem) {
		editingItem = item;
		$approveForm.start_time = '';
		$approveForm.end_time = '';
		approveOpen = true;
	}

	// Client-side event-range validation for the approve dialog.
	// Server re-checks on submit; this gives immediate feedback while typing.
	const approveRangeError = $derived(
		$approveForm.start_time && $approveForm.end_time
			? validateAgendaTimeRange(
					$approveForm.start_time as string,
					$approveForm.end_time as string,
					data.ev.start_time,
					data.ev.end_time
				)
			: null
	);

	// Client-side event-range validation for the reschedule dialog.
	const scheduleRangeError = $derived(
		$scheduleForm.start_time && $scheduleForm.end_time
			? validateAgendaTimeRange(
					$scheduleForm.start_time as string,
					$scheduleForm.end_time as string,
					data.ev.start_time,
					data.ev.end_time
				)
			: null
	);
</script>

<!-- Sub-tab bar: 待审核 / 已安排 / 已拒绝 -->
<div role="tablist" class="tabs-border mb-4 tabs">
	<button
		role="tab"
		class="tab font-mono text-[0.78rem] tracking-wide
      {activeTab === 'pending' ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
		onclick={() => (activeTab = 'pending')}
	>
		待审核 ({pendingItems.length})
	</button>
	<button
		role="tab"
		class="tab font-mono text-[0.78rem] tracking-wide
      {activeTab === 'approved' ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
		onclick={() => (activeTab = 'approved')}
	>
		已安排 ({approvedItems.length})
	</button>
	<button
		role="tab"
		class="tab font-mono text-[0.78rem] tracking-wide
      {activeTab === 'rejected' ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
		onclick={() => (activeTab = 'rejected')}
	>
		已拒绝 ({rejectedItems.length})
	</button>
</div>

<!-- ── PENDING TAB ─────────────────────────────────── -->
{#if activeTab === 'pending'}
	{#if pendingItems.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无待审核议程。</p>
			</div>
		</div>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each pendingItems as item (item.agenda_id)}
				<li class="card bg-base-100 card-border">
					<div class="card-body flex-row items-center gap-3 py-3">
						<div class="min-w-0 flex-1">
							<p class="font-medium">{item.name}</p>
							{#if item.user_profile}
								<p class="text-xs text-base-content/50">
									提交者：<a
										href={resolve(`/profile/${item.user_profile.user_id}` as '/')}
										class="font-medium hover:text-primary"
										>{item.user_profile.nickname ?? item.user_profile.username}</a
									>
								</p>
							{/if}
						</div>
						<span class="badge badge-ghost badge-sm">待审核</span>
						<button
							type="button"
							class="btn text-success btn-ghost btn-xs"
							onclick={() => openApprove(item)}
							aria-label="审核通过"
						>
							<Check class="size-3.5" />通过
						</button>
						<button
							type="button"
							class="btn btn-ghost btn-xs"
							onclick={() => openEdit(item)}
							aria-label="编辑"
						>
							<Pencil class="size-3.5" />
						</button>
						<form method="POST" action="?/reject">
							<input type="hidden" name="agenda_id" value={item.agenda_id} />
							<button
								type="submit"
								class="btn text-error btn-ghost btn-xs"
								aria-label="拒绝"
								onclick={(e) => {
									if (!confirm('确认拒绝此议程？')) e.preventDefault();
								}}
							>
								<X class="size-3.5" />
							</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<!-- ── APPROVED TAB ────────────────────────────────── -->
{#if activeTab === 'approved'}
	{#if approvedItems.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无已安排议程。</p>
			</div>
		</div>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each approvedItems as item (item.agenda_id)}
				<li class="card bg-base-100 card-border">
					<div class="card-body flex-row items-center gap-3 py-3">
						<div class="min-w-0 flex-1">
							<p class="font-medium">{item.name}</p>
							{#if item.user_profile}
								<p class="text-xs text-base-content/50">
									提交者：<a
										href={resolve(`/profile/${item.user_profile.user_id}` as '/')}
										class="font-medium hover:text-primary"
										>{item.user_profile.nickname ?? item.user_profile.username}</a
									>
								</p>
							{/if}
							{#if item.status === 'approved' && item.start_time && !item.start_time.startsWith('0001')}
								<p class="font-mono text-xs text-base-content/40">
									{dayjs(item.start_time).format('MM-DD HH:mm')} —
									{item.end_time ? dayjs(item.end_time).format('HH:mm') : '?'}
								</p>
							{/if}
						</div>
						<span class="badge badge-soft badge-sm badge-success">已通过</span>
						<button
							type="button"
							class="btn btn-ghost btn-xs"
							onclick={() => openSchedule(item)}
							aria-label="调整时间"
						>
							<Clock class="size-3.5" />
						</button>
						<button
							type="button"
							class="btn btn-ghost btn-xs"
							onclick={() => openEdit(item)}
							aria-label="编辑"
						>
							<Pencil class="size-3.5" />
						</button>
						<form method="POST" action="?/reject">
							<input type="hidden" name="agenda_id" value={item.agenda_id} />
							<button
								type="submit"
								class="btn text-error btn-ghost btn-xs"
								aria-label="移除"
								onclick={(e) => {
									if (!confirm('确认移除此议程？（状态将置为已拒绝）')) e.preventDefault();
								}}
							>
								<X class="size-3.5" />
							</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<!-- ── REJECTED TAB ────────────────────────────────── -->
{#if activeTab === 'rejected'}
	{#if rejectedItems.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无已拒绝议程。</p>
			</div>
		</div>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each rejectedItems as item (item.agenda_id)}
				<li class="card bg-base-100 card-border">
					<div class="card-body flex-row items-center gap-3 py-3">
						<div class="min-w-0 flex-1">
							<p class="font-medium">{item.name}</p>
							{#if item.user_profile}
								<p class="text-xs text-base-content/50">
									提交者：<a
										href={resolve(`/profile/${item.user_profile.user_id}` as '/')}
										class="font-medium hover:text-primary"
										>{item.user_profile.nickname ?? item.user_profile.username}</a
									>
								</p>
							{/if}
						</div>
						<span class="badge badge-soft badge-sm badge-error">已拒绝</span>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<!-- ── APPROVE DIALOG ─────────────────────────────── -->
<Dialog.Root bind:open={approveOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">审核通过</Dialog.Title>
				{#if editingItem}
					<p class="mt-1 text-sm text-base-content/50">{editingItem.name}</p>
				{/if}
				<form method="POST" action="?/approve" use:approveEnhance class="mt-4 flex flex-col gap-3">
					{#if $approveErrors._errors?.[0]}
						<div class="alert alert-soft text-sm alert-error">{$approveErrors._errors[0]}</div>
					{/if}
					{#if approveRangeError}
						<div class="alert alert-soft text-sm alert-warning">{approveRangeError}</div>
					{/if}
					<input type="hidden" name="agenda_id" value={editingItem?.agenda_id} />
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">开始时间 *</span>
						<input
							type="datetime-local"
							name="start_time"
							class="input-bordered input {$approveErrors.start_time ? 'input-error' : ''}"
							bind:value={$approveForm.start_time}
						/>
						{#if $approveErrors.start_time}
							<span class="text-xs text-error">{$approveErrors.start_time}</span>
						{/if}
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">结束时间 *</span>
						<input
							type="datetime-local"
							name="end_time"
							class="input-bordered input {$approveErrors.end_time ? 'input-error' : ''}"
							bind:value={$approveForm.end_time}
						/>
						{#if $approveErrors.end_time}
							<span class="text-xs text-error">{$approveErrors.end_time}</span>
						{/if}
					</label>
					<div class="modal-action mt-2">
						<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
						<button type="submit" class="btn btn-primary" disabled={$approveSubmitting}>
							{#if $approveSubmitting}<span class="loading loading-sm loading-spinner"></span>{/if}
							确认通过
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<!-- ── EDIT DIALOG ────────────────────────────────── -->
<Dialog.Root bind:open={editOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">编辑议程</Dialog.Title>
				<form method="POST" action="?/update" use:updateEnhance class="mt-4 flex flex-col gap-3">
					{#if $updateErrors._errors?.[0]}
						<div class="alert alert-soft text-sm alert-error">{$updateErrors._errors[0]}</div>
					{/if}
					<input type="hidden" name="agenda_id" value={editingItem?.agenda_id} />
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">议程标题 *</span>
						<input
							name="name"
							class="input-bordered input {$updateErrors.name ? 'input-error' : ''}"
							placeholder="议程标题"
							bind:value={$updateForm.name}
						/>
						{#if $updateErrors.name}
							<span class="text-xs text-error">{$updateErrors.name}</span>
						{/if}
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">描述（可选）</span>
						<textarea
							name="description"
							class="textarea-bordered textarea"
							placeholder="简短描述"
							rows="3"
							bind:value={$updateForm.description}
						></textarea>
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

<!-- ── RESCHEDULE DIALOG ──────────────────────────── -->
<Dialog.Root bind:open={scheduleOpen}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content class="modal-open modal">
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">调整时间段</Dialog.Title>
				{#if editingItem}
					<p class="mt-1 text-sm text-base-content/50">{editingItem.name}</p>
				{/if}
				<form
					method="POST"
					action="?/schedule"
					use:scheduleEnhance
					class="mt-4 flex flex-col gap-3"
				>
					{#if $scheduleErrors._errors?.[0]}
						<div class="alert alert-soft text-sm alert-error">{$scheduleErrors._errors[0]}</div>
					{/if}
					{#if scheduleRangeError}
						<div class="alert alert-soft text-sm alert-warning">{scheduleRangeError}</div>
					{/if}
					<input type="hidden" name="agenda_id" value={editingItem?.agenda_id} />
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">开始时间 *</span>
						<input
							type="datetime-local"
							name="start_time"
							class="input-bordered input {$scheduleErrors.start_time ? 'input-error' : ''}"
							bind:value={$scheduleForm.start_time}
						/>
						{#if $scheduleErrors.start_time}
							<span class="text-xs text-error">{$scheduleErrors.start_time}</span>
						{/if}
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium">结束时间 *</span>
						<input
							type="datetime-local"
							name="end_time"
							class="input-bordered input {$scheduleErrors.end_time ? 'input-error' : ''}"
							bind:value={$scheduleForm.end_time}
						/>
						{#if $scheduleErrors.end_time}
							<span class="text-xs text-error">{$scheduleErrors.end_time}</span>
						{/if}
					</label>
					<div class="modal-action mt-2">
						<Dialog.Close class="btn btn-ghost">取消</Dialog.Close>
						<button type="submit" class="btn btn-primary" disabled={$scheduleSubmitting}>
							{#if $scheduleSubmitting}<span class="loading loading-sm loading-spinner"></span>{/if}
							保存
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
