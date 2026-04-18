<script lang="ts">
	import { resolve } from '$app/paths';

	let {
		fields,
		score,
		userId
	}: {
		fields: { nickname: boolean; subtitle: boolean; avatar: boolean; bio: boolean };
		score: number;
		userId: string;
	} = $props();

	const CIRCUMFERENCE = 238.76; // 2π × 38
	const offset = $derived(CIRCUMFERENCE * (1 - score / 4));
	const pct = $derived(Math.round((score / 4) * 100));

	// Order matches design mockup: 昵称 → 头像 → 个性签名 → 个人简介
	const checklist = [
		{ key: 'nickname' as const, label: '昵称' },
		{ key: 'avatar' as const, label: '头像' },
		{ key: 'subtitle' as const, label: '个性签名' },
		{ key: 'bio' as const, label: '个人简介' }
	];
</script>

<div class="card h-full bg-base-300 card-border">
	<div class="card-body flex flex-col gap-4">
		<p class="flex-none font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">
			资料完善度
		</p>

		<!-- Progress ring -->
		<div class="flex justify-center">
			<div class="relative">
				<svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label="{pct}% 完成">
					<!-- Track -->
					<circle
						cx="55"
						cy="55"
						r="38"
						fill="none"
						stroke="currentColor"
						class="text-base-content/[0.06]"
						stroke-width="7"
					/>
					<!-- Progress -->
					<circle
						cx="55"
						cy="55"
						r="38"
						fill="none"
						stroke="var(--color-primary)"
						stroke-width="7"
						stroke-dasharray={CIRCUMFERENCE}
						stroke-dashoffset={offset}
						stroke-linecap="round"
						transform="rotate(-90 55 55)"
					/>
				</svg>
				<div class="absolute inset-0 flex flex-col items-center justify-center">
					<span class="font-mono text-[1.2rem] leading-none text-primary">{pct}%</span>
					<span class="mt-0.5 font-mono text-[0.55rem] text-base-content/30">完成</span>
				</div>
			</div>
		</div>

		<!-- Checklist -->
		<div class="flex flex-col gap-1.5">
			{#each checklist as item (item.key)}
				{@const done = fields[item.key]}
				<div
					class="flex items-center gap-2.5 rounded-md px-2.5 py-2
					{done ? '' : 'border border-base-300 bg-base-content/[0.03]'}"
				>
					{#if done}
						<div
							class="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"
						>
							<svg width="8" height="8" viewBox="0 0 10 10" fill="none" aria-hidden="true">
								<path
									d="M2 5l2.5 2.5L8 3"
									stroke="currentColor"
									stroke-width="1.5"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</div>
						<span class="text-sm text-base-content/50">{item.label}</span>
					{:else}
						<div
							class="size-4 shrink-0 rounded-full border border-dashed border-base-content/20"
						></div>
						<span class="text-sm">{item.label}</span>
					{/if}
				</div>
			{/each}
		</div>

		<!-- CTA -->
		<a href={resolve(`/profile/${userId}` as '/')} class="btn mt-auto w-full flex-none btn-ghost">
			完善资料 →
		</a>
	</div>
</div>
