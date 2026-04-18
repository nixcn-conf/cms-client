<script lang="ts">
	import { untrack } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { superForm } from 'sveltekit-superforms';
	import { Edit2 } from '@lucide/svelte';
	import { permissionLabel } from '$lib/permissions';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	// ── Inline edit state ──────────────────────────────────────────────────
	let editingUserId = $state<string | null>(null);

	const { form, enhance, message, errors } = untrack(() =>
		superForm(data.form, {
			onResult({ result }) {
				if (result.type === 'success') {
					editingUserId = null;
					invalidateAll();
				}
			}
		})
	);

	function startEdit(userId: string, currentLevel: number) {
		editingUserId = userId;
		$form.user_id = userId;
		$form.permission_level = currentLevel;
	}

	// ── URL helpers ────────────────────────────────────────────────────────
	// Returns "/admin/users?page=N&sort_by=...&sort_order=...&level=...".
	// Wrap in resolve(... as '/') at every call site so ESLint is satisfied.
	function buildPath(overrides: {
		page?: number;
		sort_by?: string;
		sort_order?: string;
		level?: number | undefined;
		clearLevel?: boolean;
	}): '/' {
		const sp = new SvelteURLSearchParams();
		sp.set('page', String(overrides.page ?? data.params.page));
		sp.set('sort_by', overrides.sort_by ?? data.params.sort_by);
		sp.set('sort_order', overrides.sort_order ?? data.params.sort_order);
		const level = overrides.clearLevel ? undefined : (overrides.level ?? data.params.level);
		if (level !== undefined) sp.set('level', String(level));
		return `/admin/users?${sp.toString()}` as '/';
	}

	function onLevelFilterChange(e: Event) {
		const val = (e.target as HTMLSelectElement).value;
		goto(
			val
				? resolve(buildPath({ level: Number(val), page: 1 }))
				: resolve(buildPath({ clearLevel: true, page: 1 }))
		);
	}

	// ── Derived ────────────────────────────────────────────────────────────
	const hasNextPage = $derived(
		(data.params.page - 1) * data.pageSize + data.users.length < data.total
	);

	function permissionBadgeClass(level: number): string {
		if (level === 0) return 'badge-error';
		if (level >= 40) return 'badge-primary';
		if (level >= 30) return 'badge-secondary';
		return 'badge-ghost';
	}
</script>

