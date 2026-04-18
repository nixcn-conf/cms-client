import { z } from 'zod';

export const eventSchema = z
	.object({
		name: z.string().min(1, '请填写活动名称'),
		subtitle: z.string().min(1, '请填写副标题'),
		// { local: true } accepts 'YYYY-MM-DDTHH:mm' from datetime-local inputs
		start_time: z.string().datetime({ local: true, message: '请选择有效的开始时间' }),
		end_time: z.string().datetime({ local: true, message: '请选择有效的结束时间' }),
		quota: z.coerce.number().int().positive().optional(),
		type: z.enum(['official', 'party']),
		enable_kyc: z.boolean().default(false),
		is_agenda_published: z.boolean().default(false),
		thumbnail: z.string().url('请输入有效的图片 URL').or(z.literal('')).optional(),
		description: z.string().optional(),
		attendanceGuide: z.string().optional()
	})
	.refine((d) => new Date(d.end_time) > new Date(d.start_time), {
		message: '结束时间必须晚于开始时间',
		path: ['end_time']
	});

export type EventFormData = z.infer<typeof eventSchema>;
