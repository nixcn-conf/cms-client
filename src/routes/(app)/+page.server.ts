import { getEventList } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import { deriveWorkbench, deriveProfileFields } from '$lib/workbench';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);

	// Fatal: if the event list fails, show the error page rather than a broken dashboard.
	const result = await loadSdk(() =>
		getEventList({
			client: api,
			query: { offset: 0, limit: 50, sort_by: 'start_time', sort_order: 'asc' }
		})
	);
	const items = result.data?.items ?? [];
	const now = new Date();

	const { joinedCount, currentEvent, upcomingEvents } = deriveWorkbench(items, now);

	// event.locals.user is always set here — the (app) layout guard redirects
	// anonymous requests to /authorize before reaching this load.
	const { fields: profileFields, score: profileScore } = deriveProfileFields(event.locals.user!);

	return { joinedCount, currentEvent, upcomingEvents, profileFields, profileScore };
};
