import { error, fail } from '@sveltejs/kit';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { marked } from 'marked';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { setError, superValidate } from 'sveltekit-superforms';
import { getUserInfo, getUserInfoByUserId, patchUserUpdate } from '$lib/api';
import type { ServiceUserUserInfoData } from '$lib/api/types.gen';
import { createApiClient } from '$lib/server/api';
import { callSdk, loadSdk } from '$lib/server/errors';
import { profileSchema, type ProfileInput } from '$lib/schemas/profile';
import type { Actions, PageServerLoad } from './$types';

// profileSchema has optional fields that don't satisfy ZodObjectType's
// Record<string,unknown> index signature — same cast pattern as authorize page.
const schema = profileSchema as unknown as ZodObjectType;

export const load: PageServerLoad = async (event) => {
	const { params, locals } = event;
	const isSelf = params.userId === locals.user?.user_id;
	const api = createApiClient(event);

	try {
		const res = isSelf
			? await loadSdk(() => getUserInfo({ client: api }))
			: await loadSdk(() => getUserInfoByUserId({ client: api, path: { user_id: params.userId } }));

		const user = (res as { data?: ServiceUserUserInfoData }).data;
		if (!user) error(500, '用户信息缺失');

		// Decode base64 bio server-side. Buffer is Node.js built-in; atob is browser-only.
		// Wrap in try/catch: malformed base64 silently falls back to empty state.
		let bioDecoded = '';
		let bioHtml: string | null = null;
		if (user.bio) {
			try {
				bioDecoded = Buffer.from(user.bio, 'base64').toString('utf-8');
				bioHtml = String(await marked.parse(bioDecoded));
			} catch {
				// malformed base64 — treat as unset
			}
		}

		const form = isSelf
			? await superValidate(
					{
						username: user.username,
						nickname: user.nickname ?? '',
						subtitle: user.subtitle ?? '',
						avatar: user.avatar ?? '',
						bio: bioDecoded,
						allowPublic: user.allow_public ?? false
					} satisfies ProfileInput,
					zod(schema)
				)
			: undefined;

		return { user, isSelf, form, bioHtml };
	} catch (e) {
		// SvelteKit error() throws HttpError; rewrite 403/404 messages on the
		// [userId] route for friendlier copy. Re-throw anything else as-is.
		if (typeof e === 'object' && e !== null && 'status' in e) {
			const status = (e as { status: number }).status;
			if (status === 403) error(403, '该用户未公开个人资料');
			if (status === 404) error(404, '用户不存在');
		}
		throw e;
	}
};

export const actions: Actions = {
	update: async (event) => {
		const { params, request, locals } = event;
		if (params.userId !== locals.user?.user_id) {
			error(403, '无权修改他人资料');
		}
		const form = await superValidate(request, zod(schema));
		if (!form.valid) return fail(400, { form });

		const data = form.data as unknown as ProfileInput;
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchUserUpdate({
				client: api,
				body: {
					username: data.username,
					nickname: data.nickname,
					subtitle: data.subtitle,
					avatar: data.avatar,
					// Re-encode bio to base64 before sending to backend.
					// Empty/undefined bio sends undefined → backend clears the field.
					bio: data.bio ? Buffer.from(data.bio).toString('base64') : undefined,
					allow_public: data.allowPublic
				}
			})
		);

		if (isErr(result)) {
			const msg = unwrapErr(result).message;
			// Heuristic: username-taken errors come back as a generic envelope;
			// match by message substring so the error attaches to the username
			// field rather than the top-level alert banner.
			const field = /用户名|username/i.test(msg) ? 'username' : '';
			return setError(form, field, msg);
		}

		return { form };
	}
};
