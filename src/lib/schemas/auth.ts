import { z } from 'zod';

export const magicLinkSchema = z.object({
	email: z.string().email('请输入有效的邮箱地址'),
	'cf-turnstile-response': z.string().min(1, '请完成人机验证')
});

export type MagicLinkSchema = typeof magicLinkSchema;
