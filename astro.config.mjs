// @ts-check
import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";

import netlify from "@astrojs/netlify";

// https://astro.build/config
export default defineConfig({
  // TODO: Add your site in the site field
  site: "https://example.com",

  output: "server",

  vite: {
    plugins: [tailwindcss()],
  },

  adapter: netlify(),
});
