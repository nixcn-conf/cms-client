import { redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = await request.formData();
	const next = body.get('next_theme');
	const theme: 'dark' | 'light' = next === 'light' ? 'light' : 'dark';

	cookies.set('theme', theme, {
		path: '/app',
		sameSite: 'lax',
		secure: !dev,
		httpOnly: false,
		maxAge: 60 * 60 * 24 * 365
	});

	const referer = request.headers.get('referer') ?? '/app/';
	throw redirect(303, referer);
};
