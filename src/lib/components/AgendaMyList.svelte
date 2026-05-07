<script lang="ts">
	import dayjs from '$lib/dayjs';
	import { Dialog } from 'bits-ui';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { DataAgenda } from '$lib/api';
	import type { AgendaSubmitFormData } from '$lib/schemas/agenda';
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
		formData: SuperValidated<AgendaSubmitFormData>;
	} = $props();

	function badgeClass(status: string | undefined): string {
		switch (status) {
			case 'approved':
				return 'badge-success';
			case 'rejected':
				return 'badge-error';
			default:
				return 'badge-warning';
		}
	}

	function badgeLabel(status: string | undefined): string {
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

<div class="card mt-4 bg-base-300">
	<div class="card-body gap-3">
		<!-- Header row -->
		<div class="flex items-center justify-between">
			<p class="font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-35">我的议程</p>
			{#if canSubmit}
				<AgendaDialog mode="submit" {eventId} {formData}>
					<Dialog.Trigger type="button" class="btn btn-ghost btn-sm">+ 提交</Dialog.Trigger>
				</AgendaDialog>
			{/if}
		</div>

		{#if myAgendas.length === 0}
			<p class="text-center text-sm text-base-content/40">暂无议程提交</p>
		{:else}
			<div class="divide-y divide-base-300">
				{#each myAgendas as agenda (agenda.agenda_id)}
					<!-- One wrapper div per item so divide-y only draws between items -->
					<div class="py-2">
						<div class="flex items-center gap-2">
							<!-- Name -->
							<p class="min-w-0 flex-1 truncate text-sm">{agenda.name}</p>
							<!-- Badge -->
							<span class="badge badge-soft badge-sm {badgeClass(agenda.status)}"
								>{badgeLabel(agenda.status)}</span
							>
							<!-- Edit button (pending only, while submission is open) -->
							{#if agenda.status === 'pending' && canSubmit}
								<AgendaDialog mode="edit" {eventId} {formData} item={agenda}>
									<Dialog.Trigger type="button" class="btn btn-ghost btn-xs">编辑</Dialog.Trigger>
								</AgendaDialog>
							{/if}
						</div>
						<!-- Time range — only for approved + scheduled (start_time set) -->
						{#if agenda.status === 'approved' && agenda.start_time}
							<p class="mt-0.5 font-mono text-xs text-base-content/40">
								{dayjs.utc(agenda.start_time).format('MM-DD HH:mm')} – {dayjs
									.utc(agenda.end_time)
									.format('HH:mm')}
							</p>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>
