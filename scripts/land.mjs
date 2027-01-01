// Draws the pictures the landscape is made of: node scripts/land.mjs
// A fir bough, a handful of leaves, a tuft of grass, bark, asphalt and the forest floor. Change a number, run it again.
import sharp from "sharp";
const OUT = new URL("../src/assets/land/", import.meta.url).pathname;
let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), R = (a, b) => a + r() * (b - a), f = (v) => v.toFixed(1), TAU = Math.PI * 2;
const tone = (h, s, l) => `hsl(${f(h)} ${f(s)}% ${f(l)}%)`;
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" stroke-linecap="round" fill="none">${body}</svg>`);
/** Colour under the see-through parts, so that edges do not turn dark or white when the picture is made smaller. */
async function card(name, w, h, body, under) {
  const art = await sharp(svg(w, h, body)).resize(w / 2, h / 2).ensureAlpha().raw().toBuffer(), n = (w * h) / 4;
  for (let i = 0; i < n; i++) { const a = art[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) art[i * 4 + k] = Math.round(art[i * 4 + k] * a + under[k] * (1 - a)); }
  await sharp(art, { raw: { width: w / 2, height: h / 2, channels: 4 } }).webp({ quality: 88, alphaQuality: 92, exact: true }).toFile(`${OUT}${name}.webp`);
}

