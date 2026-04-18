import { getEventList } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventList({ client: api, query: { offset: 0, limit: 50 } })
	);
	return { events: result.data?.items ?? [] };
};
