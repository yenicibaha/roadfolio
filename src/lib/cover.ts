/** Width, height, where the drawing moves to, and where the words start, for every shape but the wide one. */
const SIZES = { photo: [1500, 1000, -560, -80, 730], square: [1000, 1000, -1060, -140, 730], tall: [900, 1200, -1110, -60, 860] } as const;
/** Draws a poster for a project that has no picture, always the same for the same name. */
export function cover(name: string, line: string, index: number, shape: "wide" | keyof typeof SIZES = "wide") {
  let seed = [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const hue = (index * 137 + 215 + Math.floor(random() * 30)) % 360, kind = index % 4, light = `hsl(${(hue + 35) % 360} 95% 68%)`, deep = `hsl(${hue} 70% 13%)`, mid = `hsl(${hue} 68% 36%)`;
  const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  let art = "";
  if (kind === 0) for (let i = 0; i < 9; i++) art += `<circle cx="1560" cy="500" r="${70 + i * 62}" stroke-dasharray="${60 + random() * 500} ${20 + random() * 120}" transform="rotate(${random() * 360} 1560 500)"/>`;
  if (kind === 1) for (let i = 0; i < 14; i++) { const h = 120 + random() * 640; art += `<rect x="${1090 + i * 62}" y="${880 - h}" width="38" height="${h}" rx="19" fill="${light}" fill-opacity="${0.25 + random() * 0.7}" stroke="none"/>`; }
  if (kind === 2) for (let i = 0; i < 12; i++) art += `<path d="M1040 ${160 + i * 62}C1300 ${20 + i * 62 + random() * 120} 1640 ${330 + i * 62 - random() * 120} 2090 ${140 + i * 62}"/>`;
  if (kind === 3) for (let i = 0; i < 40; i++) art += `<rect x="${1110 + (i % 8) * 108}" y="${190 + Math.floor(i / 8) * 128}" width="92" height="112" rx="16" fill="${light}" fill-opacity="${random() < 0.4 ? 0.85 : 0.12}" stroke="none"/>`;
  const wrap = (text: string, most: number, lines: number) => { const out = [""]; for (const w of text.split(" ")) (out.at(-1)! + " " + w).trim().length > most && out.at(-1) ? out.push(w) : (out[out.length - 1] = (out.at(-1)! + " " + w).trim()); return out.slice(0, lines); };
  const title = wrap(name, 11, 2), size = Math.min(190, 1500 / Math.max(...title.map((t) => t.length), 6)), top = 480 - (title.length - 1) * size * 0.5;
  const words = [...title.map((t, i) => `<text x="130" y="${top + i * size}" font-size="${size}" font-weight="800" fill="#fff" letter-spacing="-4">${safe(t)}</text>`), ...wrap(line, 26, 3).map((t, i) => `<text x="136" y="${top + title.length * size - size * 0.28 + i * 74}" font-size="60" font-weight="600" fill="${light}">${safe(t)}</text>`)];
  const back = `<linearGradient id="g" x2="1" y2="1"><stop stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/></linearGradient>`, font = `font-family="Helvetica Neue,Helvetica,Arial,sans-serif"`, lines = `fill="none" stroke="${light}" stroke-width="20" stroke-linecap="round"`;
  if (shape !== "wide") {
    // The drawing above, the words on a dark foot below it.
    const [w, h, x, y, foot] = SIZES[shape], big = Math.min(132, (w * 1.62) / Math.max(name.length, 8)), under = wrap(line, Math.floor(w / 30), 2);
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" ${font}><defs>${back}<linearGradient id="d" x2="0" y2="1"><stop stop-color="${deep}" stop-opacity="0"/><stop offset=".55" stop-color="${deep}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><g ${lines} transform="translate(${x} ${y})">${art}</g><path d="M0 ${foot - 330}h${w}V${h}H0z" fill="url(#d)"/><text x="64" y="${foot + 60}" font-size="${big}" font-weight="800" fill="#fff" letter-spacing="-3">${safe(name)}</text>${under.map((t, i) => `<text x="67" y="${foot + 130 + i * 56}" font-size="46" font-weight="600" fill="${light}">${safe(t)}</text>`).join("")}</svg>`)}`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="3072" height="1500" viewBox="0 0 2048 1000" font-family="Helvetica Neue,Helvetica,Arial,sans-serif"><defs>${back}</defs><rect width="2048" height="1000" fill="url(#g)"/><g fill="none" stroke="${light}" stroke-width="20" stroke-linecap="round">${art}</g>${words.join("")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
