import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url, cookies }) => {
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname + url.search);
		throw redirect(303, `/app/authorize?redirect_to=${redirectTo}`);
	}
	const theme = (cookies.get('theme') as 'dark' | 'light') ?? 'dark';
	return { user: locals.user, theme };
};
