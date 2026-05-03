<script lang="ts">
	import dayjs from '$lib/dayjs';
	import { ShieldCheck, Ticket, FileText } from '@lucide/svelte';
	import JoinDialog from '$lib/components/JoinDialog.svelte';
	import KycDialog from '$lib/components/KycDialog.svelte';
	import { untrack } from 'svelte';
	import { createKycState } from '$lib/stores/kyc.svelte';
	import type { PageData } from './$types';
	import { browser } from '$app/environment';
	import { Dialog } from 'bits-ui';
	import CheckinQrDialog from '$lib/components/CheckinQrDialog.svelte';
	import AgendaMyList from '$lib/components/AgendaMyList.svelte';
	import AgendaSchedule from '$lib/components/AgendaSchedule.svelte';

	const { data }: { data: PageData } = $props();

	// Re-derive ev so that after invalidateAll() the template sees fresh data.
	const ev = $derived(data.ev);

	const kyc = untrack(() => createKycState(ev.event_id));
	let joinOpen = $state(false);

	const startStr = $derived(dayjs.utc(ev.start_time).format('YYYY年MM月DD日'));
	const endStr = $derived(dayjs.utc(ev.end_time).format('YYYY年MM月DD日'));

	// Check-in is active only while the event is ongoing (client clock).
	// SSR renders "未到签到时间" as a safe default; $derived updates on mount.
	const inRange = $derived(
		browser ? new Date(ev.start_time) <= new Date() && new Date() <= new Date(ev.end_time) : false
	);

	// canSubmit: submission window is open when user is joined, agenda not yet published,
	// and the event hasn't started. Guard with browser (same pattern as inRange).
	const canSubmit = $derived(
		browser
			? ev.is_joined === true &&
					ev.is_agenda_published !== true &&
					new Date() < new Date(ev.start_time)
			: false
	);
</script>

<div class="mx-auto max-w-6xl px-0 py-3 lg:px-4 lg:py-6">
	<!-- Hero -->
	<div class="relative mb-8 aspect-[16/7] overflow-hidden rounded-[--radius-box]">
		{#if ev.thumbnail}
			<img src={ev.thumbnail} alt={ev.name} class="h-full w-full object-cover" />
		{:else}
			<div class="h-full w-full bg-gradient-to-br from-primary/20 via-base-300 to-base-200"></div>
		{/if}

		<!-- Deep gradient — text is always readable against it. -->
		<div
			class="absolute inset-0"
			style="background: linear-gradient(to top, oklch(20% 0.015 253 / 0.97) 0%, oklch(20% 0.015 253 / 0.52) 42%, transparent 100%)"
		></div>

		<div class="absolute bottom-0 left-0 p-6">
			<!-- Status badges above the title -->
			<div class="mb-3 flex flex-wrap gap-2">
				{#if ev.enable_kyc}
					<span class="badge badge-soft uppercase badge-warning">
						<ShieldCheck class="size-2.5" />需要 KYC
					</span>
				{/if}
				{#if ev.is_joined}
					<span class="badge badge-soft uppercase badge-success">
						<Ticket class="size-2.5" />已报名
					</span>
				{/if}
				<span
					class="badge badge-soft uppercase {ev.type === 'party'
						? 'badge-error'
						: 'badge-secondary'}"
				>
					{ev.type === 'party' ? 'Party' : 'Official'}
				</span>
			</div>

			<h1 class="font-sans text-[1.875rem] font-semibold tracking-tight text-white">
				{ev.name}
			</h1>
			<p class="text-[0.8125rem] text-white/65">{ev.subtitle}</p>
		</div>
	</div>

	<!-- Two-column layout: content | sidebar -->
	<div class="grid gap-6 lg:grid-cols-[1fr_290px]">
		<!-- Main content column -->
		<div class="flex h-full flex-col gap-6">
			{#if data.descriptionHtml}
				<div class="card bg-base-300">
					<div class="card-body">
						<h2 class="card-title font-sans text-base">活动介绍</h2>
						<!-- @tailwindcss/typography is activated in layout.css via @plugin directive -->
						<div class="prose prose-sm max-w-none dark:prose-invert">
							<!-- eslint-disable svelte/no-at-html-tags -->
							{@html data.descriptionHtml}
							<!-- eslint-enable svelte/no-at-html-tags -->
						</div>
					</div>
				</div>
			{/if}

			{#if data.attendanceGuideHtml}
				<div class="card bg-base-300">
					<div class="card-body">
						<h2 class="card-title font-sans text-base">参会指南</h2>
						<div class="prose prose-sm max-w-none dark:prose-invert">
							<!-- eslint-disable svelte/no-at-html-tags -->
							{@html data.attendanceGuideHtml}
							<!-- eslint-enable svelte/no-at-html-tags -->
						</div>
					</div>
				</div>
			{/if}

			{#if data.agendaSchedule.length > 0}
				<AgendaSchedule items={data.agendaSchedule} />
			{/if}

			{#if !data.descriptionHtml && !data.attendanceGuideHtml && data.agendaSchedule.length === 0}
				<div class="card flex-1 bg-base-300">
					<div class="flex h-full flex-col items-center justify-center gap-3 p-8">
						<FileText class="size-8 opacity-20" />
						<p class="text-sm text-base-content/40">暂无活动介绍</p>
					</div>
				</div>
			{/if}
		</div>

		<!-- Sidebar -->
		<aside>
			<div class="card sticky top-5 bg-base-300">
				<div class="card-body gap-5">
					<div>
						<p class="mb-1 font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-35">
							活动时间
						</p>
						<p class="text-sm">{startStr}</p>
						<p class="text-sm text-base-content/50">– {endStr}</p>
					</div>

					{#if ev.join_count !== undefined}
						<div>
							<p class="mb-1 font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-35">
								报名人数
							</p>
							<p class="text-sm">
								{ev.join_count}{ev.quota ? ` / ${ev.quota}` : ''}
							</p>
						</div>
					{/if}

					{#if !ev.is_joined}
						<button
							type="button"
							class="btn w-full btn-primary"
							onclick={() => {
								if (ev.enable_kyc) kyc.setOpen(true);
								else joinOpen = true;
							}}
						>
							立即加入
						</button>
					{:else if ev.is_checked_in}
						<button class="btn w-full" disabled>已签到</button>
					{:else if inRange}
						<CheckinQrDialog eventId={ev.event_id}>
							<Dialog.Trigger type="button" class="btn w-full btn-primary">签到</Dialog.Trigger>
						</CheckinQrDialog>
					{:else}
						<button class="btn w-full" disabled>未到签到时间</button>
					{/if}
				</div>
			</div>

			{#if ev.is_joined}
				<AgendaMyList
					eventId={ev.event_id}
					myAgendas={data.myAgendas}
					{canSubmit}
					formData={data.agendaForm}
				/>
			{/if}
		</aside>
	</div>
</div>

<!-- Dialogs — scoped to this page mount, isolated from EventCard instances on the list. -->
<JoinDialog event={ev} open={joinOpen} onClose={() => (joinOpen = false)} />
<KycDialog {kyc} eventId={ev.event_id} />
