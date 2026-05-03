<script lang="ts">
	import { resolve } from '$app/paths';
	import dayjs from '$lib/dayjs';
	import { ShieldCheck, Ticket } from '@lucide/svelte';
	import { Dialog } from 'bits-ui';
	import { untrack } from 'svelte';
	import type { ServiceEventEventListItems } from '$lib/api';
	import { createKycState } from '$lib/stores/kyc.svelte';
	import CheckinQrDialog from './CheckinQrDialog.svelte';
	import JoinDialog from './JoinDialog.svelte';
	import KycDialog from './KycDialog.svelte';

	const { event }: { event: ServiceEventEventListItems } = $props();

	const kyc = untrack(() => createKycState(event.event_id));
	let joinOpen = $state(false);

	const startDate = $derived(dayjs.utc(event.start_time).format('YYYY.MM.DD'));
	const endDate = $derived(dayjs.utc(event.end_time).format('YYYY.MM.DD'));
	const now = new Date();
	const isOngoing = $derived(new Date(event.start_time) <= now && now <= new Date(event.end_time));

	// Determine action zone state
	const actionState = $derived(
		!event.is_joined ? 'join' : event.is_checked_in ? 'checked-in' : 'joined'
	);
</script>

<div class="card flex flex-col overflow-hidden bg-base-300">
	<!-- Zone 1: Cover image with gradient overlay -->
	<div class="relative aspect-video overflow-hidden">
		{#if event.thumbnail}
			<img src={event.thumbnail} alt={event.name} class="h-full w-full object-cover" />
		{:else}
			<div class="h-full w-full bg-gradient-to-br from-primary/20 via-base-300 to-base-200"></div>
		{/if}

		<!-- Gradient overlay (bottom-heavy) -->
		<div
			class="absolute inset-0"
			style="background: linear-gradient(to top, oklch(25.33% 0.016 252.42 / 0.96) 0%, oklch(25.33% 0.016 252.42 / 0.3) 55%, transparent 100%)"
		></div>

		<!-- Type badge (top-right) -->
		<span
			class="absolute top-2.5 right-2.5 badge badge-soft uppercase
				{event.type === 'party' ? 'badge-error' : 'badge-secondary'}"
		>
			{event.type === 'party' ? 'Party' : 'Official'}
		</span>

		<!-- Event name + date range overlaid at bottom -->
		<div class="absolute right-0 bottom-0 left-0 p-3">
			<p
				class="line-clamp-2 font-sans text-[0.9375rem] leading-snug font-semibold tracking-tight text-white"
			>
				{event.name}
			</p>
			<p class="mt-0.5 font-mono text-[0.575rem] tracking-widest text-white/55">
				{startDate} – {endDate}
			</p>
		</div>
	</div>

	<!-- Zone 2: Body (subtitle + status badges) -->
	<div class="flex flex-1 flex-col gap-2 p-3">
		{#if event.subtitle}
			<p class="line-clamp-2 text-[0.75rem] text-base-content/50">{event.subtitle}</p>
		{/if}

		<div class="mt-auto flex flex-wrap gap-1.5">
			{#if event.enable_kyc}
				<span class="badge badge-soft badge-sm badge-warning">
					<ShieldCheck class="size-2.5" />需要 KYC
				</span>
			{/if}
			{#if event.is_joined}
				<span class="badge badge-soft badge-sm badge-success">
					<Ticket class="size-2.5" />已报名
				</span>
			{/if}
			{#if isOngoing}
				<span class="badge badge-soft badge-sm badge-primary">进行中</span>
			{/if}
		</div>
	</div>

	<!-- Zone 3: Action zone (dashed divider + buttons) -->
	<div class="flex gap-2 border-t border-dashed border-base-300/90 p-3">
		{#if actionState === 'join'}
			<button
				type="button"
				class="btn flex-1 btn-sm btn-primary"
				onclick={() => {
					if (event.enable_kyc) kyc.setOpen(true);
					else joinOpen = true;
				}}
			>
				加入活动
			</button>
		{:else if actionState === 'checked-in'}
			<button class="btn flex-1 btn-sm" disabled>已签到</button>
		{:else if isOngoing}
			<CheckinQrDialog eventId={event.event_id}>
				<Dialog.Trigger type="button" class="btn flex-1 btn-sm btn-primary">签到</Dialog.Trigger>
			</CheckinQrDialog>
		{:else}
			<button class="btn flex-1 btn-sm" disabled>未到签到时间</button>
		{/if}

		<a href={resolve(`/events/${event.event_id}` as '/')} class="btn flex-1 btn-ghost btn-sm"
			>活动详情</a
		>
	</div>
</div>

<!-- Join dialogs — scoped per EventCard so list-page joins are isolated -->
<JoinDialog {event} open={joinOpen} onClose={() => (joinOpen = false)} />
<KycDialog {kyc} eventId={event.event_id} />
