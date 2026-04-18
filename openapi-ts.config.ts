import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
	input: 'http://10.0.0.10:8000/swagger/doc.json',
	output: 'src/lib/api',
	plugins: [
		'@hey-api/client-fetch',
		'@hey-api/typescript',
		'zod',
		{ name: '@hey-api/transformers', dates: true },
		{ name: '@hey-api/sdk', transformer: true }
	]
});
