import { open } from "../lib/portfolio";
const { site } = open(new URL("https://x.dev/"));

/** Your initials on a dark tile. Put your own favicon.svg in public and delete this file to replace it. */
const initials = site.name.split(/\s+/).map((w) => [...w][0]).filter((c) => /[\p{L}\p{N}]/u.test(c ?? "")).slice(0, 2).join("").toUpperCase();
export const GET = () => new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0b0d2a"/><text x="32" y="43" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-weight="800" font-size="${initials.length > 1 ? 31 : 38}" fill="#ffd9a0">${initials}</text></svg>`, { headers: { "Content-Type": "image/svg+xml" } });
