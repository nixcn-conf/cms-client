import { LayoutDashboard, CalendarDays, User } from '@lucide/svelte';
import type { Component } from 'svelte';

export type NavItem = {
	title: string;
	url: string;
	icon: Component;
};

export const mainNav: NavItem[] = [
	{ title: '工作台', url: '/', icon: LayoutDashboard },
	{ title: '活动列表', url: '/events', icon: CalendarDays }
];

export const secondaryNav: NavItem[] = [{ title: '个人资料', url: '/profile', icon: User }];
