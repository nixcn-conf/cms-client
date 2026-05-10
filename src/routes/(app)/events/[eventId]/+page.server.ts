import { fail } from '@sveltejs/kit';
import { isErr, isOk, unwrapErr, unwrapOk } from 'option-t/plain_result';
import { marked } from 'marked';
import {
	getAgendaMyList,
	getAgendaSchedule,
	getEventGuide,
	getEventInfo,
	patchAgendaUpdate,
	postAgendaSubmit,
	postEventJoin,
	postKycSession
} from '$lib/api';
import type { DataAgenda, DataAgendaDoc } from '$lib/api';
import { superValidate, setError } from 'sveltekit-superforms';
import type { SuperValidated } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { agendaItemSchema, agendaSubmitSchema } from '$lib/schemas/agenda';
import type { AgendaItemFormData, AgendaSubmitFormData } from '$lib/schemas/agenda';
import { createApiClient } from '$lib/server/api';
import { callSdk, loadSdk } from '$lib/server/errors';
import type { Actions, PageServerLoad } from './$types';

// sveltekit-superforms ZodObjectType constraint doesn't accept typed ZodObject directly
// in strict mode — cast required, same pattern as other pages in this project.
const itemSchema = agendaItemSchema as unknown as ZodObjectType;
const submitSchema = agendaSubmitSchema as unknown as ZodObjectType;

export const load: PageServerLoad = async (event) => {
	const api = createApiClient(event);

	// loadSdk throws SvelteKit error(status, msg) on failure.
	// A 404 from the backend becomes error(404, '该活动不存在或已被删除。') via normalizeSdkError.
	const eventData = await loadSdk(() =>
		getEventInfo({ client: api, query: { event_id: event.params.eventId } })
	);
	const ev = eventData.data!;

	// Decode base64 markdown server-side. Buffer is Node.js built-in; atob is browser-only.
	const descriptionHtml: string | null = ev.description
		? String(await marked.parse(Buffer.from(ev.description, 'base64').toString('utf-8')))
		: null;

	// Calls 2 + 3: both gated on is_joined and independent — fan out in parallel.
	let attendanceGuideHtml: string | null = null;
	let myAgendas: DataAgenda[] = [];
	if (ev.is_joined) {
		const [guide, agendaResult] = await Promise.all([
			callSdk(() => getEventGuide({ client: api, query: { event_id: event.params.eventId } })),
			callSdk(() => getAgendaMyList({ client: api, query: { event_id: event.params.eventId } }))
		]);
		if (isOk(guide)) {
			const raw = unwrapOk(guide).data?.attendance_guide;
			attendanceGuideHtml = raw
				? String(await marked.parse(Buffer.from(raw, 'base64').toString('utf-8')))
				: null;
		}
		// guide failure → attendanceGuideHtml stays null → card simply does not render.
		if (isOk(agendaResult)) {
			myAgendas = (unwrapOk(agendaResult).data ?? []).map((a) => ({
				...a,
				// Decode base64 description server-side so the edit dialog pre-fills
				// with readable text. Buffer is Node built-in; atob is browser-only.
				description: a.description
					? Buffer.from(a.description, 'base64').toString('utf-8')
					: undefined
			}));
		}
	}

	// Fourth call: published schedule — only fetch when is_agenda_published is true.
	// GET /agenda/schedule returns 403 when not published; guard to avoid the error.
	let agendaSchedule: Array<DataAgendaDoc & { descriptionHtml: string | null }> = [];
	if (ev.is_agenda_published) {
		const schedResult = await callSdk(() =>
			getAgendaSchedule({ client: api, query: { event_id: event.params.eventId } })
		);
		if (isOk(schedResult)) {
			agendaSchedule = await Promise.all(
				(unwrapOk(schedResult).data ?? []).map(async (item) => ({
					...item,
					descriptionHtml: item.description
						? String(await marked.parse(Buffer.from(item.description, 'base64').toString('utf-8')))
						: null
				}))
			);
		}
	}

	// Cast required: submitSchema is cast to ZodObjectType (strips generic info) so superValidate
	// infers Record<string,unknown>. Re-assert to the concrete type for downstream prop checking.
	const agendaForm = (await superValidate(
		zod(submitSchema)
	)) as SuperValidated<AgendaSubmitFormData>;

	return { ev, descriptionHtml, attendanceGuideHtml, myAgendas, agendaSchedule, agendaForm };
};

