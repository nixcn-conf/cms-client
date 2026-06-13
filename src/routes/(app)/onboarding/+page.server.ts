import { fail, redirect } from '@sveltejs/kit';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { setError, superValidate } from 'sveltekit-superforms';
import { patchUserUpdate } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import { onboardingSchema } from '$lib/schemas/onboarding';
import type { Actions, PageServerLoad } from './$types';

// onboardingSchema fields are required strings but don't satisfy ZodObjectType's
// Record<string,unknown> index signature — same cast pattern as profile page.
const schema = onboardingSchema as unknown as ZodObjectType;

export const load: PageServerLoad = () => {
	redirect(303, '/app/');
};

export const actions: Actions = {
	completeProfile: async (event) => {
		const onboardingForm = await superValidate(event.request, zod(schema));
		if (!onboardingForm.valid) return fail(400, { onboardingForm });
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchUserUpdate({
				client: api,
				body: {
					username: onboardingForm.data.username as string,
					nickname: onboardingForm.data.nickname as string
				}
			})
		);
		if (isErr(result)) {
			const err = unwrapErr(result);
			if (err.status === 500) {
				return setError(onboardingForm, 'username', '用户名已被占用');
			}
			return setError(onboardingForm, '', err.message);
		}
		return { onboardingForm };
	}
};
