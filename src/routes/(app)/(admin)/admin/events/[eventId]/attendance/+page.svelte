<script lang="ts">
	import dayjs from '$lib/dayjs';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	const checkedIn = $derived(data.attendees.filter((a) => !!a.checked_in_at).length);
</script>

<div>
	<div class="mb-4 flex items-center gap-3">
		<span class="text-sm text-base-content/60">出席名单 ({data.attendees.length})</span>
		<span class="badge badge-ghost font-mono badge-sm">
			已签到 {checkedIn} / {data.attendees.length}
		</span>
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
								{a.joined_at ? dayjs.utc(a.joined_at).format('MM-DD HH:mm') : '—'}
							</td>
							<td class="text-center">
								{#if a.kyc_status === 'pass'}
									<span class="text-success">✓</span>
								{:else if a.kyc_status === 'fail'}
									<span class="text-error">✗</span>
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
	{/if}
</div>
