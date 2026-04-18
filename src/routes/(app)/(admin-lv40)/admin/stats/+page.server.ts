import { getStatsGlobal } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() => getStatsGlobal({ client: api }));
	const stats = result.data!;
	return {
		totalUsers: stats.total_users ?? 0,
		eventJoinCheckin: stats.event_join_checkin ?? []
	};
};
