<script lang="ts">
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { Pencil, Link } from '@lucide/svelte';
	import type { SuperForm } from 'sveltekit-superforms';
	import MarkdownEditor from './MarkdownEditor.svelte';
	import type { ServiceUserUserInfoData } from '$lib/api';
	import type { ProfileInput } from '$lib/schemas/profile';

	type Props = {
		user: ServiceUserUserInfoData;
		editable: boolean;
		form?: SuperForm<ProfileInput>;
		bioHtml: string | null;
		mode?: 'view' | 'edit';
	};

	let { user, editable, form, bioHtml, mode = $bindable('view') }: Props = $props();
	let copied = $state(false);

	const initial = $derived(
		(user.nickname ?? user.username ?? user.email).slice(0, 1).toUpperCase()
	);
	const profileUrl = $derived(`${page.url.origin}${base}/profile/${user.user_id}`);

	// Expose superforms stores at the script level so Svelte's $-prefix auto-subscription works.
	// These are only consumed in markup when mode === 'edit' && editable && form !== undefined.
	// Non-null cast is safe: the edit branch is only reached when form is defined (see {#if} guard).
	const formStore = $derived(form!.form);
	const errorsStore = $derived(form!.errors);
	const submittingStore = $derived(form!.submitting);

	async function copyProfileLink() {
		await navigator.clipboard.writeText(profileUrl);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="card overflow-hidden bg-base-300 card-border">
	<div class="p-6">
		<div class="flex flex-col gap-6 lg:flex-row lg:gap-8">
			<!-- Left column: avatar header + view/edit content -->
			<div class="flex flex-col gap-6 lg:w-max lg:min-w-100 lg:shrink-0">
				<!-- Header: avatar + name block + permission badge -->
				<div class="grid grid-cols-[auto_1fr] items-start gap-6">
					{#if user.avatar}
						<div class="avatar">
							<div class="w-24 rounded-full ring-2 ring-primary ring-offset-2 ring-offset-base-100">
								<img src={user.avatar} alt={user.nickname ?? user.email} />
							</div>
						</div>
					{:else}
						<div class="avatar avatar-placeholder">
							<div class="w-24 rounded-full bg-base-300 text-base-content">
								<span class="font-display text-4xl">{initial}</span>
							</div>
						</div>
					{/if}

					<div class="flex min-w-0 flex-col gap-1.5 pt-2">
						<h2 class="truncate font-sans text-2xl font-semibold tracking-tight">
							{user.nickname || user.username || user.email}
						</h2>
						{#if user.subtitle}
							<p class="font-sans text-sm text-base-content/60">{user.subtitle}</p>
						{/if}
					</div>
				</div>

				{#if mode === 'view' || !editable || !form}
					<!-- View mode: meta block + actions row -->
					<p class="flex items-center gap-3 font-display text-sm text-base-content/60">
						基本资料
						<span class="h-px flex-1 bg-base-300"></span>
					</p>

					<dl class="grid grid-cols-[auto_1fr] gap-x-10 gap-y-4">
						<dt class="pt-0.5 font-display text-sm text-base-content/60">邮箱</dt>
						<dd class="font-mono text-sm break-all">{user.email}</dd>

						<dt class="pt-0.5 font-display text-sm text-base-content/60">用户名</dt>
						<dd class="font-mono text-sm">{user.username}</dd>

						<dt class="pt-0.5 font-display text-sm text-base-content/60">公开资料</dt>
						<dd>
							<span class="badge badge-soft {user.allow_public ? 'badge-success' : 'badge-ghost'}">
								{user.allow_public ? '已公开' : '未公开'}
							</span>
						</dd>
					</dl>

					<div class="flex items-center justify-between gap-4 border-t border-base-300 pt-5">
						<button
							type="button"
							onclick={copyProfileLink}
							class="inline-flex items-center gap-1.5 rounded-[var(--radius-field)] border border-dashed border-base-300 px-2.5 py-1.5 font-mono text-xs tracking-widest text-base-content/60 uppercase transition hover:border-solid hover:text-base-content"
							class:!border-solid={copied}
							class:!border-success={copied}
							class:!text-success={copied}
						>
							<Link class="size-3" />
							{copied ? '已复制' : '复制主页链接'}
						</button>
						{#if editable}
							<button type="button" class="btn btn-primary" onclick={() => (mode = 'edit')}>
								<Pencil class="size-4" />编辑
							</button>
						{/if}
					</div>
				{:else}
					<!-- Edit mode -->
					<form method="POST" action="?/update" use:form.enhance class="flex flex-col gap-5">
						{#if $errorsStore?._errors?.length}
							<div class="alert alert-soft alert-error">{$errorsStore._errors.join('; ')}</div>
						{/if}

						<p class="flex items-center gap-3 font-display text-sm text-base-content/60">
							基本资料
							<span class="h-px flex-1 bg-base-300"></span>
						</p>

						<div class="flex flex-col gap-1.5">
							<label for="username" class="font-display text-sm text-base-content/60">用户名</label>
							<label class="input w-full" class:input-error={$errorsStore.username}>
								<span class="opacity-60">@</span>
								<input
									id="username"
									class="grow"
									name="username"
									bind:value={$formStore.username}
									minlength="5"
									maxlength="255"
								/>
							</label>
							{#if $errorsStore.username}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.username}</p>
							{:else}
								<p class="font-mono text-xs tracking-wider text-base-content/60">
									5–255 字符，仅限字母 / 数字 / 下划线
								</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1.5">
							<label for="nickname" class="font-display text-sm text-base-content/60">昵称</label>
							<label class="input w-full" class:input-error={$errorsStore.nickname}>
								<input
									id="nickname"
									class="grow"
									name="nickname"
									bind:value={$formStore.nickname}
									maxlength="24"
								/>
							</label>
							{#if $errorsStore.nickname}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.nickname}</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1.5">
							<label for="subtitle" class="font-display text-sm text-base-content/60">副标题</label>
							<label class="input w-full" class:input-error={$errorsStore.subtitle}>
								<input
									id="subtitle"
									class="grow"
									name="subtitle"
									bind:value={$formStore.subtitle}
									maxlength="128"
								/>
							</label>
							{#if $errorsStore.subtitle}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.subtitle}</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1.5">
							<label for="avatar" class="font-display text-sm text-base-content/60">头像 URL</label>
							<label class="input w-full" class:input-error={$errorsStore.avatar}>
								<Link class="size-4 opacity-50" />
								<input
									id="avatar"
									class="grow"
									name="avatar"
									type="url"
									placeholder="https://…"
									bind:value={$formStore.avatar}
								/>
							</label>
							{#if $errorsStore.avatar}
								<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.avatar}</p>
							{:else}
								<p class="font-mono text-xs tracking-wider text-base-content/60">
									可选。粘贴一个 http(s) 图片链接。
								</p>
							{/if}
						</div>

						<div class="flex items-center gap-3 border-y border-dashed border-base-300 py-3">
							<input
								type="checkbox"
								id="allowPublic"
								name="allowPublic"
								class="toggle toggle-primary"
								bind:checked={$formStore.allowPublic}
							/>
							<label for="allowPublic" class="cursor-pointer font-sans text-sm">
								允许其他人查看我的资料
							</label>
							<span class="ml-auto font-mono text-xs tracking-widest text-base-content/60">
								ALLOW_PUBLIC
							</span>
						</div>

						<div class="flex items-center justify-between gap-4 border-t border-base-300 pt-3">
							<span class="font-mono text-xs tracking-widest text-base-content/60 uppercase">
								未保存的更改
							</span>
							<div class="flex gap-2">
								<button type="button" class="btn btn-ghost" onclick={() => (mode = 'view')}>
									取消
								</button>
								<button type="submit" class="btn btn-primary" disabled={$submittingStore}>
									{#if $submittingStore}
										<span class="loading loading-sm loading-spinner"></span>
									{/if}
									保存
								</button>
							</div>
						</div>
						<!-- Bio lives in the right column (outside this <form> element), so the
						     MarkdownEditor textarea is NOT form-owned — browsers exclude out-of-form
						     controls from FormData. This hidden input mirrors $formStore.bio so the
						     value reaches the server action. The MarkdownEditor's textarea ALSO has
						     name="bio" but because it is outside <form>, it does not produce a
						     duplicate key in FormData. If the layout ever changes and the MarkdownEditor
						     moves inside this <form>, remove this hidden input first to avoid a
						     double-submission. -->
						<input type="hidden" name="bio" value={$formStore.bio} />
					</form>
				{/if}
			</div>

			<!-- Right column: bio -->
			<div
				class="relative min-h-48 flex-1 overflow-hidden rounded-[var(--radius-box)] border border-base-300"
			>
				{#if mode === 'edit' && editable && form}
					<div class="flex h-full flex-col gap-1.5 p-4">
						<p class="font-display text-sm text-base-content/60">个人简介</p>
						<MarkdownEditor
							name="bio"
							bind:value={$formStore.bio}
							placeholder="支持 Markdown 格式"
						/>
						{#if $errorsStore?.bio}
							<p class="font-mono text-xs tracking-wider text-error">{$errorsStore.bio}</p>
						{/if}
					</div>
				{:else if bioHtml}
					<div class="prose prose-sm max-w-none p-5 dark:prose-invert">
						<!-- eslint-disable svelte/no-at-html-tags -->
						{@html bioHtml}
						<!-- eslint-enable svelte/no-at-html-tags -->
					</div>
				{:else}
					<p
						class="absolute inset-0 flex items-center justify-center text-sm text-base-content/30 italic"
					>
						暂无简介
					</p>
				{/if}
			</div>
		</div>
	</div>
</div>
