import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const userId = event.locals.user?.user_id;
	if (!userId) redirect(302, '/app/authorize');
	redirect(302, `/app/profile/${userId}`);
};
