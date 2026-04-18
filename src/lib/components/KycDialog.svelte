<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { base } from '$app/paths';
	import { Dialog } from 'bits-ui';
	import { BookOpen, Check, CreditCard, X } from '@lucide/svelte';
	import { cnridSchema, passportSchema } from '$lib/schemas/kyc';
	import type { createKycState } from '$lib/stores/kyc.svelte.js';

	const {
		kyc,
		eventId
	}: {
		kyc: ReturnType<typeof createKycState>;
		eventId: string;
	} = $props();

	// methodSelection local state — reset when dialog closes via setOpen.
	let selectedMethod = $state<'cnrid' | 'passport' | null>(null);
	let cnridName = $state('');
	let cnridId = $state('');
	let passportId = $state('');
	let formError = $state<string | null>(null);
	let submitting = $state(false);

	const isValid = $derived(
		selectedMethod === 'cnrid'
			? cnridSchema.safeParse({ method: 'cnrid', name: cnridName, cnrid: cnridId }).success
			: selectedMethod === 'passport'
				? passportSchema.safeParse({ method: 'passport', passportId }).success
				: false
	);

	// Reset method form when the dialog re-opens at prompt stage.
	$effect(() => {
		if (kyc.stage === 'prompt') {
			selectedMethod = null;
			cnridName = '';
			cnridId = '';
			passportId = '';
			formError = null;
			submitting = false;
		}
	});
</script>

