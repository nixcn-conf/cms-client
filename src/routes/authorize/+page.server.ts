import { redirect, fail } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { superValidate, setError } from 'sveltekit-superforms';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import { magicLinkSchema } from '$lib/schemas/auth';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import { setOAuthStateCookie } from '$lib/server/session';
import { postAuthMagic } from '$lib/api';
import type { Actions, PageServerLoad } from './$types';

// The schema has a hyphenated key ('cf-turnstile-response') which TypeScript cannot
// reconcile with the Record<string,unknown> index signature that ZodObjectType requires.
// The cast is safe: the runtime shape is correct; this is purely a TS structural mismatch.
const schema = magicLinkSchema as unknown as ZodObjectType;

function generateState() {
	return crypto.randomUUID().replace(/-/g, '');
}

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	if (locals.user) throw redirect(303, '/app/');

	const state = generateState();
	setOAuthStateCookie(cookies, state);

	const form = await superValidate(zod(schema));

	return {
		form,
		oauthParams: {
			response_type: 'code' as const,
			client_id: 'org_client',
			redirect_uri: `${url.origin}/app/token`,
			state
		}
	};
};

export const actions: Actions = {
	default: async (event) => {
		const form = await superValidate(event.request, zod(schema));
		if (!form.valid) return fail(400, { form });

		const state = event.cookies.get('oauth_state') ?? '';
		const redirectUri = `${event.url.origin}/app/token`;
		const api = createApiClient(event);

		const email = form.data.email as string;
		const turnstileToken = form.data['cf-turnstile-response'] as string;

		const result = await callSdk(() =>
			postAuthMagic({
				client: api,
				body: {
					email,
					client_id: 'org_client',
					redirect_uri: redirectUri,
					state,
					turnstile_token: turnstileToken
				}
			})
		);

		if (isErr(result)) {
			const err = unwrapErr(result);
			console.error('[authorize] postAuthMagic failed', err);
			return setError(form, '', err.message);
		}

		// Dev shortcut: the backend returns the magic-link URI in the response body
		// (which would normally be emailed). Follow it immediately so we skip the
		// mailbox round-trip during local development.
		if (dev) {
			const uri = unwrapOk(result)?.data?.uri;
			if (uri) throw redirect(303, uri);
		}

		throw redirect(303, `/app/magic-link-sent?email=${encodeURIComponent(email)}`);
	}
};
