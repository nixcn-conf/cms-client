import * as Sentry from '@sentry/sveltekit';

Sentry.init({
	dsn: import.meta.env.VITE_SENTRY_DSN,
	tunnel: '/app/vitals',
	environment: import.meta.env.MODE,
	sendDefaultPii: true,
	tracesSampleRate: 1.0,
	integrations: [
		Sentry.browserTracingIntegration(),
		Sentry.replayIntegration({ maskAllText: true, blockAllMedia: true }),
		Sentry.consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] })
	],
	replaysSessionSampleRate: 0.1,
	replaysOnErrorSampleRate: 1.0,
	enableLogs: true,
	beforeSend(event) {
		// Cloudflare injects /cdn-cgi/ scripts for email obfuscation. These scripts
		// occasionally throw when removing themselves from the DOM — pure third-party noise.
		const frames = event.exception?.values?.flatMap((v) => v.stacktrace?.frames ?? []) ?? [];
		if (frames.length > 0 && frames.every((f) => f.filename?.includes('/cdn-cgi/'))) {
			return null;
		}
		return event;
	}
});

export const handleError = Sentry.handleErrorWithSentry();
