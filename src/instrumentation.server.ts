import * as Sentry from '@sentry/sveltekit';

Sentry.init({
	dsn: process.env.SENTRY_DSN,
	environment: process.env.NODE_ENV ?? 'production',
	sendDefaultPii: true,
	tracesSampleRate: 1.0,
	enableLogs: true,
	integrations: [Sentry.consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] })]
});
