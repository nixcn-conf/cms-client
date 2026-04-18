import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const email = url.searchParams.get('email');
	if (!email) throw redirect(303, '/app/authorize');
	return { email };
};
