import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: 'http://10.0.0.10:8000/swagger/doc.json', // sign up at app.heyapi.dev
  output: 'src/client',
  plugins: [
    '@hey-api/typescript',
    {
      name: '@tanstack/react-query',
      infiniteQueryOptions: true,
      infiniteQueryKeys: true,
    },
    'zod',
    {
      name: '@hey-api/transformers',
      dates: true,
    },
    {
      name: '@hey-api/sdk',
      transformer: true,
    },
  ],
});
