import { json } from '@sveltejs/kit';
import { isErr, unwrapOk } from 'option-t/plain_result';
import { postKycQuery } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const fd = await event.request.formData();
	const kyc_id = fd.get('kyc_id') as string;

	const api = createApiClient(event);
	const result = await callSdk(() => postKycQuery({ client: api, body: { kyc_id } }));

	if (isErr(result)) return json({ status: 'failed' });
	return json({ status: unwrapOk(result).data?.status ?? 'failed' });
};
