import type { RequestEvent } from '@sveltejs/kit';
import { createClient } from '$lib/api/client';
import { clearSessionCookies, refreshSingleFlight, setSessionCookies } from './session';

export function createApiClient(event: RequestEvent) {
	// Use the global `fetch`, NOT event.fetch. event.fetch short-circuits same-origin
	// requests back into the SvelteKit handler, which re-enters hooks.server.ts →
	// getUserInfo → event.fetch → … infinite recursion. Plain fetch goes through the
	// network to Vite's dev proxy (or Caddy in prod), which forwards to the backend
	// without re-entering SvelteKit.
	const client = createClient({
		baseUrl: `${event.url.origin}/app/api/v1`,
		fetch
	});

	client.interceptors.request.use((request) => {
		const token = event.locals.accessToken;
		if (token) request.headers.set('Authorization', `Bearer ${token}`);
		return request;
	});

	client.interceptors.response.use(async (response, request, options) => {
		if (response.status !== 401) return response;
		// Avoid recursion if the 401 came from the refresh endpoint itself.
		if (request.url.includes('/auth/refresh')) return response;

		const refresh = event.cookies.get('refresh_token');
		if (!refresh) return response;

		const fresh = await refreshSingleFlight(refresh, fetch, event.url.origin);
		if (!fresh) {
			clearSessionCookies(event.cookies);
			return response;
		}

		setSessionCookies(event.cookies, fresh);
		event.locals.accessToken = fresh.access_token;

		const retryHeaders = new Headers(request.headers);
		retryHeaders.set('Authorization', `Bearer ${fresh.access_token}`);
		return fetch(request.url, {
			method: request.method,
			headers: retryHeaders,
			body: (options.serializedBody ?? options.body) as BodyInit | null | undefined,
			signal: request.signal
		});
	});

	return client;
}
