<script lang="ts">
	import { base } from '$app/paths';
	import WorkbenchWelcome from '$lib/components/WorkbenchWelcome.svelte';
	import WorkbenchCurrentEvent from '$lib/components/WorkbenchCurrentEvent.svelte';
	import WorkbenchUpcoming from '$lib/components/WorkbenchUpcoming.svelte';
	import WorkbenchProfile from '$lib/components/WorkbenchProfile.svelte';

	let { data } = $props();
</script>

<div class="relative mx-auto max-w-5xl px-0 py-3 lg:px-4 lg:py-6">
	<!-- Dot-grid atmosphere -->
	<div
		aria-hidden="true"
		style="position:fixed;inset:0;background-image:radial-gradient(circle, rgba(255,255,255,0.035) 1px, transparent 1px);background-size:22px 22px;pointer-events:none;z-index:0"
	></div>

	<!-- NixOS watermark -->
	<img
		src="{base}/nixos.svg"
		alt=""
		aria-hidden="true"
		class="pointer-events-none fixed right-0 bottom-0 size-72 opacity-[0.04]"
	/>

	<!-- Page header: hidden on mobile (the welcome card carries the greeting) -->
	<div
		class="relative z-10 mb-6 hidden items-baseline justify-between border-b border-base-300/70 pb-4 lg:flex"
	>
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">工作台</h1>
		<span class="font-mono text-[0.6rem] tracking-[0.2em] text-base-content/25 uppercase">
			Workbench · Overview
		</span>
	</div>

	<!-- Bento grid
	     DOM order = mobile stack: Welcome → CurrentEvent → Profile → Upcoming.
	     On desktop (lg), Profile is pinned to col 3 rows 1–2 via explicit placement;
	     Welcome and CurrentEvent auto-fill col 1–2 rows 1–2. -->
	<div class="relative z-10 grid grid-cols-1 gap-2.5 lg:grid-cols-[1fr_1fr_300px]">
		<div class="lg:col-span-2">
			<WorkbenchWelcome user={data.user} joinedCount={data.joinedCount} />
		</div>
		<div class="lg:col-span-2">
			<WorkbenchCurrentEvent event={data.currentEvent} />
		</div>
		<div class="lg:col-start-3 lg:row-span-2 lg:row-start-1">
			<WorkbenchProfile
				fields={data.profileFields}
				score={data.profileScore}
				userId={data.user.user_id}
			/>
		</div>
		<div class="lg:col-span-3">
			<WorkbenchUpcoming events={data.upcomingEvents} />
		</div>
	</div>
</div>
