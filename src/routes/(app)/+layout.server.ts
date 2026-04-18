import { redirect } from '@sveltejs/kit';
import { zod, type ZodObjectType } from 'sveltekit-superforms/adapters';
import { superValidate } from 'sveltekit-superforms';
import { onboardingSchema } from '$lib/schemas/onboarding';
import type { LayoutServerLoad } from './$types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// onboardingSchema fields are required strings but don't satisfy ZodObjectType's
// Record<string,unknown> index signature — same cast pattern as profile page.
const schema = onboardingSchema as unknown as ZodObjectType;

export const load: LayoutServerLoad = async ({ locals, url, cookies }) => {
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname + url.search);
		throw redirect(303, `/app/authorize?redirect_to=${redirectTo}`);
	}
	const theme = (cookies.get('theme') as 'dark' | 'light') ?? 'dark';
	const needsOnboarding = UUID_RE.test(locals.user.username);
	const onboardingForm = await superValidate(zod(schema));
	return { user: locals.user, theme, needsOnboarding, onboardingForm };
};
