import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://feijichang2027.blog',
  trailingSlash: 'always',
  output: 'static',
  compressHTML: false,
  build: {
    format: 'directory',
  },
});
