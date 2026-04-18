/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
	setSessionCookies,
	clearSessionCookies,
	getJwtIat,
	isTokenAboutToExpire,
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

// A minimal JWT with a known iat. Header and signature are arbitrary (not verified here).
// Payload: { iat: 1000 } → base64url-encoded
const JWT_IAT_1000 = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ iat: 1000 })).toString('base64url')}.sig`;

describe('getJwtIat', () => {
	it('extracts iat from a well-formed JWT', () => {
		expect(getJwtIat(JWT_IAT_1000)).toBe(1000);
	});

	it('returns null for a malformed JWT', () => {
		expect(getJwtIat('not.a.jwt')).toBeNull();
		expect(getJwtIat('')).toBeNull();
	});
});

describe('isTokenAboutToExpire', () => {
	// Token lifetime = 300s, buffer = 30s → refresh window starts at iat+270s

	it('returns false when the token has more than 30s remaining', () => {
		// nowMs = (1000 + 269) * 1000 → 269s elapsed, 31s left
		expect(isTokenAboutToExpire(JWT_IAT_1000, (1000 + 269) * 1000)).toBe(false);
	});

	it('returns true when exactly at the refresh threshold', () => {
		// nowMs = (1000 + 270) * 1000 → 270s elapsed, 30s left — at threshold
		expect(isTokenAboutToExpire(JWT_IAT_1000, (1000 + 270) * 1000)).toBe(true);
	});

	it('returns true when the token has already expired', () => {
		expect(isTokenAboutToExpire(JWT_IAT_1000, (1000 + 310) * 1000)).toBe(true);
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

	it('serves cached result to a sequential caller that arrives after the first refresh completes', async () => {
		// Reproduces the production race: browser sends request B ~1s after request A,
		// both carrying the same old refresh token. By the time B arrives, A's refresh
		// has already completed and the backend has rotated the token, so B must reuse
		// A's result from the cache instead of hitting the backend again.
		const fakeFetch = vi.fn(
			async () =>
				new Response(JSON.stringify({ data: { access_token: 'new_a', refresh_token: 'new_r' } }), {
					status: 200
				})
		) as any;

		const first = await refreshSingleFlight('rt2', fakeFetch, 'http://test');
		// Second call arrives after the first completed — the in-flight entry is gone,
		// but the rotation cache should still have the result.
		const second = await refreshSingleFlight('rt2', fakeFetch, 'http://test');

		expect(fakeFetch).toHaveBeenCalledTimes(1);
		expect(second).toEqual(first);
	});
});
