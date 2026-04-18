<script lang="ts">
	let { onComplete }: { onComplete: (code: string) => void } = $props();

	let digits = $state<string[]>(['', '', '', '', '', '']);
	let inputs: HTMLInputElement[] = [];

	function handleInput(i: number, e: Event) {
		const raw = (e.target as HTMLInputElement).value.replace(/\D/g, '');
		// Take only last char (handles paste or accidental double-type)
		digits[i] = raw.slice(-1);
		if (digits[i] && i < 5) {
			inputs[i + 1]?.focus();
		}
		if (digits.every((d) => d.length === 1)) {
			onComplete?.(digits.join(''));
		}
	}

	function handleKeydown(i: number, e: KeyboardEvent) {
		if (e.key === 'Backspace' && !digits[i] && i > 0) {
			digits[i - 1] = '';
			inputs[i - 1]?.focus();
		}
	}

	function handlePaste(e: ClipboardEvent) {
		e.preventDefault();
		const text = (e.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 6);
		for (let i = 0; i < 6; i++) {
			digits[i] = text[i] ?? '';
		}
		if (text.length === 6) onComplete?.(text);
		else inputs[text.length]?.focus();
	}
</script>

<div class="flex gap-2" data-otp-input>
	{#each digits as digit, i (i)}
		<input
			bind:this={inputs[i]}
			type="text"
			inputmode="numeric"
			maxlength="1"
			class="input w-10 text-center font-mono text-lg"
			value={digit}
			oninput={(e) => handleInput(i, e)}
			onkeydown={(e) => handleKeydown(i, e)}
			onpaste={handlePaste}
			aria-label={`签到码第 ${i + 1} 位`}
		/>
	{/each}
</div>
