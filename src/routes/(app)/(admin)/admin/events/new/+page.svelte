<script lang="ts">
	import { resolve } from '$app/paths';
	import EventForm from '$lib/components/EventForm.svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { EventFormData } from '$lib/schemas/events';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	// PageData.form is SuperValidated<Record<string,unknown>> due to the ZodObjectType
	// cast in the server; re-assert the real shape so EventForm types line up.
	const form = $derived(data.form as unknown as SuperValidated<EventFormData>);
</script>

<div class="mx-auto max-w-2xl">
	<div class="mb-6">
		<a href={resolve('/admin/events' as '/')} class="btn mb-4 btn-ghost btn-sm">← 返回列表</a>
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">新建活动</h1>
	</div>
	<EventForm
		{form}
		action="?/create"
		isEdit={false}
		userLevel={data.user?.permission_level ?? 30}
	/>
</div>
