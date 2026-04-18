<script lang="ts">
	import { resolve } from '$app/paths';
	import { Dialog } from 'bits-ui';
	import { CalendarDays, QrCode } from '@lucide/svelte';
	import type { CurrentEvent } from '$lib/workbench';
	import CheckinQrDialog from './CheckinQrDialog.svelte';

	let {
		event
	}: {
		event: CurrentEvent | null;
	} = $props();

	function formatTime(iso: string): string {
		const d = new Date(iso);
		const mm = String(d.getMonth() + 1).padStart(2, '0');
		const dd = String(d.getDate()).padStart(2, '0');
		const hh = String(d.getHours()).padStart(2, '0');
		const min = String(d.getMinutes()).padStart(2, '0');
		return `${mm}-${dd} ${hh}:${min}`;
	}
</script>

<div class="card relative overflow-hidden bg-base-300 card-border">
	<!-- Accent stripe: only shown when there is an event -->
	{#if event}
		<div class="absolute inset-y-0 left-0 w-[3px] rounded-l-[10px] bg-primary"></div>
	{/if}

	<div class="card-body gap-4 {event ? 'pl-7' : ''}">
		<p class="font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">当前活动</p>

		{#if event}
			<div>
				<p class="font-display text-[1.1rem] leading-snug font-normal">{event.name}</p>
				<p class="mt-1 text-[0.76rem] text-base-content/50">{event.subtitle}</p>
			</div>

			<div class="flex gap-6">
				<div>
					<p class="font-mono text-[0.53rem] tracking-[0.12em] text-base-content/25 uppercase">
						开始
					</p>
					<p class="font-mono text-[0.78rem]">{formatTime(event.start_time)}</p>
				</div>
				<div>
					<p class="font-mono text-[0.53rem] tracking-[0.12em] text-base-content/25 uppercase">
						结束
					</p>
					<p class="font-mono text-[0.78rem]">{formatTime(event.end_time)}</p>
				</div>
			</div>

			<div class="flex gap-2">
				{#if event.isOngoing}
					<span class="badge badge-soft badge-primary">
						<span class="size-[5px] animate-pulse rounded-full bg-current"></span>进行中
					</span>
				{:else}
					<span class="badge badge-soft badge-warning">待开始</span>
				{/if}

				{#if event.is_checked_in}
					<span class="badge badge-soft badge-success">已签到</span>
				{/if}
			</div>

			<!-- QR dialog for attendee to show staff — only during an ongoing event, not yet checked in -->
			{#if event.isOngoing && !event.is_checked_in}
				<CheckinQrDialog eventId={event.event_id}>
					<Dialog.Trigger class="btn w-full btn-primary">
						<QrCode aria-hidden="true" class="size-4" />立即签到
					</Dialog.Trigger>
				</CheckinQrDialog>
			{/if}

			<a
				href={resolve(`/events/${event.event_id}` as '/')}
				class="text-[0.72rem] text-base-content/35 transition-colors hover:text-base-content/60"
			>
				查看活动详情 →
			</a>
		{:else}
			<div class="flex flex-1 flex-col items-center justify-center gap-2 py-8">
				<CalendarDays aria-hidden="true" class="size-8 text-base-content/15" />
				<p class="text-sm text-base-content/30">暂无进行中或即将到来的活动</p>
				<a
					href={resolve('/events' as '/')}
					class="text-[0.72rem] text-primary/70 transition-colors hover:text-primary"
				>
					浏览全部活动 →
				</a>
			</div>
		{/if}
	</div>
</div>
