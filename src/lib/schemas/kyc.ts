import { z } from 'zod';

export const cnridSchema = z.object({
	method: z.literal('cnrid'),
	name: z.string().trim().min(2, '姓名应至少 2 个字符').max(10, '姓名应不超过 10 个字符'),
	cnrid: z.string().length(18, '身份证号应为 18 位')
});

export const passportSchema = z.object({
	method: z.literal('passport'),
	passportId: z.string().length(9, '护照号应为 9 个字符')
});

export const kycSchema = z.discriminatedUnion('method', [cnridSchema, passportSchema]);

export type CnridInput = z.infer<typeof cnridSchema>;
export type PassportInput = z.infer<typeof passportSchema>;
export type KycInput = z.infer<typeof kycSchema>;
