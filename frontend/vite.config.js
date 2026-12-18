import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// The dev proxy mirrors what Nginx does in the container: /api -> backend on port 3000
export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173, proxy: { '/api': 'http://localhost:3000' } }
});
