import { z } from 'zod';

export const onboardingSchema = z.object({
	username: z
		.string()
		.trim()
		.min(5, '用户名至少 5 个字符')
		.max(255, '用户名最长 255 个字符')
		.regex(/^[a-zA-Z0-9_]+$/, '用户名只能包含字母、数字和下划线'),
	nickname: z.string().trim().min(1, '请输入昵称').max(24, '昵称最长 24 个字符')
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
