import type { APIContext } from "astro";
import { at } from "../lib/portfolio";
export const GET = ({ site }: APIContext) => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL(at("/sitemap-index.xml"), site)}\n`);
