<script lang="ts">
	import { resolve } from '$app/paths';
	import dayjs from '$lib/dayjs';
	import type { ServiceEventEventListItems } from '$lib/api';

	let {
		events
	}: {
		events: ServiceEventEventListItems[];
	} = $props();

	// Always show 3 slots; fill remaining with null
	const slots = $derived(
		([...events, null, null, null] as (ServiceEventEventListItems | null)[]).slice(0, 3)
	);

	const fmt = (iso: string) => dayjs.utc(iso).format('MM-DD HH:mm');
</script>

<div class="card bg-base-300 card-border">
	<div class="card-body gap-3">
		<p class="font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">
			即将到来 · 已加入
		</p>
		<div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
			{#each slots as slot, i (i)}
				{#if slot}
					<a
						href={resolve(`/events/${slot.event_id}` as '/')}
						class="group flex flex-col gap-2 rounded-lg border border-base-300 bg-base-100/50 p-4 transition-colors hover:border-base-content/20"
					>
						<p
							class="text-sm leading-snug font-normal transition-colors group-hover:text-base-content"
						>
							{slot.name}
						</p>
						<p class="font-mono text-[0.62rem] text-base-content/40">
							{fmt(slot.start_time)} – {fmt(slot.end_time)}
						</p>
						<div class="flex items-center justify-between">
							<span class="badge badge-soft badge-sm badge-warning">待开始</span>
							<span
								class="text-[0.75rem] text-base-content/25 transition-colors group-hover:text-base-content/50"
								>→</span
							>
						</div>
					</a>
				{:else}
					<div
						class="flex min-h-[100px] items-center justify-center rounded-lg border border-dashed border-base-content/10 p-4"
					>
						<p class="text-[0.75rem] text-base-content/25">暂无更多活动</p>
					</div>
				{/if}
			{/each}
		</div>
	</div>
</div>
