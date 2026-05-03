import { getEventAttendance } from '$lib/api';
import type { ServiceEventAttendanceListResponse } from '$lib/api/types.gen';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

const PAGE_SIZE = 50;

export const load: PageServerLoad = async (event) => {
	const rawPage = Number(event.url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventAttendance({
			client: api,
			query: {
				event_id: event.params.eventId,
				limit: PAGE_SIZE,
				offset: (page - 1) * PAGE_SIZE
			}
		})
	);
	// The generated type says data?: Array<...> but actual response is
	// { items: Array<...>, total: number } — same mismatch as admin users (c689848).
	const inner = (
		result as unknown as { data?: { items?: ServiceEventAttendanceListResponse[]; total?: number } }
	).data;

	return {
		attendees: inner?.items ?? [],
		total: inner?.total ?? 0,
		page,
		pageSize: PAGE_SIZE
	};
};
