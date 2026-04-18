import * as Sentry from '@sentry/sveltekit';
import type { Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { getUserInfo } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import {
	clearSessionCookies,
	isTokenAboutToExpire,
	refreshSingleFlight,
	setSessionCookies
} from '$lib/server/session';

export const handleError = Sentry.handleErrorWithSentry();

const appHandle: Handle = async ({ event, resolve }) => {
	event.locals.accessToken = event.cookies.get('access_token') ?? null;
	event.locals.user = null;

	if (event.locals.accessToken) {
		// Proactively rotate the token when it has ≤5s left. Without a backend grace
		// window, reactive 401-based refresh races when the browser sends concurrent
		// requests with the same about-to-expire token. Refreshing here, before any
		// API call, means all parallel load functions in this request already see a
		// freshly-issued token. The single-flight in refreshSingleFlight collapses
		// simultaneous refreshes from concurrent browser requests on the same pod.
		const refreshToken = event.cookies.get('refresh_token');
		if (refreshToken && isTokenAboutToExpire(event.locals.accessToken)) {
			const fresh = await refreshSingleFlight(refreshToken, fetch, event.url.origin);
			if (fresh) {
				setSessionCookies(event.cookies, fresh);
				event.locals.accessToken = fresh.access_token;
			} else {
				clearSessionCookies(event.cookies);
				event.locals.accessToken = null;
			}
		}

		if (event.locals.accessToken) {
			const api = createApiClient(event);
			const { data, error } = await getUserInfo({ client: api });
			if (!error) {
				event.locals.user = data?.data ?? null;
			}
			if (!event.locals.user) {
				event.locals.accessToken = null;
			}
		}
	}

	if (event.locals.user) {
		Sentry.getIsolationScope().setAttributes({
			'user.id': event.locals.user.user_id,
			'user.username': event.locals.user.username,
			'user.permission_level': event.locals.user.permission_level
		});
	}

	const theme = (event.cookies.get('theme') as 'dark' | 'light') ?? 'dark';
	return resolve(event, {
		transformPageChunk({ html }) {
			return html.replace('data-theme="dark"', `data-theme="${theme}"`);
		}
	});
};

export const handle = sequence(Sentry.sentryHandle(), appHandle);
