import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Frontend mengimpor modul struktur data yang sama persis dengan backend
// (../../backend/src/dataStructures) agar Lab & fitur memakai satu implementasi.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    fs: { allow: [root] },
    proxy: { '/api': 'http://localhost:4000' }
  }
});