export const actions: Actions = {
	// Simple join (no KYC) and KYC-assisted join (after polling resolves).
	// kyc_id is optional; when present, backend validates the KYC session.
	join: async (event) => {
		const fd = await event.request.formData();
		const event_id = fd.get('event_id') as string;
		const kyc_id = (fd.get('kyc_id') as string) || undefined;

		const api = createApiClient(event);
		const result = await callSdk(() => postEventJoin({ client: api, body: { event_id, kyc_id } }));
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
		return {};
	},

	// Start a KYC session. Returns { status, kycId, redirectUri }.
	// 'success' means KYC passed synchronously (no redirect needed).
	// 'processing' means the user must visit redirectUri to complete verification.
	kycSession: async (event) => {
		const fd = await event.request.formData();
		const method = fd.get('method') as 'cnrid' | 'passport';

		const identityPayload =
			method === 'cnrid'
				? {
						legal_name: fd.get('name') as string,
						resident_id: fd.get('cnrid') as string
					}
				: {
						id: fd.get('passportId') as string
					};

		const api = createApiClient(event);
		const result = await callSdk(() =>
			postKycSession({
				client: api,
				body: {
					type: method,
					// Backend expects a base64-encoded JSON string of the identity fields only.
					// type is a separate top-level field; never include it in the encoded blob.
					identity: Buffer.from(JSON.stringify(identityPayload)).toString('base64')
				}
			})
		);
		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });

		const { status, kyc_id, redirect_uri } = unwrapOk(result).data!;
		return { status, kycId: kyc_id, redirectUri: redirect_uri };
	},

	submitAgenda: async (event) => {
		const raw = await event.request.formData();
		const form = await superValidate(raw, zod(submitSchema));
		if (!form.valid) return fail(400, { form });
		const fd = form.data as unknown as AgendaSubmitFormData;
		const eventId = event.params.eventId;

		const api = createApiClient(event);

		// Re-check blocking rules server-side (race-condition defence).
		const freshEvent = await callSdk(() =>
			getEventInfo({ client: api, query: { event_id: eventId } })
		);
		if (isErr(freshEvent)) return setError(form, '', unwrapErr(freshEvent).message);
		const freshEv = unwrapOk(freshEvent).data!;

		if (freshEv.is_agenda_published === true) {
			return setError(form, '', '议程已发布，无法再提交');
		}
		if (new Date() >= new Date(freshEv.start_time)) {
			return setError(form, '', '活动已开始，无法再提交议程');
		}

		// Count pending submissions.
		const myList = await callSdk(() =>
			getAgendaMyList({ client: api, query: { event_id: eventId } })
		);
		if (isErr(myList)) return setError(form, '', unwrapErr(myList).message);
		const pendingCount = (unwrapOk(myList).data ?? []).filter((a) => a.status === 'pending').length;
		if (pendingCount >= 5) {
			return setError(form, '', '您已提交 5 个待审核议程，请等待审核后再提交');
		}

		const fullDescription = `${fd.description}\n\n预计时间：${fd.estimatedTime} 分钟`;
		const result = await callSdk(() =>
			postAgendaSubmit({
				client: api,
				body: {
					event_id: eventId,
					name: fd.title,
					description: Buffer.from(fullDescription).toString('base64')
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	},

	editAgenda: async (event) => {
		// No blocking-rule re-check here: the spec allows editing a pending item even after
		// the submission window closes (e.g. agenda published, event started). Ownership and
		// immutability are enforced by the backend — a 403/404 surfaces via normalizeSdkError.
		const raw = await event.request.formData();
		const agenda_id = raw.get('agenda_id') as string;
		const form = await superValidate(raw, zod(itemSchema));
		if (!form.valid) return fail(400, { form });
		const fd = form.data as unknown as AgendaItemFormData;

		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchAgendaUpdate({
				client: api,
				body: {
					agenda_id,
					name: fd.title,
					description: Buffer.from(fd.description).toString('base64')
				}
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	}
};
