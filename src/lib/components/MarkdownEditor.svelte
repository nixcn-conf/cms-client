<script lang="ts">
	import { marked } from 'marked';

	let {
		value = $bindable(''),
		name,
		placeholder = '支持 Markdown 格式'
	}: {
		value?: string;
		name: string;
		placeholder?: string;
	} = $props();

	let tab = $state<'edit' | 'preview'>('edit');

	// marked.parse returns string | Promise<string> in v5+.
	// Pass { async: false } to force the synchronous string return.
	const preview = $derived(marked.parse(value, { async: false }) as string);
</script>

<div class="flex flex-col">
	<div
		role="tablist"
		class="tabs-border tabs rounded-t-[--radius-box] border border-b-0 border-base-300"
	>
		<button
			type="button"
			role="tab"
			class="tab {tab === 'edit' ? 'tab-active' : ''}"
			onclick={() => (tab = 'edit')}>编辑</button
		>
		<button
			type="button"
			role="tab"
			class="tab {tab === 'preview' ? 'tab-active' : ''}"
			onclick={() => (tab = 'preview')}>预览</button
		>
	</div>

	<!-- Always in DOM so the form always submits the current value -->
	<textarea
		{name}
		{placeholder}
		class="textarea-bordered textarea min-h-[240px] w-full rounded-t-none font-mono text-sm
           {tab === 'preview' ? 'hidden' : ''}"
		bind:value
	></textarea>

	{#if tab === 'preview'}
		<div
			class="prose prose-sm min-h-[240px] max-w-none rounded-b-[--radius-box]
             border border-base-300 p-4 dark:prose-invert"
		>
			{#if value.trim()}
				<!-- eslint-disable svelte/no-at-html-tags -->
				{@html preview}
				<!-- eslint-enable svelte/no-at-html-tags -->
			{:else}
				<p class="text-base-content/30 italic">（无内容）</p>
			{/if}
		</div>
	{/if}
</div>
