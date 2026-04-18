<script lang="ts">
	import { enhance } from '$app/forms';
	import { base } from '$app/paths';
	import { Dialog } from 'bits-ui';

	const {
		event,
		open,
		onClose
	}: {
		event: { event_id: string; name: string };
		open: boolean;
		onClose: () => void;
	} = $props();

	let submitting = $state(false);
	let errorMsg = $state<string | null>(null);
</script>

<Dialog.Root
	{open}
	onOpenChange={(v) => {
		if (!v && !submitting) onClose();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
		<Dialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[--radius-box] bg-base-100 p-6 shadow-2xl"
		>
			<Dialog.Title class="mb-1 font-sans text-lg font-semibold tracking-tight">
				加入活动
			</Dialog.Title>
			<Dialog.Description class="mb-4 text-sm text-base-content/60">
				是否确认要加入活动 <span class="font-semibold text-base-content">{event.name}</span>？
			</Dialog.Description>

			{#if errorMsg}
				<div role="alert" class="mb-4 alert alert-soft text-sm alert-error">
					{errorMsg}
				</div>
			{/if}

			<form
				method="POST"
				action="{base}/events/{event.event_id}?/join"
				use:enhance={() => {
					submitting = true;
					errorMsg = null;
					return async ({ result, update }) => {
						submitting = false;
						if (result.type === 'failure') {
							const data = result.data as { message?: string } | undefined;
							errorMsg = data?.message ?? '加入失败，请重试';
						} else {
							await update(); // calls invalidateAll, re-runs load
							onClose();
						}
					};
				}}
			>
				<input type="hidden" name="event_id" value={event.event_id} />
				<div class="mt-6 flex justify-end gap-2">
					<button type="button" class="btn btn-ghost" onclick={onClose} disabled={submitting}>
						取消
					</button>
					<button type="submit" class="btn btn-primary" disabled={submitting}>
						{#if submitting}
							<span class="loading loading-sm loading-spinner"></span>
						{:else}
							加入
						{/if}
					</button>
				</div>
			</form>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
