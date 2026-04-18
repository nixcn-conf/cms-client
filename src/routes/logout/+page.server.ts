import { redirect } from '@sveltejs/kit';
import { clearSessionCookies } from '$lib/server/session';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	throw redirect(303, '/app/authorize');
};

export const actions: Actions = {
	default: async ({ cookies, locals }) => {
		clearSessionCookies(cookies);
		locals.user = null;
		locals.accessToken = null;
		throw redirect(303, '/app/authorize');
	}
};
