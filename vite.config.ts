import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Puerto fijo: el historial vive en localStorage y otro puerto empezaría vacío.
export default defineConfig({ plugins: [react()], base: './', server: { port: 5183, strictPort: true } });
