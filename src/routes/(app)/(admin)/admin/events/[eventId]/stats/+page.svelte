<script lang="ts">
	import type { PageData } from './$types';
	const { data }: { data: PageData } = $props();
</script>

<div>
	<!-- Four stat cards: large monospaced numerals, inset gradient accent -->
	<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
		{#each [{ value: data.stats?.join_count ?? 0, label: '已报名', color: 'text-primary', bg: 'from-primary/15 via-primary/5 to-transparent' }, { value: data.stats?.kyc_pass_rate != null ? `${Math.round(data.stats.kyc_pass_rate * 100)}%` : '—', label: 'KYC 通过率', color: 'text-secondary', bg: 'from-secondary/15 via-secondary/5 to-transparent' }, { value: data.stats?.checkin_count ?? 0, label: '已签到', color: 'text-warning', bg: 'from-warning/15 via-warning/5 to-transparent' }, { value: data.stats?.agenda_submission_count ?? 0, label: '议程提交', color: 'text-accent', bg: 'from-accent/15 via-accent/5 to-transparent' }] as stat (stat.label)}
			<div
				class="relative overflow-hidden rounded-[--radius-box] border border-base-300/30 bg-base-100 px-6 py-8 text-center"
			>
				<div class="pointer-events-none absolute inset-0 bg-gradient-to-br {stat.bg}"></div>
				<div class="relative">
					<div class="font-mono text-5xl leading-none font-bold tabular-nums {stat.color}">
						{stat.value}
					</div>
					<div
						class="mt-3 font-mono text-[0.6rem] tracking-[0.22em] text-base-content/35 uppercase"
					>
						{stat.label}
					</div>
				</div>
			</div>
		{/each}
	</div>
	<p class="mt-4 text-center font-mono text-[0.62rem] tracking-wide text-base-content/25">
		最后更新：加载时 · 刷新页面获取最新数据
	</p>
</div>
