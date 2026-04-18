<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { Turnstile } from 'svelte-turnstile';
	import { env } from '$env/dynamic/public';
	import { dev } from '$app/environment';
	import { untrack } from 'svelte';
	import { Mail } from '@lucide/svelte';
	let { data } = $props();

	const { form, errors, message, enhance, submitting } = untrack(() =>
		superForm(data.form, {
			dataType: 'form'
		})
	);

	let verified = $state(false);
</script>

<div class="hero min-h-svh bg-base-200">
	<div class="hero-content w-full max-w-sm">
		<div class="card w-full bg-base-100 shadow-xl card-border">
			<form method="POST" use:enhance class="card-body gap-4">
				<div class="text-center">
					<h1 class="card-title justify-center font-display text-xl">欢迎来到 NixCN CMS</h1>
					<p class="text-sm opacity-70">使用邮箱获取登录链接</p>
				</div>

				<fieldset class="fieldset">
					<legend class="fieldset-legend">参会登记 Email</legend>
					<label class="input w-full" class:input-error={$errors.email}>
						<Mail class="h-[1em] opacity-50" />
						<input
							type="email"
							name="email"
							class="grow"
							placeholder="edolstra@gmail.com"
							required
							bind:value={$form.email}
						/>
					</label>
					{#if $errors.email}
						<p class="fieldset-label text-error">{$errors.email}</p>
					{/if}
				</fieldset>

				{#if dev}
					<input type="hidden" name="cf-turnstile-response" value="turnstile_token" />
					<div class="alert alert-soft text-xs alert-info">
						<span>开发模式:已跳过 Turnstile 验证</span>
					</div>
				{:else}
					<div class="flex justify-center">
						<Turnstile
							siteKey={env.PUBLIC_TURNSTILE_SITE_KEY ?? ''}
							theme="dark"
							responseField={true}
							responseFieldName="cf-turnstile-response"
							on:turnstile-callback={() => (verified = true)}
							on:turnstile-expired={() => (verified = false)}
							on:turnstile-error={() => (verified = false)}
						/>
					</div>
				{/if}
				{#if $errors['cf-turnstile-response']}
					<p class="fieldset-label text-error">{$errors['cf-turnstile-response']}</p>
				{/if}

				{#if $message}
					<div role="alert" class="alert alert-soft alert-error">
						<span>{$message}</span>
					</div>
				{/if}

				<div class="card-actions">
					<button
						type="submit"
						class="btn btn-block btn-primary"
						disabled={$submitting || (!dev && !verified)}
					>
						{#if $submitting}
							<span class="loading loading-sm loading-spinner"></span>
							发送中...
						{:else if !dev && !verified}
							<span class="loading loading-sm loading-spinner"></span>
							等待 Turnstile...
						{:else}
							发送登录链接
						{/if}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>
