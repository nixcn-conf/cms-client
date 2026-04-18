import { fail, redirect } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { patchEventUpdate, deleteEventDelete } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import { encodeEventBody } from '$lib/server/events';
import { eventSchema } from '$lib/schemas/events';
import { isErr, unwrapErr } from 'option-t/plain_result';
import type { EventFormData } from '$lib/schemas/events';
import type { PageServerLoad, Actions } from './$types';

// eventSchema uses .refine() which produces ZodEffects rather than ZodObject;
// superforms' ZodObjectType constraint doesn't accept ZodEffects directly.
const schema = eventSchema as unknown as ZodObjectType;

// datetime-local inputs require 'YYYY-MM-DDTHH:mm'; the API returns full ISO strings
// like '2026-06-01T09:00:00Z'. Slicing to 16 chars gives the right format regardless
// of whether the backend appends seconds, a Z, or an offset.
function toDatetimeLocal(s: string | undefined | null): string {
	return s ? s.slice(0, 16) : '';
}

export const load: PageServerLoad = async ({ parent }) => {
	const { ev, description, attendanceGuide } = await parent();
	const form = await superValidate(
		{
			name: ev.name ?? '',
			subtitle: ev.subtitle ?? '',
			start_time: toDatetimeLocal(ev.start_time),
			end_time: toDatetimeLocal(ev.end_time),
			quota: ev.quota,
			type: (ev.type as 'official' | 'party') ?? 'party',
			enable_kyc: ev.enable_kyc ?? false,
			is_agenda_published: ev.is_agenda_published ?? false,
			thumbnail: ev.thumbnail ?? '',
			description,
			attendanceGuide
		},
		zod(schema)
	);
	return { form };
};

export const actions: Actions = {
	update: async (event) => {
		const form = await superValidate(event.request, zod(schema));
		if (!form.valid) return fail(400, { form });

		const api = createApiClient(event);
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const formData = form.data as unknown as EventFormData;
		const encoded = encodeEventBody(formData);
		// ServiceEventEventUpdateData does not include `type` or `enable_kyc` — strip them
		// eslint-disable-next-line @typescript-eslint/no-unused-vars
		const { type: _type, enable_kyc: _enable_kyc, ...updateFields } = encoded;
		const body = {
			event_id: event.params.eventId,
			...updateFields
		};

		const result = await callSdk(() => patchEventUpdate({ client: api, body }));
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	delete: async (event) => {
		const api = createApiClient(event);
		const result = await callSdk(() =>
			deleteEventDelete({ client: api, body: { event_id: event.params.eventId } })
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
		redirect(303, '/app/admin/events');
	}
};
