<script lang="ts">
	import { resolve } from '$app/paths';
	import { CalendarDays, User } from '@lucide/svelte';
	let {
		user,
		joinedCount
	}: {
		user: { nickname?: string | null; username: string; email: string; user_id: string };
		joinedCount: number;
	} = $props();
</script>

<div class="card bg-base-300 card-border">
	<div class="card-body gap-5">
		<p class="font-mono text-[0.55rem] tracking-[0.2em] text-base-content/30 uppercase">欢迎回来</p>

		<div>
			<p class="font-display text-[1.45rem] leading-tight font-light">
				你好，<em class="font-normal text-primary not-italic">{user.nickname ?? user.username}</em>
			</p>
			<p class="mt-1 font-mono text-xs text-base-content/45">{user.email}</p>
		</div>

		<div>
			<p class="font-mono text-[1.55rem] leading-none text-primary">{joinedCount}</p>
			<p class="mt-0.5 text-[0.7rem] text-base-content/50">已加入活动</p>
		</div>

		<div class="grid grid-cols-2 gap-2">
			<a href={resolve('/events' as '/')} class="btn btn-ghost">
				<CalendarDays aria-hidden="true" class="size-4" />浏览活动
			</a>
			<a href={resolve(`/profile/${user.user_id}` as '/')} class="btn btn-ghost">
				<User aria-hidden="true" class="size-4" />个人资料
			</a>
		</div>
	</div>
</div>
