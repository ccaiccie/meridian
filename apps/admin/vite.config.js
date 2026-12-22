import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': 'http://127.0.0.1:3002',
      '/health': 'http://127.0.0.1:3002', // the sign-in page gets its CSRF cookie here
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
