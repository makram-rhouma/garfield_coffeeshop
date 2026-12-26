import { defineConfig } from 'vite';
export default defineConfig({ build: { target: 'es2022', rollupOptions: { input: ['index.html', 'admin.html', 'maquette.html', 'affiche.html'] } } });
