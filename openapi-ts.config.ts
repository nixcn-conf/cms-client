import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
	input: 'http://100.79.132.76:8000/swagger/doc.json',
	output: 'src/lib/api',
	plugins: [
		'@hey-api/client-fetch',
		'@hey-api/typescript',
		'zod',
		{ name: '@hey-api/transformers', dates: true },
		{ name: '@hey-api/sdk', transformer: true }
	]
});
