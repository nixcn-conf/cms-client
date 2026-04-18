import type { Handle } from '@sveltejs/kit';
import { getUserInfo } from '$lib/api';
import { createApiClient } from '$lib/server/api';

export const handle: Handle = async ({ event, resolve }) => {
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

	const theme = (event.cookies.get('theme') as 'dark' | 'light') ?? 'dark';
	return resolve(event, {
		transformPageChunk({ html }) {
			return html.replace('data-theme="dark"', `data-theme="${theme}"`);
		}
	});
};
