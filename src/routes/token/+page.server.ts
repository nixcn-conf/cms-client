import { redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { setSessionCookies } from '$lib/server/session';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, cookies, fetch }) => {
	const code = url.searchParams.get('code');
	if (!code) throw redirect(303, '/app/authorize?error=missing_code');

	const base = env.API_BASE_URL ?? '/app/api/v1';
	const res = await fetch(`${base}/auth/token`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ code })
	});

	if (!res.ok) throw redirect(303, '/app/authorize?error=invalid_code');
	const body = await res.json().catch(() => null);
	const tokens = body?.data;
	if (!tokens?.access_token || !tokens?.refresh_token) {
		throw redirect(303, '/app/authorize?error=invalid_code');
	}

	setSessionCookies(cookies, tokens);
	cookies.delete('oauth_state', { path: '/app' });

	throw redirect(303, '/app/');
};
