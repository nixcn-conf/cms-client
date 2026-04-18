import * as Sentry from '@sentry/sveltekit';
import type { Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { getUserInfo } from '$lib/api';
import { createApiClient } from '$lib/server/api';

export const handleError = Sentry.handleErrorWithSentry();

const appHandle: Handle = async ({ event, resolve }) => {
	event.locals.accessToken = event.cookies.get('access_token') ?? null;
	event.locals.user = null;

	if (event.locals.accessToken) {
		const api = createApiClient(event);
		// getUserInfo goes through the interceptor, which refreshes + retries on 401.
		const { data, error } = await getUserInfo({ client: api });
		if (!error) {
			event.locals.user = data?.data ?? null;
		}
		if (!event.locals.user) {
			event.locals.accessToken = null;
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
