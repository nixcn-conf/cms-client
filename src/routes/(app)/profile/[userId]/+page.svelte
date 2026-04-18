<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm, type SuperForm } from 'sveltekit-superforms';
	import ProfileCard from '$lib/components/ProfileCard.svelte';
	import type { ProfileInput } from '$lib/schemas/profile';

	let { data } = $props();

	let mode = $state<'view' | 'edit'>('view');

	const form = untrack(() =>
		data.form
			? (superForm(data.form, {
					dataType: 'form',
					resetForm: false,
					onUpdated: ({ form: f }) => {
						if (f.valid) mode = 'view';
					}
				}) as unknown as SuperForm<ProfileInput>)
			: undefined
	);
</script>

<div class="mx-auto flex max-w-6xl flex-col gap-6 px-0 py-4 lg:px-4 lg:py-8">
	<header class="flex items-end justify-between">
		<div>
			<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">
				{data.isSelf ? '个人资料' : `${data.user.nickname || data.user.username} 的资料`}
			</h1>
			<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">
				Profile · {data.isSelf ? 'You' : 'Other'}
			</p>
		</div>
	</header>

	<ProfileCard user={data.user} editable={data.isSelf} {form} bioHtml={data.bioHtml} bind:mode />
</div>
