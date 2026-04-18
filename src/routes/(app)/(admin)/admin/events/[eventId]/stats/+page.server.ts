import { getEventStats } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventStats({ client: api, query: { event_id: event.params.eventId } })
	);
	return { stats: result.data };
};
