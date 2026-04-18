import { getUserList, patchUserUpdateByUserId } from '$lib/api';
import type { ServiceUserUserListResponse } from '$lib/api/types.gen';
import { getAssignableLevels } from '$lib/permissions';
import { userListParamsSchema, updatePermissionSchema } from '$lib/schemas/admin-users';
import { createApiClient } from '$lib/server/api';
import { callSdk, loadSdk } from '$lib/server/errors';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { fail } from '@sveltejs/kit';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import type { PageServerLoad, Actions } from './$types';

// updatePermissionSchema uses z.coerce.number() which produces a type that doesn't
// satisfy ZodObjectType's safeParse constraint — same pattern as events/new.
const permissionFormSchema = updatePermissionSchema as unknown as ZodObjectType;

export const load: PageServerLoad = async (event) => {
	const url = event.url;
	const params = userListParamsSchema.parse({
		page: url.searchParams.get('page') ?? undefined,
		sort_by: url.searchParams.get('sort_by') ?? undefined,
		sort_order: url.searchParams.get('sort_order') ?? undefined,
		level: url.searchParams.get('level') ?? undefined
	});

	const PAGE_SIZE = 20;
	const api = createApiClient(event);
	const result = await loadSdk(() =>
		getUserList({
			client: api,
			query: {
				offset: String((params.page - 1) * PAGE_SIZE),
				limit: String(PAGE_SIZE),
				sort_by: params.sort_by,
				sort_order: params.sort_order,
				...(params.level !== undefined ? { permission_level: params.level } : {})
			}
		})
	);

	// The generated type says data?: Array<ServiceUserUserListResponse> but the
	// actual backend response is { items: Array<...>, total: number } — same
	// mismatch as attendance (c689848). Cast to the real shape.
	const inner = (
		result as unknown as { data?: { items?: ServiceUserUserListResponse[]; total?: number } }
	).data;

	const form = await superValidate(zod(permissionFormSchema));
	const assignableLevels = getAssignableLevels(event.locals.user!.permission_level);

	return {
		users: inner?.items ?? [],
		total: inner?.total ?? 0,
		params,
		pageSize: PAGE_SIZE,
		form,
		assignableLevels,
		currentUserId: event.locals.user!.user_id
	};
};

export const actions: Actions = {
	updatePermission: async (event) => {
		const form = await superValidate(event.request, zod(permissionFormSchema));
		if (!form.valid) return fail(400, { form });

		// form.data is Record<string,unknown> due to ZodObjectType cast — re-assert real shape.
		const formData = form.data as unknown as { user_id: string; permission_level: number };

		// Server-side policy check — UI hides out-of-range options but a crafted
		// POST could still submit an arbitrary level.
		const allowedLevels = getAssignableLevels(event.locals.user!.permission_level);
		if (!allowedLevels.includes(formData.permission_level)) {
			return setError(form, '', '目标权限等级超出授权范围');
		}

		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchUserUpdateByUserId({
				client: api,
				path: { user_id: formData.user_id },
				body: { permission_level: formData.permission_level }
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	}
};
