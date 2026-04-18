<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount, onDestroy } from 'svelte';

	let { onScan }: { onScan: (code: string) => void } = $props();

	let videoEl: HTMLVideoElement | undefined = $state();
	let error = $state('');
	let releaseStreams: (() => void) | null = null;

	// onDestroy must be called synchronously at top level in Svelte 5
	onDestroy(() => {
		releaseStreams?.();
	});

	onMount(async () => {
		if (!browser) return;
		try {
			const { BrowserMultiFormatReader } = await import('@zxing/browser');
			const reader = new BrowserMultiFormatReader();

			const devices = await BrowserMultiFormatReader.listVideoInputDevices();
			if (devices.length === 0) {
				error = '未检测到摄像头';
				return;
			}
			// Prefer rear-facing camera on mobile
			const rear =
				devices.find((d) => /back|rear|environment/i.test(d.label)) ?? devices[devices.length - 1];

			if (!videoEl) return;
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			const recentCodes = new Map<string, number>();
			const COOLDOWN_MS = 10_000;

			await reader.decodeFromVideoDevice(rear.deviceId ?? null, videoEl, (result, err) => {
				if (result) {
					const text = result.getText().trim();
					if (!/^\d{6}$/.test(text)) return;
					const now = Date.now();
					for (const [k, t] of Array.from(recentCodes))
						if (now - t > COOLDOWN_MS) recentCodes.delete(k);
					if (recentCodes.has(text)) return;
					recentCodes.set(text, now);
					onScan(text);
				}
				// err is thrown continuously while no QR in frame — ignore
				void err;
			});

			releaseStreams = () => BrowserMultiFormatReader.releaseAllStreams();
		} catch (e) {
			error = e instanceof Error ? e.message : '摄像头初始化失败';
		}
	});
</script>

{#if error}
	<div class="alert alert-soft alert-error">
		<span>{error}</span>
	</div>
{:else}
	<div class="relative w-full overflow-hidden rounded-box bg-base-300" style="aspect-ratio: 1;">
		<!-- Corner brackets as viewfinder guides -->
		<div class="pointer-events-none absolute inset-0 z-10">
			<div
				class="absolute top-4 left-4 h-6 w-6 rounded-tl border-t-2 border-l-2 border-base-content/40"
			></div>
			<div
				class="absolute top-4 right-4 h-6 w-6 rounded-tr border-t-2 border-r-2 border-base-content/40"
			></div>
			<div
				class="absolute bottom-4 left-4 h-6 w-6 rounded-bl border-b-2 border-l-2 border-base-content/40"
			></div>
			<div
				class="absolute right-4 bottom-4 h-6 w-6 rounded-br border-r-2 border-b-2 border-base-content/40"
			></div>
		</div>
		<video bind:this={videoEl} class="h-full w-full object-cover" playsinline autoplay muted
		></video>
	</div>
{/if}
