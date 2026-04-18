<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

<div class="hero min-h-screen bg-base-200">
	<div class="hero-content text-center">
		<div class="max-w-md">
			<div class="mb-4 badge badge-lg badge-error">Error {page.status}</div>
			<h1 class="text-5xl font-bold">出错了</h1>
			<p class="py-6 opacity-80">{page.error?.message ?? '发生未知错误'}</p>
			<a class="btn btn-primary" href={resolve('/')}>回到首页</a>
		</div>
	</div>
</div>
