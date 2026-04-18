import { z } from 'zod';

export const userListParamsSchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	sort_by: z.enum(['id', 'permission_level']).default('id'),
	sort_order: z.enum(['asc', 'desc']).default('asc'),
	level: z.coerce.number().int().optional()
});

export const updatePermissionSchema = z.object({
	user_id: z.string().min(1),
	permission_level: z.coerce.number().int()
});
