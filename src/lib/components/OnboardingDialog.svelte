<script lang="ts">
	import { untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { superForm } from 'sveltekit-superforms';
	import { Dialog } from 'bits-ui';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { OnboardingInput } from '$lib/schemas/onboarding';

	let {
		needsOnboarding,
		onboardingForm
	}: {
		needsOnboarding: boolean;
		onboardingForm: SuperValidated<OnboardingInput>;
	} = $props();

	const { form, errors, enhance, submitting } = untrack(() =>
		superForm(onboardingForm, {
			dataType: 'form',
			onResult: ({ result }) => {
				if (result.type === 'success') {
					invalidateAll();
				}
			}
		})
	);
</script>

<Dialog.Root open={needsOnboarding}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content
			class="modal-open modal"
			escapeKeydownBehavior="ignore"
			interactOutsideBehavior="ignore"
		>
			<div class="modal-box">
				<Dialog.Title class="text-lg font-bold">完善个人资料</Dialog.Title>
				<p class="mt-1 text-sm text-base-content/50">请在继续使用前设置您的用户名和昵称。</p>

				<form
					method="POST"
					action="/app/onboarding?/completeProfile"
					use:enhance
					class="mt-4 flex flex-col gap-4"
				>
					{#if $errors._errors?.[0]}
						<div role="alert" class="alert alert-soft text-sm alert-error">
							{$errors._errors[0]}
						</div>
					{/if}

					<fieldset class="fieldset">
						<legend class="fieldset-legend">用户名 *</legend>
						<label class="input w-full" class:input-error={$errors.username}>
							<span class="opacity-40">@</span>
							<input
								type="text"
								name="username"
								class="grow"
								placeholder="alice_chen"
								bind:value={$form.username}
								disabled={$submitting}
							/>
						</label>
						{#if $errors.username}
							<p class="fieldset-label text-error">{$errors.username}</p>
						{:else}
							<p class="fieldset-label font-mono text-[0.72rem] opacity-40">
								5–255 字符，仅限字母 / 数字 / 下划线
							</p>
						{/if}
					</fieldset>

					<fieldset class="fieldset">
						<legend class="fieldset-legend">昵称 *</legend>
						<label class="input w-full" class:input-error={$errors.nickname}>
							<input
								type="text"
								name="nickname"
								class="grow"
								placeholder="Alice"
								bind:value={$form.nickname}
								disabled={$submitting}
							/>
						</label>
						{#if $errors.nickname}
							<p class="fieldset-label text-error">{$errors.nickname}</p>
						{:else}
							<p class="fieldset-label font-mono text-[0.72rem] opacity-40">
								最多 24 字符，显示为您的展示名称
							</p>
						{/if}
					</fieldset>

					<div class="modal-action mt-2">
						<button type="submit" class="btn btn-block btn-primary" disabled={$submitting}>
							{#if $submitting}
								<span class="loading loading-sm loading-spinner"></span>
							{/if}
							保存并继续
						</button>
					</div>
				</form>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
