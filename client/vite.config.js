import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api is proxied to Express so OAuth redirects and the session cookie stay same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: 'all',
    fs: { allow: ['..'] },
    proxy: { '/api': { target: process.env.VITE_DEV_PROXY_TARGET || 'http://localhost:3001', changeOrigin: false } },
  },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js' },
});
