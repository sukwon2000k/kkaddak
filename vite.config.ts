import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { localInstaller } from './scripts/vite-local-download';

// 공통 UI의 @ 경로와 Tailwind v4 빌드를 Vite에 연결합니다.
export default defineConfig({
  plugins: [react(), tailwindcss(), localInstaller()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./apps/web/src', import.meta.url)) },
  },
  base: './',
  server: { host: '0.0.0.0', proxy: { '/api': 'http://127.0.0.1:8000' } },
  build: { target: 'es2022' },
});
