import sharp from "sharp";
import { open } from "../lib/portfolio";
const { site } = open(new URL("https://x.dev/"));

/** The picture shown when somebody shares the site. */
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export async function GET() {
  const size = Math.min(150, 1700 / Math.max(site.name.length, 8)), role = site.role.length > 58 ? `${site.role.slice(0, 57)}…` : site.role;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="Helvetica,Arial,DejaVu Sans,sans-serif"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#0b0d2a"/><stop offset=".62" stop-color="#4a2a55"/><stop offset=".63" stop-color="#0c0d1c"/><stop offset="1" stop-color="#14152c"/></linearGradient></defs><rect width="1200" height="630" fill="url(#s)"/><path d="M590 392h20l250 238H340z" fill="#07080f"/><path d="M599 402h2l3 28h-8zM594 450h12l5 50h-22zM586 525h28l12 105h-52z" fill="#ffc477"/><text x="600" y="${170 + size * 0.35}" text-anchor="middle" font-weight="800" font-size="${size}" fill="#fff">${safe(site.name)}</text><text x="600" y="308" text-anchor="middle" font-size="36" fill="#ffd9a0">${safe(role)}</text></svg>`;
  return new Response(new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer()), { headers: { "Content-Type": "image/png" } });
}
