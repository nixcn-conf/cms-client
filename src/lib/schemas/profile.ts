import { z } from 'zod';

export const profileSchema = z.object({
	username: z
		.string()
		.trim()
		.min(5, '用户名至少 5 个字符')
		.max(255, '用户名最长 255 个字符')
		.regex(/^[a-zA-Z0-9_]+$/, '用户名只能包含字母、数字和下划线'),
	nickname: z
		.string()
		.trim()
		.refine((s) => [...s].length <= 24, '昵称最长 24 个字符')
		.optional(),
	subtitle: z
		.string()
		.trim()
		.refine((s) => [...s].length <= 32, '副标题最长 32 个字符')
		.optional(),
	avatar: z
		.string()
		.trim()
		.max(512)
		.regex(/^(https?:\/\/|$)/, '头像必须是 http(s) 链接')
		.optional(),
	bio: z.string().trim().default(''),
	allowPublic: z.boolean().default(false)
});

export type ProfileInput = z.infer<typeof profileSchema>;
