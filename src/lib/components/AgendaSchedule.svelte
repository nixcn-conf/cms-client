<script lang="ts">
	import dayjs from '$lib/dayjs';
	import { resolve } from '$app/paths';
	import type { ServiceAgendaAgendaListItem } from '$lib/api';

	type Item = ServiceAgendaAgendaListItem & { descriptionHtml: string | null };

	const { items }: { items: Item[] } = $props();

	const groupedByDay = $derived.by(() => {
		const groups: { day: string; dayItems: Item[] }[] = [];
		for (const item of items) {
			const day = dayjs.utc(item.start_time).format('M月D日');
			const group = groups.find((g) => g.day === day);
			if (group) {
				group.dayItems.push(item);
			} else {
				groups.push({ day, dayItems: [item] });
			}
		}
		return groups;
	});
</script>

<div class="card bg-base-300">
	<div class="card-body">
		<h2 class="card-title font-sans text-base">活动议程</h2>
		<div class="flex flex-col gap-4">
			{#each groupedByDay as group (group.day)}
				<div>
					<p class="mb-1 font-mono text-xs font-semibold text-base-content/50">{group.day}</p>
					<div class="divide-y divide-base-300">
						{#each group.dayItems as item (item.agenda_id)}
							<div class="flex gap-4 py-3">
								<!-- Time column -->
								<div class="w-16 shrink-0 text-right">
									<div class="font-mono text-xs text-primary">
										{dayjs.utc(item.start_time).format('HH:mm')}
									</div>
									<div class="font-mono text-xs text-base-content/40">
										– {dayjs.utc(item.end_time).format('HH:mm')}
									</div>
								</div>
								<!-- Content column -->
								<div class="min-w-0 flex-1">
									<div class="font-sans text-sm font-medium">{item.name}</div>
									{#if item.user_profile?.user_id}
										<p class="mt-0.5 text-xs text-base-content/50">
											<a
												href={resolve(`/profile/${item.user_profile.user_id}` as '/')}
												class="link link-hover"
											>
												{item.user_profile.nickname ?? item.user_profile.username}
											</a>
										</p>
									{/if}
									{#if item.descriptionHtml}
										<!-- eslint-disable svelte/no-at-html-tags -->
										<div class="prose prose-sm mt-1 max-w-none dark:prose-invert">
											{@html item.descriptionHtml}
										</div>
										<!-- eslint-enable svelte/no-at-html-tags -->
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>
