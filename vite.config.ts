import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { sentrySvelteKit } from '@sentry/sveltekit';
import { defineConfig } from 'vite';

const isTest = process.env.NODE_ENV === 'test';
const apiTarget = isTest ? 'http://localhost:4010' : 'https://test.nix.org.cn';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sentrySvelteKit({
			org: process.env.SENTRY_ORG,
			project: process.env.SENTRY_PROJECT,
			authToken: process.env.SENTRY_AUTH_TOKEN
		}),
		sveltekit()
	],
	server: {
		proxy: {
			// In test mode the mock server is the "API root" — strip the
			// /app/api/v1 prefix so test overrides target operation paths
			// (e.g. /auth/magic) directly. In dev, forward the full path
			// to the real backend which expects the prefix.
			'/app/api': {
				target: apiTarget,
				rewrite: isTest ? (path) => path.replace(/^\/app\/api\/v1/, '') : undefined
			}
		}
	}
});
