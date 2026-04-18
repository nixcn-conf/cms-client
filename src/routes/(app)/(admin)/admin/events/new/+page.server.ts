import { fail, redirect } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { postEventCreate } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import { encodeEventBody } from '$lib/server/events';
import { eventSchema } from '$lib/schemas/events';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import type { EventFormData } from '$lib/schemas/events';
import type { PageServerLoad, Actions } from './$types';

// eventSchema uses .refine() which produces ZodEffects rather than ZodObject;
// superforms' ZodObjectType constraint doesn't accept ZodEffects directly.
const schema = eventSchema as unknown as ZodObjectType;

export const load: PageServerLoad = async () => {
	const form = await superValidate(zod(schema));
	return { form };
};

export const actions: Actions = {
	create: async (event) => {
		const form = await superValidate(event.request, zod(schema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const formData = form.data as unknown as EventFormData;
		const body = {
			...encodeEventBody(formData),
			// Lv30 cannot create official events
			type: event.locals.user!.permission_level < 40 ? ('party' as const) : formData.type
		};

		const result = await callSdk(() => postEventCreate({ client: api, body }));
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);

		const newId = unwrapOk(result).data!.event_id;
		redirect(303, `/app/admin/events/${newId}`);
	}
};
