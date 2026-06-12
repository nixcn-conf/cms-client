import type { EventFormData } from '$lib/schemas/events';

// onSubmit in EventForm converts datetime-local to UTC ISO before posting.
function toRFC3339(dt: string | undefined): string | undefined {
	return dt || undefined;
}

/**
 * Maps the camelCase Zod form output to the API's snake_case fields and
 * base64-encodes markdown content. Uses Buffer (Node-only) — never import
 * this file from .svelte client code.
 */
export function encodeEventBody(data: EventFormData) {
	return {
		name: data.name,
		subtitle: data.subtitle,
		start_time: toRFC3339(data.start_time),
		end_time: toRFC3339(data.end_time),
		quota: data.quota,
		type: data.type,
		enable_kyc: data.enable_kyc,
		is_agenda_published: data.is_agenda_published,
		thumbnail: data.thumbnail || undefined,
		description: data.description ? Buffer.from(data.description).toString('base64') : undefined,
		attendance_guide: data.attendanceGuide
			? Buffer.from(data.attendanceGuide).toString('base64')
			: undefined
	};
}
