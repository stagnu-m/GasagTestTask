/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:3001';

  return {
    plugins: [vue()],
    server: {
      port: 5173,
      proxy: {
        // Anfragen an /api werden an die Mock-API oder den Proxy weitergeleitet
        '/api': apiProxyTarget,
      },
    },
    test: {
      environment: 'jsdom',
    },
  };
});
