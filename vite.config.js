import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/* "build" makes the website in dist/. "offline" makes one self-contained page that opens by double-clicking. */
export default defineConfig(({ mode }) => mode === 'offline' ? { plugins: [viteSingleFile()], publicDir: false, build: { outDir: 'offline' } } : {});