// ---- a fir bough, growing to the right
{
  const layers = [[], [], []]; // dark needles first, light ones on top
  const needles = (x, y, a, long, size) => { for (let t = 0; t < long; t += 3.1) for (const side of [-1, 1, 0]) {
    const k = t / long, px = x + Math.cos(a) * t, py = y + Math.sin(a) * t, b = a + side * R(0.55, 1.05) + R(-0.12, 0.12), l = size * R(0.75, 1.15) * (1 - k * 0.35), d = r() < 0.34 ? 0 : r() < 0.6 ? 1 : 2;
    layers[d].push(`<path d="M${f(px)} ${f(py)}l${f(Math.cos(b) * l)} ${f(Math.sin(b) * l)}" stroke="${tone(R(98, 138), R(26, 42), [13, 22, 33][d] + R(-3, 4) + k * 7)}" stroke-width="${f(R(3, 4.6))}"/>`);
  } };
  const wood = [], twig = (x, y, a, long, size, w) => { wood.push(`<path d="M${f(x)} ${f(y)}l${f(Math.cos(a) * long)} ${f(Math.sin(a) * long)}" stroke="${tone(26, 24, 17)}" stroke-width="${f(w)}"/>`); needles(x, y, a, long, size); };
  const W = 2048, H = 1024, Y = H / 2; twig(20, Y, 0, 1900, 46, 15);
  for (let x = 170; x < 1830; x += 62) for (const side of [-1, 1]) {
    const k = x / 1900, long = (k < 0.3 ? 0.55 + k * 1.5 : 1.05 - (k - 0.3) * 1.28) * 400 * R(0.8, 1.12), a = side * R(0.72, 0.95); twig(x + R(-14, 14), Y, a, long, 38, 7);
    for (let t = long * 0.28; t < long * 0.9; t += 64) for (const s of [-1, 1]) twig(x + Math.cos(a) * t, Y + Math.sin(a) * t, a + s * R(0.6, 0.85), (long - t) * R(0.42, 0.62), 32, 4.5);
  }
  await card("bough", W, H, wood.join("") + layers.flat().join(""), [38, 58, 38]);
}
// ---- leaves
{
  const S = 1024, out = [];
  for (let i = 0; i < 9; i++) { const a = R(0, TAU), l = R(260, 440); out.push(`<path d="M512 512q${f(Math.cos(a + 0.4) * l * 0.5)} ${f(Math.sin(a + 0.4) * l * 0.5)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}" stroke="${tone(28, 22, 18)}" stroke-width="7"/>`); }
  for (let i = 0; i < 330; i++) {
    const d = Math.sqrt(r()) * 430, a = R(0, TAU), x = 512 + Math.cos(a) * d, y = 512 + Math.sin(a) * d, l = R(44, 70), w = l * R(0.28, 0.38), t = (a * 180) / Math.PI + R(-70, 70), k = i / 330, g = 17 + k * 20 + R(-4, 5);
    out.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(t)})"><path d="M0 0C${f(l * 0.25)} ${f(-w)} ${f(l * 0.7)} ${f(-w)} ${f(l)} 0C${f(l * 0.7)} ${f(w)} ${f(l * 0.25)} ${f(w)} 0 0" fill="${tone(R(74, 104), R(30, 46), g)}"/><path d="M0 0C${f(l * 0.25)} ${f(w)} ${f(l * 0.7)} ${f(w)} ${f(l)} 0" fill="${tone(88, 36, g - 4)}"/><path d="M0 0L${f(l * 0.95)} 0" stroke="${tone(78, 34, g + 11)}" stroke-width="1.6"/></g>`);
  }
  await card("leaves", S, S, out.join(""), [52, 70, 34]);
}
// ---- grass
{
  const S = 1024, out = [];
  for (let i = 0; i < 210; i++) { const x = 512 + (r() + r() - 1) * 420, h = R(330, 960) * (1 - Math.abs(x - 512) / 900), lean = (x - 512) * R(0.1, 0.75) + R(-90, 90), w = R(6, 13), k = i / 210, dry = r() < 0.2, t = tone(dry ? R(44, 58) : R(78, 108), dry ? 30 : R(28, 42), 13 + k * 20 + R(-3, 4));
    out.push(`<path d="M${f(x - w)} 1024Q${f(x + lean * 0.25 - w * 0.6)} ${f(1024 - h * 0.55)} ${f(x + lean)} ${f(1024 - h)}Q${f(x + lean * 0.25 + w * 0.8)} ${f(1024 - h * 0.5)} ${f(x + w)} 1024Z" fill="${t}"/>`); }
  await card("grass", S, S, out.join(""), [52, 66, 36]);
}
// ---- surfaces that repeat. Value noise and cells that wrap around at the edges
const N = 1024, grid = (n) => Float32Array.from({ length: n * n }, r), wrap = (v, n) => ((v % n) + n) % n;
const noise = (n, ny = n) => { const g = grid(Math.max(n, ny)), m = Math.max(n, ny); return (x, y) => { const u = (x / N) * n, v = (y / N) * ny, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), at = (c, d) => g[wrap(d, ny) * m + wrap(c, n)]; return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q; }; };
const cells = (n) => { const px = grid(n), py = grid(n), id = grid(n); return (x, y) => { const u = (x / N) * n, v = (y / N) * n, i = Math.floor(u), j = Math.floor(v); let one = 9, two = 9, who = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = wrap(j + b, n) * n + wrap(i + a, n), d = Math.hypot(i + a + px[k] - u, j + b + py[k] - v); if (d < one) { two = one; one = d; who = id[k]; } else if (d < two) two = d; } return [one, two, who]; }; };
const save = (name, get, q) => { const d = Buffer.alloc(N * N * 3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = get(x, y); for (let k = 0; k < 3; k++) d[(y * N + x) * 3 + k] = Math.max(0, Math.min(255, Math.round(c[k] * 255))); } return sharp(d, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: q, smartSubsample: true }).toFile(`${OUT}${name}.webp`); };
{ // asphalt: stones of two sizes in dark tar. Red and green hold the slope, blue the brightness.
  const a = cells(120), b = cells(210), n = noise(9), m = noise(38), h = new Float32Array(N * N), t = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [o, w, id] = a(x, y), [o2, w2, id2] = b(x, y), big = Math.min(1, (w - o) * 2.6), small = Math.min(1, (w2 - o2) * 2.4), worn = n(x, y) * 0.6 + m(x, y) * 0.4; h[y * N + x] = big * (0.5 + id * 0.5) * 0.65 + small * 0.35 * id2; t[y * N + x] = 0.2 + big * (0.16 + id * id * 0.42) + small * id2 * 0.14 + (worn - 0.5) * 0.2; }
  const at = (x, y) => h[wrap(y, N) * N + wrap(x, N)]; await save("asphalt", (x, y) => [0.5 + (at(x - 1, y) - at(x + 1, y)) * 0.42, 0.5 + (at(x, y - 1) - at(x, y + 1)) * 0.42, t[y * N + x]], 90);
}
{ // the forest floor: grass, needles, earth
  const d = [], n1 = noise(7), n2 = noise(23), n3 = noise(90);
  for (let i = 0; i < 30000; i++) { const x = R(0, N), y = R(0, N), a = R(0, TAU), l = R(7, 24), g = n1(x, y) * 0.5 + n2(x, y) * 0.5, dry = r() > g + 0.28, t = tone(dry ? R(34, 54) : R(78, 112), dry ? R(20, 34) : R(26, 42), (dry ? 17 : 14) + R(0, 17) * (i / 30000) + 3); for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -30 && x + ox < N + 30 && y + oy > -30 && y + oy < N + 30) d.push(`<path d="M${f(x + ox)} ${f(y + oy)}q${f(Math.cos(a) * l * 0.5 + R(-3, 3))} ${f(Math.sin(a) * l * 0.5)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}" stroke="${t}" stroke-width="${f(R(1, 2.3))}"/>`); }
  const art = await sharp(svg(N, N, `<rect width="${N}" height="${N}" fill="${tone(50, 24, 10)}"/>${d.join("")}`), { limitInputPixels: false, unlimited: true }).removeAlpha().raw().toBuffer();
  await save("floor", (x, y) => { const k = (0.72 + n2(x, y) * 0.34 + n3(x, y) * 0.22) / 255, i = (y * N + x) * 3; return [art[i] * k, art[i + 1] * k, art[i + 2] * k]; }, 84);
}
{ // bark, with deep upright cracks
  const a = noise(14, 5), b = noise(46, 12), c = noise(120, 60); await save("bark", (x, y) => { const v = Math.abs(a(x + b(x, y) * 60, y) - 0.5) * 2, k = 0.1 + Math.min(1, v * 2.2) * (0.16 + b(x, y) * 0.16) + c(x, y) * 0.06; return [k * 1.12, k * 0.9, k * 0.74]; }, 78);
  await sharp(`${OUT}bark.webp`).resize(512).webp({ quality: 82 }).toFile(`${OUT}b.webp`); const { rename } = await import("node:fs/promises"); await rename(`${OUT}b.webp`, `${OUT}bark.webp`);
}
