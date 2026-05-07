import { z } from 'zod';

// Submit/Update form: name + description
// description is required — backend stores it as base64 markdown for both
// postAgendaSubmit and patchAgendaUpdate.
export const agendaItemSchema = z.object({
	name: z.string().min(1, '请填写名称').max(255, '名称最多 255 字'),
	description: z.string().min(1, '请填写描述')
});

export type AgendaItemFormData = z.infer<typeof agendaItemSchema>;

export const agendaSubmitSchema = agendaItemSchema.extend({
	estimatedTime: z.coerce
		.number()
		.int()
		.min(1, '请填写预计时间')
		.max(999, '时间最多 999 分钟')
});

export type AgendaSubmitFormData = z.infer<typeof agendaSubmitSchema>;

// Schedule form: set start/end time on an approved agenda item
export const agendaScheduleSchema = z.object({
	start_time: z.string().min(1, '请填写开始时间'),
	end_time: z.string().min(1, '请填写结束时间')
});

export type AgendaScheduleFormData = z.infer<typeof agendaScheduleSchema>;

// Approve form: set start/end time as part of the approval action
export const agendaApproveSchema = z.object({
	start_time: z.string().min(1, '请填写开始时间'),
	end_time: z.string().min(1, '请填写结束时间')
});

export type AgendaApproveFormData = z.infer<typeof agendaApproveSchema>;

/**
 * Validates that an agenda slot falls within the event's time bounds and that
 * end is after start. Returns an error message string on failure, null on success.
 *
 * `startTime` / `endTime` are datetime-local strings ("YYYY-MM-DDTHH:mm").
 * `evStart` / `evEnd` are ISO 8601 strings from the API.
 * Both sides are compared as UTC milliseconds — timezone-safe.
 */
export function validateAgendaTimeRange(
	startTime: string,
	endTime: string,
	evStart: string,
	evEnd: string
): string | null {
	const start = new Date(startTime);
	const end = new Date(endTime);
	const evStartDate = new Date(evStart);
	const evEndDate = new Date(evEnd);
	if (start < evStartDate) return '开始时间不能早于活动开始时间';
	if (end > evEndDate) return '结束时间不能晚于活动结束时间';
	if (start >= end) return '结束时间必须晚于开始时间';
	return null;
}
