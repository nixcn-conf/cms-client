<script lang="ts">
	import { browser } from '$app/environment';
	import { enhance } from '$app/forms';
	import CheckinScanner from '$lib/components/CheckinScanner.svelte';
	import OtpInput from '$lib/components/OtpInput.svelte';
	import type { ActionData } from './$types';

	const { form }: { form: ActionData } = $props();

	let formEl: HTMLFormElement | undefined = $state();
	let codeInput: HTMLInputElement | undefined = $state();
	let resetToken = $state(0); // bump to remount OtpInput and clear its digits
	let resultMsg = $state('');
	let resultKind: 'success' | 'error' | '' = $state('');
	let resetTimer: ReturnType<typeof setTimeout> | null = null;

	function showResult(kind: 'success' | 'error', msg: string) {
		resultKind = kind;
		resultMsg = msg;
		if (resetTimer) clearTimeout(resetTimer);
		resetTimer = setTimeout(() => {
			resultKind = '';
			resultMsg = '';
			resetToken++; // remounts OtpInput → clears digits
		}, 3000);
	}

	function handleScan(code: string) {
		if (!codeInput || !formEl) return;
		codeInput.value = code;
		formEl.requestSubmit();
	}

	function handleOtpComplete(code: string) {
		if (!codeInput || !formEl) return;
		codeInput.value = code;
		formEl.requestSubmit();
	}

	$effect(() => {
		if (!form) return;
		if ('success' in form && form.success) {
			showResult('success', '签到成功');
		} else if ('message' in form && form.message) {
			showResult('error', form.message as string);
		}
	});

	// Clear pending timer if component unmounts mid-countdown
	$effect(() => () => {
		if (resetTimer) clearTimeout(resetTimer);
	});
</script>

<div class="mx-auto max-w-sm px-4 py-8">
	<h1 class="mb-6 font-sans text-xl font-semibold">扫码签到</h1>

	{#if resultKind === 'success'}
		<div class="mb-4 alert alert-soft alert-success">签到成功</div>
	{:else if resultKind === 'error'}
		<div class="mb-4 alert alert-soft alert-error">{resultMsg}</div>
	{/if}

	<form bind:this={formEl} method="POST" action="?/submit" use:enhance class="flex flex-col gap-6">
		<!-- Hidden input holds the assembled code from scanner or OTP -->
		<input bind:this={codeInput} type="hidden" name="checkin_code" />

		{#if browser}
			<CheckinScanner onScan={handleScan} />
		{:else}
			<div class="flex aspect-square w-full items-center justify-center rounded-box bg-base-300">
				<span class="text-sm text-base-content/40">摄像头加载中…</span>
			</div>
		{/if}

		<div class="flex items-center gap-3">
			<div class="h-px flex-1 bg-base-300"></div>
			<span class="text-xs text-base-content/40">或手动输入</span>
			<div class="h-px flex-1 bg-base-300"></div>
		</div>

		<div class="flex flex-col items-center">
			{#key resetToken}
				<OtpInput onComplete={handleOtpComplete} />
			{/key}
		</div>
	</form>
</div>
