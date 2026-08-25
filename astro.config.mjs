// @ts-check
import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  // TODO: Add your site in the site field
  site: "https://example.com",
  vite: {
    plugins: [tailwindcss()],
  },
});
