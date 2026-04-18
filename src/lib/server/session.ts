import type { Cookies } from '@sveltejs/kit';

export type TokenPair = { access_token: string; refresh_token: string };

const COOKIE_OPTS = {
	httpOnly: true,
	secure: true,
	sameSite: 'lax',
	path: '/app'
} as const;

export function setSessionCookies(cookies: Cookies, tokens: TokenPair) {
	cookies.set('access_token', tokens.access_token, COOKIE_OPTS);
	cookies.set('refresh_token', tokens.refresh_token, COOKIE_OPTS);
}

export function clearSessionCookies(cookies: Cookies) {
	cookies.delete('access_token', { path: '/app' });
	cookies.delete('refresh_token', { path: '/app' });
	cookies.delete('oauth_state', { path: '/app' });
}

export function setOAuthStateCookie(cookies: Cookies, state: string) {
	cookies.set('oauth_state', state, { ...COOKIE_OPTS, maxAge: 600 });
}

// Single-flight refresh: collapse concurrent refreshes keyed on the incoming refresh token.
const inFlight = new Map<string, Promise<TokenPair | null>>();

export function __resetSingleFlight() {
	inFlight.clear();
}

export async function refreshSingleFlight(
	refreshToken: string,
	fetcher: typeof fetch,
	origin: string
): Promise<TokenPair | null> {
	const existing = inFlight.get(refreshToken);
	if (existing) return existing;

	const promise = (async (): Promise<TokenPair | null> => {
		try {
			const res = await fetcher(`${origin}/app/api/v1/auth/refresh`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ refresh_token: refreshToken })
			});
			if (!res.ok) {
				console.warn('[session] token refresh rejected', { status: res.status });
				return null;
			}
			const body = await res.json();
			const data = body?.data;
			if (!data?.access_token || !data?.refresh_token) {
				console.warn('[session] token refresh response missing token pair');
				return null;
			}
			return { access_token: data.access_token, refresh_token: data.refresh_token };
		} catch (err) {
			console.warn('[session] token refresh threw', {
				error: err instanceof Error ? err.message : String(err)
			});
			return null;
		} finally {
			inFlight.delete(refreshToken);
		}
	})();

	inFlight.set(refreshToken, promise);
	return promise;
}
