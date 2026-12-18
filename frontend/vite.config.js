import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// In local dev, forward /api to the backend so the app uses the same relative URLs as in Kubernetes
export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173, proxy: { '/api': 'http://localhost:3000' } }
});
