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

// Access token lifetime must match the backend's JWT exp claim.
const ACCESS_TOKEN_LIFETIME_S = 300;
// Refresh proactively when ≤ this many seconds remain, so concurrent requests
// share one single-flight refresh call rather than racing on a near-expired token.
const PROACTIVE_REFRESH_BUFFER_S = 30;

/**
 * Decodes iat (issued-at, seconds) from a JWT payload without verifying the signature.
 * Used only for scheduling proactive refresh — never for authorization decisions.
 */
export function getJwtIat(jwt: string): number | null {
	try {
		const payload = Buffer.from(jwt.split('.')[1], 'base64url').toString();
		const parsed = JSON.parse(payload) as { iat?: unknown };
		return typeof parsed.iat === 'number' ? parsed.iat : null;
	} catch {
		return null;
	}
}

/** Returns true if the access token has ≤ PROACTIVE_REFRESH_BUFFER_S seconds remaining. */
export function isTokenAboutToExpire(jwt: string, nowMs = Date.now()): boolean {
	const iat = getJwtIat(jwt);
	if (iat === null) return false;
	const expiresAtMs = (iat + ACCESS_TOKEN_LIFETIME_S) * 1000;
	return nowMs >= expiresAtMs - PROACTIVE_REFRESH_BUFFER_S * 1000;
}

// Single-flight refresh: collapse concurrent refreshes keyed on the incoming refresh token.
const inFlight = new Map<string, Promise<TokenPair | null>>();

// Short-lived cache of recently-rotated tokens, keyed by the OLD refresh token.
// Handles the race where the browser sends a second request before receiving the
// Set-Cookie from a previous refresh response: both requests carry the same old
// refresh token, but the backend's grace window closes within milliseconds of the
// first rotation. The cache lets the second request reuse the result without a
// second backend call.
const recentlyRotated = new Map<string, { pair: TokenPair; expiresAt: number }>();
const ROTATION_CACHE_TTL_MS = 10_000;

export function __resetSingleFlight() {
	inFlight.clear();
	recentlyRotated.clear();
}

export async function refreshSingleFlight(
	refreshToken: string,
	fetcher: typeof fetch,
	origin: string
): Promise<TokenPair | null> {
	const cached = recentlyRotated.get(refreshToken);
	if (cached && cached.expiresAt > Date.now()) return cached.pair;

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
			const pair: TokenPair = {
				access_token: data.access_token,
				refresh_token: data.refresh_token
			};
			recentlyRotated.set(refreshToken, { pair, expiresAt: Date.now() + ROTATION_CACHE_TTL_MS });
			return pair;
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
