/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
	setSessionCookies,
	clearSessionCookies,
	refreshSingleFlight,
	__resetSingleFlight
} from './session';
import type { Cookies } from '@sveltejs/kit';

function mockCookies() {
	const store = new Map<string, { value: string; opts: any }>();
	return {
		get: (name: string) => store.get(name)?.value,
		set: vi.fn((name: string, value: string, opts: any) => store.set(name, { value, opts })),
		delete: vi.fn((name: string, _opts: any) => store.delete(name)),
		getAll: () => [...store.entries()].map(([name, { value }]) => ({ name, value })),
		serialize: () => ''
	} as unknown as Cookies & { set: any; delete: any };
}

describe('setSessionCookies', () => {
	it('sets access_token and refresh_token with secure httpOnly attributes', () => {
		const cookies = mockCookies();
		setSessionCookies(cookies, { access_token: 'a', refresh_token: 'r' });
		expect(cookies.set).toHaveBeenCalledWith(
			'access_token',
			'a',
			expect.objectContaining({
				httpOnly: true,
				secure: true,
				sameSite: 'lax',
				path: '/app'
			})
		);
		expect(cookies.set).toHaveBeenCalledWith(
			'refresh_token',
			'r',
			expect.objectContaining({
				httpOnly: true,
				secure: true,
				sameSite: 'lax',
				path: '/app'
			})
		);
	});
});

describe('clearSessionCookies', () => {
	it('deletes access_token, refresh_token, and oauth_state', () => {
		const cookies = mockCookies();
		clearSessionCookies(cookies);
		expect(cookies.delete).toHaveBeenCalledWith('access_token', { path: '/app' });
		expect(cookies.delete).toHaveBeenCalledWith('refresh_token', { path: '/app' });
		expect(cookies.delete).toHaveBeenCalledWith('oauth_state', { path: '/app' });
	});
});

describe('refreshSingleFlight', () => {
	beforeEach(() => __resetSingleFlight());

	it('calls refresh once when two callers race with the same token', async () => {
		let calls = 0;
		const fakeFetch = vi.fn(async () => {
			calls++;
			await new Promise((r) => setTimeout(r, 10));
			return new Response(
				JSON.stringify({ data: { access_token: 'new_a', refresh_token: 'new_r' } }),
				{ status: 200 }
			);
		}) as any;
		const [a, b] = await Promise.all([
			refreshSingleFlight('rt', fakeFetch, 'http://test'),
			refreshSingleFlight('rt', fakeFetch, 'http://test')
		]);
		expect(calls).toBe(1);
		expect(a).toEqual({ access_token: 'new_a', refresh_token: 'new_r' });
		expect(b).toEqual(a);
	});

	it('returns null and clears the in-flight entry on non-2xx', async () => {
		const fakeFetch = vi.fn(async () => new Response('', { status: 401 })) as any;
		const first = await refreshSingleFlight('bad', fakeFetch, 'http://test');
		const second = await refreshSingleFlight('bad', fakeFetch, 'http://test');
		expect(first).toBeNull();
		expect(second).toBeNull();
		expect(fakeFetch).toHaveBeenCalledTimes(2);
	});
});
