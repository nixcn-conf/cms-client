<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import dayjs from '$lib/dayjs';
	import type { PageData } from './$types';

	// KYC field shapes — kyc_info is typed as unknown in the generated SDK
	interface PassportInfo {
		given_names: string;
		surname: string;
		nationality: string;
		date_of_birth: string;
		document_type: string;
		document_number: string;
		expiry_date: string;
	}

	interface CnridInfo {
		legal_name: string;
		resident_id: string;
	}

	const { data }: { data: PageData } = $props();

	const totalPages = $derived(Math.ceil(data.total / data.pageSize));
	const hasNextPage = $derived(
		(data.page - 1) * data.pageSize + data.attendees.length < data.total
	);

	// bind:this does not require $state for element refs in Svelte 5 runes mode
	let kycDialog: HTMLDialogElement | undefined;
	let kycTarget = $state<(typeof data.attendees)[0] | null>(null);

	function openKyc(a: (typeof data.attendees)[0]) {
		kycTarget = a;
		kycDialog?.showModal();
	}
</script>

<div>
	<div class="mb-4">
		<span class="text-sm text-base-content/60">出席名单 ({data.total})</span>
	</div>

	{#if data.attendees.length === 0}
		<div class="card bg-base-100 card-border">
			<div class="card-body items-center text-center">
				<p class="text-base-content/50">暂无出席记录。</p>
			</div>
		</div>
	{:else}
		<div class="overflow-x-auto">
			<table class="table table-sm">
				<thead>
					<tr>
						<th>用户名</th>
						<th>报名时间</th>
						<th class="text-center">KYC</th>
						<th class="text-center">签到</th>
					</tr>
				</thead>
				<tbody>
					{#each data.attendees as a (a.attendance_id)}
						<tr>
							<td class="font-mono text-sm">{a.user_info.nickname ?? a.user_info.username}</td>
							<td class="font-mono text-xs text-base-content/50">
								{a.joined_at ? dayjs(a.joined_at).format('MM-DD HH:mm') : '—'}
							</td>
							<td class="text-center">
								{#if a.kyc_info != null}
									<button class="btn font-mono btn-ghost btn-xs" onclick={() => openKyc(a)}>
										KYC 信息
									</button>
								{:else}
									<span class="text-base-content/30">—</span>
								{/if}
							</td>
							<td class="text-center">
								{#if a.checked_in_at}
									<span class="text-success">✓</span>
								{:else}
									<span class="text-base-content/30">—</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Pagination — mirrors admin/users pattern; hidden when only one page -->
		{#if totalPages > 1}
			<div class="mt-4 flex items-center justify-between">
				<span class="font-mono text-xs text-base-content/40">
					第 {data.page} 页 · 共 {totalPages} 页
				</span>
				<div class="join">
					{#if data.page > 1}
						<a
							href={resolve(
								`/admin/events/${page.params.eventId}/attendance?page=${data.page - 1}` as '/'
							)}
							class="btn join-item btn-sm"
							aria-label="上一页">«</a
						>
					{/if}
					{#if hasNextPage}
						<a
							href={resolve(
								`/admin/events/${page.params.eventId}/attendance?page=${data.page + 1}` as '/'
							)}
							class="btn join-item btn-sm"
							aria-label="下一页">»</a
						>
					{/if}
				</div>
			</div>
		{/if}
	{/if}
</div>

<!-- KYC detail modal — closed by clicking the backdrop (form method="dialog") -->
<dialog bind:this={kycDialog} class="modal">
	<div class="modal-box">
		{#if kycTarget != null}
			<h3 class="mb-4 font-bold">
				KYC 信息 — <span class="font-mono"
					>{kycTarget.user_info.nickname ?? kycTarget.user_info.username}</span
				>
			</h3>
			{#if kycTarget.kyc_type === 'passport'}
				{@const info = kycTarget.kyc_info as unknown as PassportInfo}
				<div class="divide-y rounded-box border text-sm">
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">名</span><span class="font-mono"
							>{info.given_names || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">姓</span><span class="font-mono"
							>{info.surname || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">国籍</span><span class="font-mono"
							>{info.nationality || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">出生日期</span><span class="font-mono"
							>{info.date_of_birth || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">证件类型</span><span class="font-mono"
							>{info.document_type || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">证件号码</span><span class="font-mono"
							>{info.document_number || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">到期日期</span><span class="font-mono"
							>{info.expiry_date || '—'}</span
						>
					</div>
				</div>
			{:else if kycTarget.kyc_type === 'cnrid'}
				{@const info = kycTarget.kyc_info as unknown as CnridInfo}
				<div class="divide-y rounded-box border text-sm">
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">姓名</span><span class="font-mono"
							>{info.legal_name || '—'}</span
						>
					</div>
					<div class="grid grid-cols-2 gap-2 px-3 py-2">
						<span class="text-base-content/50">身份证号</span><span class="font-mono"
							>{info.resident_id || '—'}</span
						>
					</div>
				</div>
			{:else}
				<pre class="overflow-auto rounded-box bg-base-200 p-4 text-xs">{JSON.stringify(
						kycTarget.kyc_info,
						null,
						2
					)}</pre>
			{/if}
		{/if}
	</div>
	<form method="dialog" class="modal-backdrop">
		<button>close</button>
	</form>
</dialog>
