import { getEventAttendance } from '$lib/api';
import type { ServiceEventAttendanceListResponse } from '$lib/api/types.gen';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getEventAttendance({ client: api, query: { event_id: event.params.eventId } })
	);
	// The generated type says data?: Array<...> but the actual response is
	// { items: Array<...>, total: number } — same mismatch the React reference
	// works around with an explicit cast (attendance-list.container.tsx:76).
	const inner = (result as unknown as { data?: { items?: ServiceEventAttendanceListResponse[] } })
		.data;
	return { attendees: inner?.items ?? [] };
};
