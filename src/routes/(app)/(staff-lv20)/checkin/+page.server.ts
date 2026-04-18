import { fail } from '@sveltejs/kit';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { postEventCheckinSubmit } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import type { Actions } from './$types';

export const actions: Actions = {
	submit: async (event) => {
		const fd = await event.request.formData();
		const checkin_code = fd.get('checkin_code') as string; // text input — never File; null caught below

		if (!checkin_code || !/^\d{6}$/.test(checkin_code)) {
			return fail(400, { message: '请输入6位签到码' });
		}

		const api = createApiClient(event);
		const result = await callSdk(() =>
			postEventCheckinSubmit({ client: api, body: { checkin_code } })
		);

		if (isErr(result)) {
			const e = unwrapErr(result);
			return fail(e.status || 400, { message: e.message });
		}
		return { success: true };
	}
};
