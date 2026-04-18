import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const isTest = process.env.NODE_ENV === 'test';
const apiTarget = isTest ? 'http://localhost:4010' : 'http://10.0.0.10:8000';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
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
