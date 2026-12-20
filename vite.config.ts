import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` -> normal static site in dist/ (upload anywhere: itch.io, GitHub Pages, Netlify)
// `npm run build:single` -> one self-contained dist/index.html
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
}));
