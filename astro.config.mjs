import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// GitHub Pages fills these in by itself. Anywhere else, set SITE to your address, for example https://example.com
export default defineConfig({
  site: process.env.SITE || "https://example.com",
  base: process.env.BASE || "/",
  integrations: [sitemap({ filter: (page) => !page.includes("/for/") })],
});
