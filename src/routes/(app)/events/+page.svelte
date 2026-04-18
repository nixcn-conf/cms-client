<script lang="ts">
	import EventCard from '$lib/components/EventCard.svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	let tab = $state<'all' | 'joined'>('all');

	const displayed = $derived(
		tab === 'joined' ? data.events.filter((e) => e.is_joined) : data.events
	);

	const joinedCount = $derived(data.events.filter((e) => e.is_joined).length);
</script>

<div class="mx-auto max-w-6xl px-0 py-3 lg:px-4 lg:py-6">
	<!-- Header -->
	<div class="mb-6 border-b border-base-300/70 pb-4">
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">活动</h1>
		<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">EVENTS · BROWSE</p>
	</div>

	<!-- Tab switcher -->
	<div class="tabs-border mb-6 tabs">
		<button class="tab {tab === 'all' ? 'tab-active' : ''}" onclick={() => (tab = 'all')}>
			全部活动
		</button>
		<button
			class="tab flex items-center gap-1.5 {tab === 'joined' ? 'tab-active' : ''}"
			onclick={() => (tab = 'joined')}
		>
			已加入
			{#if joinedCount > 0}
				<span class="badge badge-soft badge-sm badge-primary">{joinedCount}</span>
			{/if}
		</button>
	</div>

	<!-- Event grid -->
	{#if displayed.length === 0}
		<p class="py-12 text-center text-sm text-base-content/40">
			{tab === 'joined' ? '还没有加入任何活动' : '暂无活动'}
		</p>
	{:else}
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each displayed as event (event.event_id)}
				<EventCard {event} />
			{/each}
		</div>
	{/if}
</div>
