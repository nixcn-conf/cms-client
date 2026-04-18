<script lang="ts">
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<div class="mx-auto max-w-6xl px-0 py-3 lg:px-4 lg:py-6">
	<div class="mb-6">
		<h1 class="font-sans text-[1.75rem] font-semibold tracking-tight">全局统计</h1>
		<p class="font-mono text-[0.6rem] tracking-[0.2em] uppercase opacity-35">Admin · Stats</p>
	</div>

	<div class="stats mb-8 shadow">
		<div class="stat">
			<div class="stat-title">总用户数</div>
			<div class="stat-value">{data.totalUsers.toLocaleString()}</div>
		</div>
	</div>

	<h2 class="mb-3 font-sans text-base font-semibold">活动报名与签到</h2>

	{#if data.eventJoinCheckin.length === 0}
		<p class="font-mono text-sm text-base-content/50">暂无活动数据</p>
	{:else}
		<div class="overflow-hidden rounded-[--radius-box] border border-base-300/40">
			<table class="table w-full table-zebra">
				<thead>
					<tr>
						<th class="font-mono text-[0.6rem] tracking-widest uppercase opacity-50">活动名称</th>
						<th class="text-right font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
							>报名</th
						>
						<th class="text-right font-mono text-[0.6rem] tracking-widest uppercase opacity-50"
							>签到</th
						>
					</tr>
				</thead>
				<tbody>
					{#each data.eventJoinCheckin as ev (ev.event_id)}
						<tr>
							<td class="font-sans text-sm">{ev.name ?? ev.event_id}</td>
							<td class="text-right font-mono text-sm">{ev.join_count ?? 0}</td>
							<td class="text-right font-mono text-sm">{ev.checkin_count ?? 0}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