<Dialog.Root open={kyc.open} onOpenChange={(v) => kyc.setOpen(v)}>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
		<Dialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[--radius-box] bg-base-100 p-6 shadow-2xl"
		>
			<!-- ─── PROMPT stage ─────────────────────────────────────────── -->
			{#if kyc.stage === 'prompt'}
				<Dialog.Title class="mb-4 font-sans text-lg font-semibold tracking-tight">
					需要身份认证
				</Dialog.Title>
				<div class="mb-6 space-y-3 text-sm text-base-content/70">
					<p>加入本次活动需要完成身份认证。您的身份信息将受到严格保护：</p>
					<ul class="list-inside list-disc space-y-1.5 pl-1">
						<li>AES-256 加密存储</li>
						<li>仅用于本次活动身份核验</li>
						<li>30 天内自动销毁</li>
					</ul>
				</div>
				<div class="flex justify-end">
					<button
						type="button"
						class="btn btn-primary"
						onclick={() => {
							kyc.stage = 'methodSelection';
						}}
					>
						下一步
					</button>
				</div>

				<!-- ─── METHOD SELECTION stage ────────────────────────────────── -->
			{:else if kyc.stage === 'methodSelection'}
				<Dialog.Title class="mb-4 font-sans text-lg font-semibold tracking-tight">
					选择身份认证模式
				</Dialog.Title>

				<div class="mb-4 grid grid-cols-2 gap-3">
					<!-- 身份证 card -->
					<button
						type="button"
						class="flex flex-col items-center gap-2 rounded-[--radius-box] border p-4 transition-colors
							{selectedMethod === 'cnrid'
							? 'border-primary bg-primary/5 text-primary'
							: 'border-base-300 text-base-content/60 hover:border-base-content/30'}"
						onclick={() => {
							selectedMethod = 'cnrid';
						}}
					>
						<CreditCard class="size-7" />
						<span class="text-sm font-medium">身份证</span>
					</button>

					<!-- 护照 card -->
					<button
						type="button"
						class="flex flex-col items-center gap-2 rounded-[--radius-box] border p-4 transition-colors
							{selectedMethod === 'passport'
							? 'border-primary bg-primary/5 text-primary'
							: 'border-base-300 text-base-content/60 hover:border-base-content/30'}"
						onclick={() => {
							selectedMethod = 'passport';
						}}
					>
						<BookOpen class="size-7" />
						<span class="text-sm font-medium">护照</span>
					</button>
				</div>

				<!-- Inline form revealed after method selection -->
				{#if selectedMethod}
					<form
						method="POST"
						action="{base}/events/{eventId}?/kycSession"
						use:enhance={() => {
							submitting = true;
							formError = null;
							return async ({ result }) => {
								submitting = false;
								if (result.type === 'failure') {
									const data = result.data as { message?: string } | undefined;
									formError = data?.message ?? '认证请求失败，请重试';
								} else if (result.type === 'success') {
									const data = result.data as {
										status?: string;
										kycId?: string;
										redirectUri?: string;
									};
									if (data.status === 'processing' && data.kycId && data.redirectUri) {
										kyc.kycId = data.kycId;
										window.open(data.redirectUri, '_blank');
										kyc.stage = 'pending';
									} else if (data.status === 'success' && data.kycId) {
										kyc.kycId = data.kycId;
										await kyc.joinWithKyc();
									}
								}
							};
						}}
						class="space-y-3"
					>
						<input type="hidden" name="method" value={selectedMethod} />

						{#if selectedMethod === 'cnrid'}
							<div class="flex flex-col gap-1">
								<label for="kyc-name" class="text-sm text-base-content/60">姓名</label>
								<input
									id="kyc-name"
									name="name"
									class="input w-full"
									placeholder="2–10 个汉字"
									bind:value={cnridName}
								/>
							</div>
							<div class="flex flex-col gap-1">
								<label for="kyc-cnrid" class="text-sm text-base-content/60">身份证号</label>
								<input
									id="kyc-cnrid"
									name="cnrid"
									class="input w-full font-mono"
									placeholder="18 位"
									maxlength="18"
									bind:value={cnridId}
								/>
							</div>
						{:else}
							<div class="flex flex-col gap-1">
								<label for="kyc-passport" class="text-sm text-base-content/60">护照号</label>
								<input
									id="kyc-passport"
									name="passportId"
									class="input w-full font-mono"
									placeholder="9 个字符"
									maxlength="9"
									bind:value={passportId}
								/>
							</div>
						{/if}

						{#if formError}
							<div role="alert" class="alert alert-soft text-sm alert-error">
								{formError}
							</div>
						{/if}

						<div class="flex justify-end pt-2">
							<button type="submit" class="btn btn-primary" disabled={!isValid || submitting}>
								{#if submitting}
									<span class="loading loading-sm loading-spinner"></span>
								{:else}
									开始认证
								{/if}
							</button>
						</div>
					</form>
				{/if}

				<!-- ─── PENDING stage ──────────────────────────────────────── -->
			{:else if kyc.stage === 'pending'}
				<Dialog.Title class="mb-4 font-sans text-lg font-semibold tracking-tight">
					等待身份认证结果
				</Dialog.Title>
				<p class="mb-6 text-sm text-base-content/60">
					认证页面已打开。正在等待认证服务器回传数据...
				</p>
				<div class="flex justify-center py-4">
					<span class="loading loading-lg loading-spinner text-primary"></span>
				</div>

				<!-- ─── SUCCESS stage ──────────────────────────────────────── -->
			{:else if kyc.stage === 'success'}
				<Dialog.Title class="mb-2 font-sans text-lg font-semibold tracking-tight">
					成功
				</Dialog.Title>
				<p class="mb-4 text-sm text-base-content/60">已完成身份认证。</p>
				<div class="flex justify-center py-4">
					<Check size={100} class="text-success" />
				</div>
				<div class="mt-4 flex justify-end">
					<button
						type="button"
						class="btn btn-primary"
						onclick={async () => {
							kyc.setOpen(false);
							await invalidateAll();
						}}
					>
						完成
					</button>
				</div>

				<!-- ─── FAILED stage ───────────────────────────────────────── -->
			{:else if kyc.stage === 'failed'}
				<Dialog.Title class="mb-2 font-sans text-lg font-semibold tracking-tight">
					失败
				</Dialog.Title>
				<p class="mb-4 text-sm text-base-content/60">提交身份认证失败，请重试。</p>
				<div class="flex justify-center py-4">
					<X size={100} class="text-error" />
				</div>
				<div class="mt-4 flex justify-end">
					<button type="button" class="btn btn-ghost" onclick={() => kyc.setOpen(false)}>
						关闭
					</button>
				</div>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
