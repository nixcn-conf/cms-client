import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, cookies }) => {
	const theme = (cookies.get('theme') as 'dark' | 'light') ?? 'dark';
	return { user: locals.user, theme };
};
