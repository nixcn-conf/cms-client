<script lang="ts">
	import { MailCheck } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	let { data } = $props();
</script>

<div class="hero min-h-svh bg-base-200">
	<div class="hero-content w-full max-w-md">
		<div class="card w-full bg-base-100 shadow-xl card-border">
			<div class="card-body items-center gap-4 text-center">
				<div class="rounded-full bg-success/10 p-4 text-success">
					<MailCheck class="size-8" />
				</div>
				<h2 class="card-title font-display">登录链接已发送</h2>
				<p class="opacity-80">
					我们已向 <span class="font-mono font-semibold">{data.email}</span> 发送了登录链接, 请在邮箱中点击链接完成登录。
				</p>
				<p class="text-xs opacity-60">没有收到?请检查垃圾邮件文件夹。</p>
				<div class="card-actions">
					<a class="btn btn-ghost btn-sm" href={resolve('/authorize')}>使用其他邮箱</a>
				</div>
			</div>
		</div>
	</div>
</div>
