/// <reference types="vitest/config" />
import path from 'node:path';
// https://vite.dev/config/
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';

import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
export default defineConfig({
  base: '/app/',
  plugins: [tanstackRouter({
    target: 'react',
    autoCodeSplitting: true,
  }), react(), tailwindcss(), svgr()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/app/api': 'http://10.0.0.10:8000',
    },
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: ['nix.org.cn', 'nixos.party'],
  },
});
