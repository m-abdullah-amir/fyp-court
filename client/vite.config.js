import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Plain Vite + React. Routes are code-split with React.lazy (see src/routes.jsx),
// so the landing page bundle never contains the Debate Room code.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  preview: { port: 5173 },
  build: { target: 'es2022', sourcemap: false },
});
