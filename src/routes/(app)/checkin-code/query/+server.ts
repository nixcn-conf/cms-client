import { error, json } from '@sveltejs/kit';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import { getEventCheckinQuery } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const event_id = event.url.searchParams.get('event_id');
	if (!event_id) throw error(400, 'event_id required');

	const api = createApiClient(event);
	const result = await callSdk(() => getEventCheckinQuery({ client: api, query: { event_id } }));

	if (isErr(result)) throw error(500, unwrapErr(result).message);
	return json({ checkin_at: unwrapOk(result).data?.checkin_at ?? null });
};
