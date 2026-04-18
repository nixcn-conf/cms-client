<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { base } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import QRCode from 'qrcode';

	let { eventId, children }: { eventId: string; children: import('svelte').Snippet } = $props();

	let open = $state(false);
	type Phase = 'loading' | 'ready' | 'success' | 'error';
	let phase: Phase = $state('loading');
	let checkinCode = $state('');
	let qrDataUrl = $state('');
	let errorMsg = $state('');
	let pollTimer: ReturnType<typeof setInterval> | null = null;
	let closeTimer: ReturnType<typeof setTimeout> | null = null;
	// Non-reactive sentinel: set to true once check-in succeeds so that any
	// spurious $effect re-fires (e.g. from invalidateAll() touching the page
	// signal graph) cannot restart the flow and clobber the success state.
	let checkinDone = false;

	async function fetchCode() {
		if (checkinDone) return; // guard: don't restart after success (non-reactive, no new dep)
		stopPolling(); // clear any stale interval from a previous open/retry
		phase = 'loading';
		errorMsg = '';
		try {
			const res = await fetch(`${base}/checkin-code?event_id=${encodeURIComponent(eventId)}`);
			if (!res.ok) throw new Error('获取签到码失败，请稍后重试');
			const data: { checkin_code: string } = await res.json();
			checkinCode = data.checkin_code;
			qrDataUrl = await QRCode.toDataURL(checkinCode, { width: 200, margin: 1 });
			phase = 'ready';
			startPolling();
		} catch (e) {
			errorMsg = e instanceof Error ? e.message : '获取签到码失败，请稍后重试';
			phase = 'error';
		}
	}

	function startPolling() {
		pollTimer = setInterval(async () => {
			try {
				const res = await fetch(
					`${base}/checkin-code/query?event_id=${encodeURIComponent(eventId)}`
				);
				if (!res.ok) return;
				const data: { checkin_at: string | null } = await res.json();
				if (data.checkin_at) {
					stopPolling();
					checkinDone = true;
					phase = 'success';
					await invalidateAll();
					closeTimer = setTimeout(() => {
						open = false;
					}, 1500);
				}
			} catch {
				// Poll failure is non-fatal — keep trying
			}
		}, 3000);
	}

	function stopPolling() {
		if (pollTimer) clearInterval(pollTimer);
		pollTimer = null;
		if (closeTimer) clearTimeout(closeTimer);
		closeTimer = null;
	}

	$effect(() => {
		if (open) {
			fetchCode();
		} else {
			// Reset checkinDone when the dialog is closed so a re-open works.
			checkinDone = false;
			stopPolling();
		}
		return () => stopPolling();
	});
</script>

<Dialog.Root bind:open>
	{@render children()}

	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-base-content/20 backdrop-blur-sm" />
		<Dialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-full max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-box bg-base-100 p-6 shadow-xl"
		>
			<Dialog.Title class="mb-4 font-sans text-base font-medium">签到</Dialog.Title>

			{#if phase === 'loading'}
				<div class="flex flex-col items-center gap-4 py-8">
					<span class="loading loading-md loading-spinner text-base-content/40"></span>
					<p class="text-sm text-base-content/40">正在获取签到码…</p>
				</div>
			{:else if phase === 'ready'}
				<div class="flex flex-col items-center gap-4">
					<img src={qrDataUrl} alt="checkin-qr" class="rounded" width="200" height="200" />
					<p class="font-mono text-2xl tracking-[0.2em] text-base-content">{checkinCode}</p>
					<p class="text-center text-xs text-base-content/40">请将二维码出示给工作人员扫描</p>
					<div class="flex items-center gap-2">
						<span class="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-base-content/20"
						></span>
						<span class="text-xs text-base-content/30">等待签到确认…</span>
					</div>
				</div>
			{:else if phase === 'success'}
				<div class="flex flex-col items-center gap-4 py-8">
					<div
						class="flex h-16 w-16 items-center justify-center rounded-full border border-base-300 bg-base-200"
					>
						<span class="text-2xl text-base-content/60">✓</span>
					</div>
					<p class="font-sans text-base text-base-content/80">签到成功</p>
				</div>
			{:else if phase === 'error'}
				<div class="flex flex-col items-center gap-4 py-8">
					<p class="text-center text-sm text-base-content/60">{errorMsg}</p>
					<button class="btn btn-ghost btn-sm" onclick={fetchCode}>重试</button>
				</div>
			{/if}

			{#if phase !== 'success'}
				<Dialog.Close class="btn mt-4 w-full btn-ghost btn-sm">关闭</Dialog.Close>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