<div class="mx-auto max-w-6xl px-0 py-3 lg:px-4 lg:py-6">
	<div class="mb-6">
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">用户管理</h1>
		<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">Admin · Users</p>
	</div>

	<!-- Filter bar -->
	<div class="mb-4 flex items-center gap-3">
		<label class="font-mono text-xs text-base-content/50" for="level-filter">权限筛选</label>
		<select
			id="level-filter"
			class="select-bordered select select-sm"
			value={data.params.level !== undefined ? String(data.params.level) : ''}
			onchange={onLevelFilterChange}
		>
			<option value="">全部</option>
			<option value="0">封禁 (Lv0)</option>
			<option value="5">受限 (Lv5)</option>
			<option value="10">普通用户 (Lv10)</option>
			<option value="15">开发者 (Lv15)</option>
			<option value="20">签到管理员 (Lv20)</option>
			<option value="30">社区活动主办 (Lv30)</option>
		</select>
		<span class="font-mono text-xs text-base-content/30">共 {data.total} 人</span>
	</div>

	{#if $errors._errors?.[0] ?? $message}
		<div class="mb-4 alert alert-soft alert-error">
			<span>{$errors._errors?.[0] ?? $message}</span>
		</div>
	{/if}

	{#if data.users.length === 0}
		<div class="rounded-[--radius-box] border border-dashed border-base-300/50 py-16 text-center">
			<p class="font-mono text-sm text-base-content/30">暂无用户数据</p>
		</div>
	{:else}
		<div class="overflow-hidden rounded-[--radius-box] border border-base-300/40">
			<table class="table w-full table-zebra">
				<thead>
					<tr>
						<th>
							<a
								href={resolve(
									buildPath({
										sort_by: 'id',
										sort_order:
											data.params.sort_by === 'id' && data.params.sort_order === 'asc'
												? 'desc'
												: 'asc',
										page: 1
									})
								)}
								class="flex items-center gap-1 hover:text-base-content"
							>
								<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
									>用户名</span
								>
								{#if data.params.sort_by === 'id'}
									<span class="font-mono text-xs"
										>{data.params.sort_order === 'asc' ? '↑' : '↓'}</span
									>
								{/if}
							</a>
						</th>
						<th class="hidden md:table-cell">
							<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50">昵称</span>
						</th>
						<th class="hidden lg:table-cell">
							<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50">邮箱</span>
						</th>
						<th>
							<a
								href={resolve(
									buildPath({
										sort_by: 'permission_level',
										sort_order:
											data.params.sort_by === 'permission_level' && data.params.sort_order === 'asc'
												? 'desc'
												: 'asc',
										page: 1
									})
								)}
								class="flex items-center gap-1 hover:text-base-content"
							>
								<span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
									>权限等级</span
								>
								{#if data.params.sort_by === 'permission_level'}
									<span class="font-mono text-xs"
										>{data.params.sort_order === 'asc' ? '↑' : '↓'}</span
									>
								{/if}
							</a>
						</th>
						<th
							><span class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50">操作</span
							></th
						>
					</tr>
				</thead>
				<tbody>
					{#each data.users as user (user.user_id)}
						{@const isEditing = editingUserId === user.user_id}
						{@const isSelf = user.user_id === data.currentUserId}
						<tr>
							<!-- Avatar + username -->
							<td>
								<div class="flex items-center gap-2">
									{#if user.avatar}
										<div class="avatar">
											<div class="w-7 rounded-full">
												<img src={user.avatar} alt={user.username} />
											</div>
										</div>
									{:else}
										<div class="avatar avatar-placeholder">
											<div class="w-7 rounded-full bg-neutral text-xs text-neutral-content">
												<span>{(user.username ?? '?').slice(0, 1).toUpperCase()}</span>
											</div>
										</div>
									{/if}
									<span class="font-mono text-sm">{user.username}</span>
								</div>
							</td>

							<!-- Nickname -->
							<td class="hidden md:table-cell">
								<span class="font-sans text-sm text-base-content/70">{user.nickname ?? '—'}</span>
							</td>

							<!-- Email -->
							<td class="hidden lg:table-cell">
								<span class="font-mono text-xs text-base-content/50">{user.email}</span>
							</td>

							<!-- Permission level — view or inline edit -->
							<td>
								{#if isEditing}
									<select
										class="select-bordered select select-xs"
										bind:value={$form.permission_level}
									>
										{#each data.assignableLevels as level (level)}
											<option value={level}>{permissionLabel(level)} (Lv{level})</option>
										{/each}
									</select>
								{:else}
									<span
										class="badge badge-soft {permissionBadgeClass(
											user.permission_level ?? 0
										)} badge-sm"
									>
										<span class="md:hidden">Lv{user.permission_level ?? 0}</span>
										<span class="hidden md:inline"
											>{permissionLabel(user.permission_level ?? 0)}</span
										>
									</span>
								{/if}
							</td>

							<!-- Actions -->
							<td class="text-right">
								{#if isEditing}
									<form
										method="POST"
										action="?/updatePermission"
										use:enhance
										class="inline-flex gap-2"
									>
										<input type="hidden" name="user_id" bind:value={$form.user_id} />
										<input
											type="hidden"
											name="permission_level"
											bind:value={$form.permission_level}
										/>
										<button type="submit" class="btn btn-xs btn-primary">确认</button>
										<button
											type="button"
											class="btn btn-ghost btn-xs"
											onclick={() => (editingUserId = null)}>取消</button
										>
									</form>
								{:else if data.assignableLevels.length > 0 && !isSelf}
									<button
										class="btn btn-ghost btn-xs"
										onclick={() => startEdit(user.user_id!, user.permission_level ?? 0)}
										aria-label="编辑 {user.username} 权限"
									>
										<Edit2 class="size-3" />
									</button>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Pagination -->
		<div class="mt-4 flex items-center justify-between">
			<span class="font-mono text-xs text-base-content/40">
				第 {data.params.page} 页 · 共 {Math.ceil(data.total / data.pageSize)} 页
			</span>
			<div class="join">
				{#if data.params.page > 1}
					<a
						href={resolve(buildPath({ page: data.params.page - 1 }))}
						class="btn join-item btn-sm"
						aria-label="上一页">«</a
					>
				{/if}
				{#if hasNextPage}
					<a
						href={resolve(buildPath({ page: data.params.page + 1 }))}
						class="btn join-item btn-sm"
						aria-label="下一页">»</a
					>
				{/if}
			</div>
		</div>
	{/if}
</div>
