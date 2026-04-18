<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: import('svelte').Snippet } = $props();

	const eventId = $derived(data.ev.event_id);
	const basePath = $derived(resolve(`/admin/events/${eventId}` as '/'));

	const isEdit = $derived(page.url.pathname === basePath);
	const isAgenda = $derived(page.url.pathname === `${basePath}/agenda`);
	const isAttendance = $derived(page.url.pathname === `${basePath}/attendance`);
	const isStats = $derived(page.url.pathname === `${basePath}/stats`);
</script>

<div class="mx-auto max-w-4xl">
	<div class="mb-4">
		<a href={resolve('/admin/events' as '/')} class="btn btn-ghost btn-sm">← 活动列表</a>
		<h1 class="mt-2 font-sans text-xl font-semibold">{data.ev.name}</h1>
	</div>

	<div role="tablist" class="tabs-border mb-6 tabs">
		<a
			href={resolve(`/admin/events/${eventId}` as '/')}
			role="tab"
			class="tab font-mono text-[0.78rem] tracking-wide
             {isEdit ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}">编辑</a
		>
		<a
			href={resolve(`/admin/events/${eventId}/agenda` as '/')}
			role="tab"
			class="tab font-mono text-[0.78rem] tracking-wide
             {isAgenda ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}">议程</a
		>
		<a
			href={resolve(`/admin/events/${eventId}/attendance` as '/')}
			role="tab"
			class="tab font-mono text-[0.78rem] tracking-wide
             {isAttendance ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}"
			>出席</a
		>
		<a
			href={resolve(`/admin/events/${eventId}/stats` as '/')}
			role="tab"
			class="tab font-mono text-[0.78rem] tracking-wide
             {isStats ? 'tab-active' : 'text-base-content/35 hover:text-base-content/70'}">统计</a
		>
	</div>

	{@render children()}
</div>
