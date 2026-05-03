<script lang="ts">
	import { resolve } from '$app/paths';
	import dayjs from '$lib/dayjs';
	import { Plus } from '@lucide/svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<div class="mx-auto max-w-6xl px-0 py-3 lg:px-4 lg:py-6">
	<div class="mb-6 flex items-end justify-between">
		<div>
			<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">管理活动</h1>
			<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">Admin · Events</p>
		</div>
		<a href={resolve('/admin/events/new' as '/')} class="btn btn-primary">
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
				class="grid grid-cols-[1fr_2.5rem] border-b border-base-300/40 bg-base-200/60 px-4 py-2 lg:grid-cols-[1fr_9rem_4.5rem_2.5rem]"
			>
				<span class="font-mono text-[0.58rem] tracking-[0.18em] text-base-content/30 uppercase"
					>活动</span
				>
				<span
					class="hidden font-mono text-[0.58rem] tracking-[0.18em] text-base-content/30 uppercase lg:inline"
					>日期</span
				>
				<span
					class="hidden text-center font-mono text-[0.58rem] tracking-[0.18em] text-base-content/30 uppercase lg:inline"
					>报名</span
				>
				<span></span>
			</div>

			{#each data.events as ev, i (ev.event_id)}
				<a
					href={resolve(`/admin/events/${ev.event_id}` as '/')}
					class="group grid grid-cols-[1fr_2.5rem] items-center gap-0
                 border-b border-base-300/20 px-4 py-3 transition-all
                 duration-150 last:border-b-0 hover:bg-primary/[0.04] hover:pl-5 lg:grid-cols-[1fr_9rem_4.5rem_2.5rem]"
					style="animation: adminRowIn 0.22s ease both; animation-delay: {i * 22}ms"
				>
					<!-- Name + badge -->
					<div class="min-w-0 pr-4">
						<div class="flex items-center gap-2">
							<span class="truncate font-display text-sm leading-snug font-semibold">{ev.name}</span
							>
							<span
								class="badge shrink-0 badge-soft badge-sm uppercase
                       {ev.type === 'party' ? 'badge-error' : 'badge-secondary'}">{ev.type}</span
							>
						</div>
						<span class="block truncate font-sans text-xs text-base-content/35">{ev.subtitle}</span>
					</div>

					<!-- Date range — hidden on mobile -->
					<div class="hidden font-mono text-xs leading-relaxed text-base-content/40 lg:block">
						<span class="block">{dayjs.utc(ev.start_time).format('YYYY-MM-DD')}</span>
						<span class="block">{dayjs.utc(ev.end_time).format('YYYY-MM-DD')}</span>
					</div>

					<!-- Join count — hidden on mobile -->
					<div
						class="hidden text-center font-mono text-sm font-medium text-base-content/60 lg:block"
					>
						{ev.join_count ?? 0}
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
