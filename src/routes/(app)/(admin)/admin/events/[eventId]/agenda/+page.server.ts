import { fail } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import {
	getAgendaList,
	getEventInfo,
	patchAgendaUpdate,
	patchAgendaSchedule,
	patchAgendaReview
} from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { loadSdk, callSdk } from '$lib/server/errors';
import {
	agendaItemSchema,
	agendaScheduleSchema,
	agendaApproveSchema,
	validateAgendaTimeRange
} from '$lib/schemas/agenda';
import type {
	AgendaItemFormData,
	AgendaScheduleFormData,
	AgendaApproveFormData
} from '$lib/schemas/agenda';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import type { PageServerLoad, Actions } from './$types';

// sveltekit-superforms ZodObjectType constraint doesn't accept typed ZodObject directly
// in strict mode — cast required, same pattern as other pages in this project.
const itemSchema = agendaItemSchema as unknown as ZodObjectType;
const schedSchema = agendaScheduleSchema as unknown as ZodObjectType;
const apprvSchema = agendaApproveSchema as unknown as ZodObjectType;

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);
	const listResp = await loadSdk(() =>
		getAgendaList({ client: api, query: { event_id: event.params.eventId } })
	);
	const updateForm = await superValidate(zod(itemSchema));
	const scheduleForm = await superValidate(zod(schedSchema));
	const approveForm = await superValidate(zod(apprvSchema));
	// Descriptions are base64-encoded by the backend; decode for display.
	const items = (listResp.data ?? []).map((item) => ({
		...item,
		description: item.description ? Buffer.from(item.description, 'base64').toString('utf-8') : ''
	}));
	return { items, updateForm, scheduleForm, approveForm };
};

export const actions: Actions = {
	update: async (event) => {
		const raw = await event.request.formData();
		// Extract agenda_id before passing to superValidate (superValidate reads the stream)
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(itemSchema));
		if (!form.valid) return fail(400, { form });
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const fd = form.data as unknown as AgendaItemFormData;
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaUpdate({
				client: api,
				body: {
					agenda_id,
					name: fd.title,
					// Backend stores description as base64; encode before sending.
					description: fd.description ? Buffer.from(fd.description).toString('base64') : undefined
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	// Rejection is the terminal admin action for unwanted submissions.
	// Used for both pending (拒绝) and approved (移除) items — same API call either way.
	reject: async (event) => {
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaReview({
				client: api,
				body: {
					agenda_id,
					event_id: event.params.eventId,
					status: 'rejected'
				}
			})
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
	},

	// Approve a pending agenda item and immediately schedule its time slot.
	// Two sequential SDK calls: review → approved, then schedule start/end.
	// Server re-validates that the slot falls within the event's time bounds.
	approve: async (event) => {
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(apprvSchema));
		if (!form.valid) return fail(400, { form });
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const fd = form.data as unknown as AgendaApproveFormData;
		const api = createApiClient(event);

		// Server-side event-range check — defends against clock skew and direct POSTs.
		const evResult = await callSdk(() =>
			getEventInfo({ client: api, query: { event_id: event.params.eventId } })
		);
		if (isErr(evResult)) return setError(form, '', '无法获取活动信息');
		const ev = unwrapOk(evResult).data;
		if (!ev) return setError(form, '', '无法获取活动信息');
		const rangeErr = validateAgendaTimeRange(
			fd.start_time,
			fd.end_time,
			ev.start_time,
			ev.end_time
		);
		if (rangeErr) return setError(form, '', rangeErr);

		// Step 1: set status to approved
		const reviewResult = await callSdk(() =>
			patchAgendaReview({
				client: api,
				body: { agenda_id, event_id: event.params.eventId, status: 'approved' }
			})
		);
		if (isErr(reviewResult)) return setError(form, '', unwrapErr(reviewResult).message);

		// Step 2: assign the time slot
		const schedResult = await callSdk(() =>
			patchAgendaSchedule({
				client: api,
				body: {
					agenda_id,
					start_time: new Date(fd.start_time).toISOString(),
					end_time: new Date(fd.end_time).toISOString()
				}
			})
		);
		if (isErr(schedResult)) return setError(form, '', unwrapErr(schedResult).message);

		return { form };
	},

	// Reschedule an already-approved agenda item.
	// Server re-validates event-range bounds before calling the API.
	schedule: async (event) => {
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(schedSchema));
		if (!form.valid) return fail(400, { form });
		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert the real shape.
		const fd = form.data as unknown as AgendaScheduleFormData;
		const api = createApiClient(event);

		// Server-side event-range check
		const evResult = await callSdk(() =>
			getEventInfo({ client: api, query: { event_id: event.params.eventId } })
		);
		if (isErr(evResult)) return setError(form, '', '无法获取活动信息');
		const ev = unwrapOk(evResult).data;
		if (!ev) return setError(form, '', '无法获取活动信息');
		const rangeErr = validateAgendaTimeRange(
			fd.start_time,
			fd.end_time,
			ev.start_time,
			ev.end_time
		);
		if (rangeErr) return setError(form, '', rangeErr);

		// datetime-local values are 'YYYY-MM-DDTHH:mm'; backend requires RFC3339.
		const result = await callSdk(() =>
			patchAgendaSchedule({
				client: api,
				body: {
					agenda_id,
					start_time: new Date(fd.start_time).toISOString(),
					end_time: new Date(fd.end_time).toISOString()
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	}
};
