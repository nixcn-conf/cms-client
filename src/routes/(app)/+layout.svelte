<script lang="ts">
	import { page } from '$app/state';
	import { resolve, base } from '$app/paths';
	import { mainNav, secondaryNav } from '$lib/nav';
	import {
		BarChart2,
		Menu,
		LogOut,
		QrCode,
		User,
		Settings,
		Users,
		Sun,
		Moon
	} from '@lucide/svelte';
	import OnboardingDialog from '$lib/components/OnboardingDialog.svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import type { OnboardingInput } from '$lib/schemas/onboarding';
	let { data, children } = $props();

	const allNav = [...mainNav, ...secondaryNav];
	const initial = $derived((data.user?.email ?? '?').slice(0, 1).toUpperCase());

	let drawerOpen = $state(false);
</script>

<div class="drawer lg:drawer-open">
	<input id="app-drawer" type="checkbox" class="drawer-toggle" bind:checked={drawerOpen} />

	<!-- Main content area -->
	<div class="drawer-content flex flex-col">
		<div class="navbar sticky top-0 z-30 border-b border-base-300/60 bg-base-300">
			<div class="navbar-start">
				<label
					for="app-drawer"
					class="btn btn-square btn-ghost lg:hidden"
					aria-label="open sidebar"
				>
					<Menu class="size-5" />
				</label>
				<a class="btn font-display text-xl normal-case btn-ghost" href={resolve('/')}>NixCN CMS</a>
			</div>
			<div class="navbar-end gap-1">
				<form method="POST" action="{base}/theme">
					<input type="hidden" name="next_theme" value={data.theme === 'dark' ? 'light' : 'dark'} />
					<button type="submit" class="btn btn-circle btn-ghost" aria-label="切换主题">
						{#if data.theme === 'dark'}
							<Sun class="size-5" />
						{:else}
							<Moon class="size-5" />
						{/if}
					</button>
				</form>
				<div class="dropdown dropdown-end">
					{#if data.user?.avatar}
						<div
							tabindex="0"
							role="button"
							class="btn avatar btn-circle btn-ghost"
							aria-label="user menu"
						>
							<div class="w-10 rounded-full">
								<img src={data.user.avatar} alt={data.user.nickname ?? data.user.email} />
							</div>
						</div>
					{:else}
						<div
							tabindex="0"
							role="button"
							class="btn avatar avatar-placeholder btn-circle btn-ghost"
							aria-label="user menu"
						>
							<div class="w-10 rounded-full bg-neutral text-neutral-content">
								<span class="text-sm">{initial}</span>
							</div>
						</div>
					{/if}
					<ul
						tabindex="-1"
						class="dropdown-content menu z-10 mt-3 w-56 menu-sm rounded-box bg-base-100 p-2 shadow"
					>
						<li class="menu-title">
							<span class="truncate">{data.user?.email ?? ''}</span>
						</li>
						<li>
							<!-- /profile route ships with milestone 2; cast until then -->
							<a href={resolve('/profile' as '/')}><User class="size-4" />个人资料</a>
						</li>
						<li>
							<form method="POST" action={resolve('/logout')} class="w-full">
								<button type="submit" class="flex w-full cursor-pointer gap-2">
									<LogOut class="size-4" />登出
								</button>
							</form>
						</li>
					</ul>
				</div>
			</div>
		</div>
		<main class="flex-1 p-4 lg:p-6">{@render children()}</main>
	</div>

	<!-- Sidebar drawer: overlay on <lg (controlled by the checkbox + hamburger),
	     persistent expanded on ≥lg (lg:drawer-open). Pure-CSS viewport control —
	     no is-drawer-open/is-drawer-close variants needed. -->
	<div class="drawer-side z-40">
		<label for="app-drawer" class="drawer-overlay" aria-label="close sidebar"></label>
		<aside class="flex min-h-full w-64 flex-col bg-base-200">
			<ul class="menu w-full grow gap-1 menu-md p-2">
				{#each allNav as item (item.url)}
					{@const href = resolve(item.url as '/')}
					<li>
						<a
							{href}
							class:menu-active={page.url.pathname === href ||
								(item.url !== '/' && page.url.pathname.startsWith(href))}
							onclick={() => (drawerOpen = false)}
						>
							<item.icon class="size-4 shrink-0" />
							<span>{item.title}</span>
						</a>
					</li>
				{/each}
				{#if data.user?.permission_level >= 30}
					{@const adminHref = resolve('/admin/events' as '/')}
					<li class="mt-2 menu-title">
						<span class="font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-40">管理</span>
					</li>
					<li>
						<a
							href={adminHref}
							class:menu-active={page.url.pathname.startsWith(adminHref)}
							onclick={() => (drawerOpen = false)}
						>
							<Settings class="size-4 shrink-0" />
							<span>管理活动</span>
						</a>
					</li>
				{/if}
				{#if data.user?.permission_level >= 20}
					{@const checkinHref = resolve('/checkin' as '/')}
					<li class="mt-2 menu-title">
						<span class="font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-40">签到</span>
					</li>
					<li>
						<a
							href={checkinHref}
							class:menu-active={page.url.pathname.startsWith(checkinHref)}
							onclick={() => (drawerOpen = false)}
						>
							<QrCode class="size-4 shrink-0" />
							<span>扫码签到</span>
						</a>
					</li>
				{/if}
				{#if data.user?.permission_level >= 40}
					{@const usersHref = resolve('/admin/users' as '/')}
					{@const statsHref = resolve('/admin/stats' as '/')}
					<li class="mt-2 menu-title">
						<span class="font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-40">用户</span>
					</li>
					<li>
						<a
							href={usersHref}
							class:menu-active={page.url.pathname.startsWith(usersHref)}
							onclick={() => (drawerOpen = false)}
						>
							<Users class="size-4 shrink-0" />
							<span>用户管理</span>
						</a>
					</li>
					<li>
						<a
							href={statsHref}
							class:menu-active={page.url.pathname.startsWith(statsHref)}
							onclick={() => (drawerOpen = false)}
						>
							<BarChart2 class="size-4 shrink-0" />
							<span>全局统计</span>
						</a>
					</li>
				{/if}
			</ul>
		</aside>
	</div>

	<!-- LayoutData.onboardingForm is SuperValidated<Record<string,unknown>> due to the
	     ZodObjectType cast in +layout.server.ts — re-assert the concrete shape here. -->
	<OnboardingDialog
		needsOnboarding={data.needsOnboarding}
		onboardingForm={data.onboardingForm as unknown as SuperValidated<OnboardingInput>}
	/>
</div>
