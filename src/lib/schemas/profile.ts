import { z } from 'zod';

export const profileSchema = z.object({
	username: z
		.string()
		.trim()
		.min(3, '用户名至少 3 个字符')
		.max(32, '用户名最长 32 个字符')
		.regex(/^[a-zA-Z0-9_]+$/, '用户名只能包含字母、数字和下划线'),
	nickname: z.string().trim().max(64).optional(),
	subtitle: z.string().trim().max(128).optional(),
	avatar: z
		.string()
		.trim()
		.max(512)
		.regex(/^(https?:\/\/|$)/, '头像必须是 http(s) 链接')
		.optional(),
	bio: z.string().trim().max(500).default(''),
	allowPublic: z.boolean().default(false)
});

export type ProfileInput = z.infer<typeof profileSchema>;
