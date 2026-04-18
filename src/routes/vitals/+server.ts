import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

// Derived from SENTRY_DSN at startup — no extra env vars required.
const dsnUrl = process.env.SENTRY_DSN ? new URL(process.env.SENTRY_DSN) : null;
const SENTRY_HOST = dsnUrl?.hostname ?? '';
const SENTRY_PROJECT_ID = dsnUrl?.pathname?.replace('/', '') ?? '';

export const POST = async ({ request }: RequestEvent) => {
	try {
		const envelopeBytes = await request.arrayBuffer();
		const envelope = new TextDecoder().decode(envelopeBytes);
		const header = JSON.parse(envelope.split('\n')[0]);
		const dsn = new URL(header['dsn']);
		const projectId = dsn.pathname?.replace('/', '');

		if (dsn.hostname !== SENTRY_HOST) {
			throw new Error(`Invalid sentry hostname: ${dsn.hostname}`);
		}
		if (!projectId || projectId !== SENTRY_PROJECT_ID) {
			throw new Error(`Invalid sentry project id: ${projectId}`);
		}

		await fetch(`https://${SENTRY_HOST}/api/${projectId}/envelope/`, {
			method: 'POST',
			body: envelopeBytes
		});

		return json({}, { status: 200 });
	} catch (e) {
		console.error('error tunneling to sentry', e);
		return json({ error: 'error tunneling to sentry' }, { status: 500 });
	}
};
