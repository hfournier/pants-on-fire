// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  // TODO: replace with the real production domain once one is chosen. Without `site` set,
  // BaseHead.astro's `new URL(Astro.url.pathname, Astro.site)` throws on every route.
  site: 'https://example.com',
  vite: {
    plugins: [tailwindcss()]
  }
});