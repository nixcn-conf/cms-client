import { getEventInfo, getEventGuide } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk } from '$lib/server/errors';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	const api = createApiClient(event);
	// Fetch event info and attendance guide in parallel
	const [infoResult, guideResult] = await Promise.all([
		loadSdk(() => getEventInfo({ client: api, query: { event_id: event.params.eventId } })),
		loadSdk(() => getEventGuide({ client: api, query: { event_id: event.params.eventId } }))
	]);
	const ev = infoResult.data!;
	// Decode base64 markdown for the edit form
	const description = ev.description ? Buffer.from(ev.description, 'base64').toString('utf-8') : '';
	const attendanceGuide = guideResult.data?.attendance_guide
		? Buffer.from(guideResult.data.attendance_guide, 'base64').toString('utf-8')
		: '';
	return { ev, description, attendanceGuide };
};
