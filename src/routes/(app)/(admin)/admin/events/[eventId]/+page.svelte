<script lang="ts">
	import EventForm from '$lib/components/EventForm.svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { EventFormData } from '$lib/schemas/events';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<EventForm
	form={data.form as unknown as SuperValidated<EventFormData>}
	action="?/update"
	isEdit={true}
	userLevel={data.user?.permission_level ?? 30}
	rawStartTime={data.rawStartTime}
	rawEndTime={data.rawEndTime}
/>
