import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh, MultiplyBlending,
  NoBlending, OrthographicCamera, PlaneGeometry, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, TextureLoader, TubeGeometry, Vector3, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { flat, LAMPS, matter, NOISE, paint, shiny, U } from "./light";

// The country around the road: sky, hills, woods, grass, rails and street lamps.
export interface Look { zenith: Color; horizon: Color; land: Color; lamp: Color }
export interface Land { bough: string; leaves: string; grass: string; bark: string; asphalt: string; floor: string }
export type Pictures = Record<keyof Land, Texture>;
const maker = (seed: number) => { const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; return { r, R: (a: number, b: number) => a + r() * (b - a) }; };

export async function loadLand(files: Land): Promise<Pictures> {
  const loader = new TextureLoader(), all = await Promise.all(Object.entries(files).map(async ([k, url]) => { const t = await loader.loadAsync(url); t.anisotropy = k === "asphalt" || k === "floor" ? 8 : 4; if (["asphalt", "floor", "bark"].includes(k)) t.wrapS = t.wrapT = RepeatWrapping; return [k, t]; }));
  return Object.fromEntries(all);
}

/** Everything too far away to come closer. It follows the camera. `dawn` runs from night to sunrise. */
export function createSky(look: Look, dawn: { value: number }, sun: { value: Vector3 }) {
  const root = new Group(), moon = new Vector3(-0.3, 0.2, -0.94).normalize();
  const dome = new Mesh(new SphereGeometry(900, 48, 32), new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: { zenith: { value: look.zenith }, horizon: { value: look.horizon }, moon: { value: moon }, time: U.time, dust: U.dust, dawn, sun },
    vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: `uniform vec3 zenith, horizon, moon, sun; uniform float time, dawn; varying vec3 v; ${NOISE}
      float cloud(vec2 p){ return noise(p)*.5 + noise(p*2.1 + 3.)*.27 + noise(p*4.3 + 8.)*.15 + noise(p*9.)*.08; }
      void main(){ vec3 q = normalize(v); float y = max(q.y, 0.), m = max(dot(q, moon), 0.), s = max(dot(q, sun), 0.), night = 1. - dawn;
        vec3 c = mix(horizon, zenith, pow(smoothstep(0., .62, y), .55)); c += (horizon*.9 + .05)*pow(m, 24.)*.6*night;
        vec3 rise = mix(vec3(1.,.47,.2), vec3(.62,.3,.42), smoothstep(0., .16, y)); rise = mix(rise, vec3(.16,.2,.42), smoothstep(.1, .55, y)); rise = mix(rise, vec3(.3,.22,.38), (1. - pow(s, 1.5))*.6*(1. - smoothstep(0., .4, y))); rise += vec3(1.,.62,.3)*pow(s, 14.)*.5 + vec3(1.,.8,.5)*pow(s, 160.)*.9; c = mix(c, rise, dawn);
        vec3 g = q*190., cell = floor(g); float h = hash(cell.xy + cell.z*7.1), r = length(fract(g) - .5); c += mix(vec3(.75,.84,1.), vec3(1.,.9,.76), hash(cell.yz))*step(.982, h)*smoothstep(.32, .0, r)*(.3 + 1.9*pow(hash(cell.yz + 3.), 4.))*smoothstep(.02, .2, y)*(.75 + .25*sin(time*(1. + h*3.) + h*900.))*night*night;
        vec2 p = q.xz/(y + .2)*1.4 + vec2(time*.006, 0.); float k = smoothstep(.45, .8, cloud(p))*smoothstep(.02, .14, y)*(1. - smoothstep(.5, .95, y)), edge = smoothstep(.0, .3, cloud(p) - cloud(p + normalize(mix(moon, sun, dawn).xz - q.xz + 1e-4)*.16) + .1);
        vec3 puff = mix(horizon*1.15 + vec3(.02) + vec3(.34,.33,.4)*pow(m, 10.)*(.5 + edge), mix(vec3(.34,.2,.3), vec3(1.3,.62,.36), edge*(.25 + .75*pow(s, 2.))), dawn); c = mix(c, puff, k*.72);
        float d = smoothstep(.99955, .9997, m); c = mix(c, vec3(1.5,1.42,1.28)*(.72 + .28*noise(q.xy*90.)*noise(q.xy*210. + 4.)*2.), d*night*night*night*(1. - k*.6)); c += vec3(6.,3.6,1.7)*smoothstep(.99952, .9998, dot(q, sun))*smoothstep(0., .3, dawn);
        gl_FragColor = vec4(c, 1.); }`,
  })); dome.renderOrder = 9; // after everything that hides it
  root.add(dome);
  // Three ridges with woods on them, paler the further they are. The nearest has a few villages.
  for (const [far, high, pale, seed, tree] of [[700, 74, 0.66, 1.3, 0.3], [520, 44, 0.42, 4.1, 0.7], [380, 22, 0.2, 8.7, 1]] as const) {
    const o = new Mesh(new CylinderGeometry(far, far, 200, 160, 1, true).translate(0, 70, 0), new ShaderMaterial({ side: BackSide, depthWrite: false, transparent: true, uniforms: { near: { value: look.land.clone().multiplyScalar(0.3) }, fogC: U.fogC, glowC: U.glowC, sun, dawn, time: U.time, dust: U.dust }, vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
      fragmentShader: `uniform vec3 near, fogC, glowC, sun; uniform float dawn, time; varying vec3 v; ${NOISE} void main(){ float a = atan(v.x, v.z), x = a*${(far / 9).toFixed(1)}; float h = ${high.toFixed(1)}*max(.12, .55 + .25*sin(a*5. + ${seed.toFixed(1)}) + .16*sin(a*13. + ${(seed * 3).toFixed(1)}) + .09*sin(a*31. + ${(seed * 5).toFixed(1)}));
        float t = fract(x), tip = (1. - abs(t - .5)*2.)*(.5 + hash(vec2(floor(x), ${seed.toFixed(1)}))), t2 = fract(x*1.7 + .4), tip2 = (1. - abs(t2 - .5)*2.)*(.4 + hash(vec2(floor(x*1.7 + .4), 3.))); h += max(tip, tip2)*${(far * 0.011 * tree).toFixed(2)};
        float e = fwidth(v.y - h) + .01, cover = smoothstep(e, -e, v.y - h); vec3 d = normalize(v); float s = pow(max(0., dot(d, sun)), 9.); vec3 c = mix(near*(.8 + .4*noise(vec2(x*.7, v.y*.4))), mix(fogC, glowC, s*.75), ${pale.toFixed(2)} + .25*(1. - smoothstep(0., 30., v.y)));
        ${far === 380 ? "vec2 g = vec2(x*2.2, v.y*.9), i = floor(g); float on = step(.93, hash(i))*step(v.y, 9.)*step(0., v.y)*smoothstep(.55, .8, noise(vec2(a*9., 2.))); c += vec3(1.,.66,.34)*on*smoothstep(.42, .1, length(fract(g) - .5))*1.5*(1. - dawn);" : ""}
        gl_FragColor = vec4(c, cover); }` })); o.renderOrder = -2; root.add(o);
  }
  return root;
}

// ---- plants, one unit tall. Cards with a bough or a handful of leaves, turned every way; the normals point out of the
// crown, so that light falls around it as around something round.
class Cards {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  /** A strip of corners: each row holds two points, the way they face, their place in the picture and their light. */
  strip(rows: { a: Vector3; b: Vector3; n: Vector3; v: number; light: number }[], flip = false) {
    const at = this.p.length / 3; rows.forEach(({ a, b, n, v, light }, k) => { this.p.push(a.x, a.y, a.z, b.x, b.y, b.z); this.n.push(n.x, n.y, n.z, n.x, n.y, n.z); this.u.push(v, flip ? 1 : 0, v, flip ? 0 : 1); this.c.push(light, light, light, light, light, light); if (k) { const q = at + k * 2; this.i.push(q - 2, q, q - 1, q - 1, q, q + 1); } });
  }
  done() { const g = new BufferGeometry(); for (const [k, v, s] of [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.u, 2], ["color", this.c, 3]] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(v), s)); g.setIndex(this.i); return g; }
}
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0);
const lit = (g: BufferGeometry, light: (y: number) => number) => { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) a.fill(light(p.getY(i)), i * 3, i * 3 + 3); g.setAttribute("color", new BufferAttribute(a, 3)); return g; };
const limb = (from: Vector3, to: Vector3, a: number, b: number, n = 7) => { const d = to.clone().sub(from), g = new CylinderGeometry(b, a, d.length(), n, 1, true); g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, d.clone().normalize())); g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2); return g; };
function fir(seed: number) {
  const { r, R } = maker(seed), g = new Cards(), LEVELS = 21;
  for (let l = 0; l < LEVELS; l++) { const y = 0.1 + 0.84 * (l / LEVELS) ** 0.92, n = Math.round(MathUtils.lerp(8.6, 4, y)), turn = r() * 6.28; for (let k = 0; k < n; k++) {
    const a = turn + (k / n) * 6.28 + R(-0.25, 0.25), long = (0.285 * (1 - y) ** 0.82 + 0.03) * R(0.78, 1.14), pitch = MathUtils.lerp(-0.42, 0.5, y) + R(-0.1, 0.1), half = long * 0.3, roll = R(-0.55, 0.55), h = y + R(-0.015, 0.015), out = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(Math.cos(roll)).addScaledVector(UP, Math.sin(roll)).multiplyScalar(half);
    const q = V(0, h, 0), rows = []; for (let s = 0; s < 4; s++) { const t = s / 3; if (s) { const b = pitch + (t - 0.5) * 0.75; q.addScaledVector(out, (Math.cos(b) * long) / 3).addScaledVector(UP, (Math.sin(b) * long) / 3); } rows.push({ a: q.clone().sub(side), b: q.clone().add(side), n: out.clone().multiplyScalar(0.35 + t * 0.6).addScaledVector(UP, 0.55).normalize(), v: t, light: (0.2 + 0.8 * t ** 1.2) * (0.62 + 0.38 * y) * R(0.85, 1.1) }); } g.strip(rows, r() < 0.5);
  } }
  for (let k = 0; k < 3; k++) { const a = k * 1.05, s = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.03); g.strip([0, 1].map((t) => ({ a: V(0, 0.87 + t * 0.15, 0).sub(s), b: V(0, 0.87 + t * 0.15, 0).add(s), n: V(Math.sin(a), 0.5, Math.cos(a)).normalize(), v: t, light: 0.95 }))); }
  return { leaves: g.done(), wood: lit(limb(V(0, -0.03, 0), V(0, 0.93, 0), 0.021, 0.003), (y) => 0.75 - y * 0.45) };
}
function crown(seed: number, balls: [number, number, number, number][], each: number, size: number, middle: Vector3) {
  const { r, R } = maker(seed), g = new Cards();
  for (const [x, y, z, w] of balls) for (let k = 0; k < each; k++) {
    const h = R(-0.75, 1), a = r() * 6.28, f = Math.sqrt(1 - h * h), d = V(Math.cos(a) * f, h, Math.sin(a) * f), deep = R(0.45, 1), at = V(x, y, z).addScaledVector(d, w * deep), face = d.clone().add(V(R(-0.8, 0.8), R(-0.8, 0.8), R(-0.8, 0.8))).normalize(), right = V(0, 1, 0).cross(face).normalize().applyAxisAngle(face, r() * 6.28).multiplyScalar(size * R(0.8, 1.2)), top = face.clone().cross(right);
    const n = d.multiplyScalar(0.6).add(at.clone().sub(middle).normalize().multiplyScalar(0.7)).addScaledVector(UP, 0.25).normalize(), light = (0.3 + 0.7 * deep ** 2) * MathUtils.clamp(0.62 + (at.y - middle.y) * 1.4, 0.34, 1.05);
    g.strip([-1, 1].map((t) => ({ a: at.clone().addScaledVector(top, t).sub(right), b: at.clone().addScaledVector(top, t).add(right), n, v: (t + 1) / 2, light })));
  }
  return g.done();
}
function oak(seed: number) {
  const { R } = maker(seed), balls: [number, number, number, number][] = [[0, 0.78, 0, 0.2]], wood = [limb(V(0, -0.03, 0), V(0.01, 0.4, 0), 0.034, 0.022, 9), limb(V(0.01, 0.39, 0), V(0, 0.78, 0), 0.022, 0.006)];
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + R(-0.2, 0.2), d = R(0.17, 0.27), to = V(Math.cos(a) * d, R(0.48, 0.7), Math.sin(a) * d); balls.push([to.x, to.y, to.z, R(0.13, 0.18)]); wood.push(limb(V(0.01, R(0.3, 0.42), 0), to, 0.014, 0.004, 5)); }
  return { leaves: crown(seed + 3, balls, 30, 0.095, V(0, 0.58, 0)), wood: lit(mergeGeometries(wood), (y) => 0.8 - y * 0.5) };
}
/** Photographs a tree from the side, so that the far ones can be cards. */
function shoot(renderer: WebGLRenderer, parts: InstancedMesh[], wide: number, high: number) {
  const scene = new Scene(), eye = new OrthographicCamera(-wide / 2, wide / 2, high, 0, 0, 4); eye.position.z = 2; scene.add(...parts.map((p) => { const o = new InstancedMesh(p.geometry, p.material, 1); o.setMatrixAt(0, new Matrix4()); paint(o, 1); o.frustumCulled = false; return o; }));
  const old = { clear: renderer.getClearColor(new Color()), a: renderer.getClearAlpha(), near: U.clear.value }; U.clear.value = 0;
  const maps = [1, 2].map((bake) => { const t = new WebGLRenderTarget(512, 768, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, samples: 4 }); for (const p of parts) { const m = p.material as ShaderMaterial; m.uniforms.bake.value = bake; m.blending = NoBlending; } renderer.setClearColor(bake === 1 ? 0x2a3820 : 0x80c0c0, 0); renderer.setRenderTarget(t); renderer.render(scene, eye); return t.texture; });
  for (const p of parts) (p.material as ShaderMaterial).uniforms.bake.value = 0; renderer.setRenderTarget(null); renderer.setClearColor(old.clear, old.a); U.clear.value = old.near; return maps;
}

interface Way { x: (s: number) => number; y: (s: number) => number; slope: (s: number) => number; half: number; end: number; size: number }
/** Sends only the filled part to the graphics card. */
const send = (o: InstancedMesh) => { for (const a of [o.instanceMatrix, o.instanceColor!]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, o.count) * a.itemSize); a.needsUpdate = true; } };
/** The lists are in the order of the road, so only the part in view is looked at. */
const from = (list: Plant[], s: number) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].s < s) a = m + 1; else b = m; } return a; };
interface Plant { s: number; m: Matrix4; c: Color; x: number }
/** Woods, bushes, grass, stones, rails and lamps along the whole road. Placed again whenever the page changes its length. */
export function createSides(renderer: WebGLRenderer, look: Look, art: Pictures, light: boolean) {
  const root = new Group(), tint = look.land.clone().multiplyScalar(1 / Math.max(look.land.r, look.land.g, look.land.b)).lerp(new Color("#fff"), 0.72), CLOSE = light ? 9 : 15, AHEAD = 96, BACK = 62;
  const add = (g: BufferGeometry, m: ShaderMaterial, most: number) => { const o = new InstancedMesh(g, m, most); paint(o, most); o.frustumCulled = false; o.count = 0; root.add(o); return o; };
  const bark = matter({ map: art.bark }), needles = matter({ map: art.bough, cut: true, sway: 0.02, soft: 0.35, tint }), leafy = matter({ map: art.leaves, cut: true, sway: 0.03, soft: 0.45, tint });
  const kinds = [fir(3), fir(19), oak(5), oak(23)].map((t, i) => { const near = [add(t.wood, bark, 420), add(t.leaves, i < 2 ? needles : leafy, 420)], [wide, high] = i < 2 ? [0.74, 1.05] : [0.92, 1.05], [map, face] = shoot(renderer, near, wide, high); return { near, far: add(new PlaneGeometry(1, 1), flat(map, face, wide, high), 2600), all: [] as Plant[] }; });
  for (const m of [needles, leafy]) m.blending = NoBlending;
  const bush = { near: [add(crown(9, [[0, 0.3, 0, 0.3], [0.3, 0.2, 0.1, 0.22], [-0.28, 0.22, -0.05, 0.22]], 26, 0.14, V(0, 0.1, 0)), leafy, 900)], all: [] as Plant[], reach: 34 };
  const blade = new Cards(); for (let k = 0; k < 2; k++) { const a = k * 1.57, s = V(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55), up = V(0, 1, 0); const at = blade.p.length / 3; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([x, y]) => { blade.p.push(s.x * x, y, s.z * x); blade.n.push(up.x, up.y, up.z); blade.u.push((x + 1) / 2, y); const l = 0.45 + y * 0.6; blade.c.push(l, l, l); }); blade.i.push(at, at + 1, at + 2, at, at + 2, at + 3); }
  const reach = light ? 6 : 10, grass = { near: [add(blade.done(), matter({ map: art.grass, cut: true, sway: 0.16, soft: 0.5, fade: reach, tint }), light ? 3600 : 10000)], all: [] as Plant[], reach };
  const rock = new IcosahedronGeometry(1, 3); { const p = rock.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.22 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.y * 2.7) + 0.13 * Math.sin(v.z * 5.3 + v.x * 4) + 0.06 * Math.sin(v.y * 11 + v.z * 9); p.setXYZ(i, v.x * k * 1.25, v.y * k * 0.72, v.z * k); } rock.computeVertexNormals(); lit(rock, (y) => 0.2 + Math.max(0, y) * 0.28); }
  const stone = { near: [add(rock, matter({}), 500)], all: [] as Plant[], reach: 50 };
  // Shade where trunks and stones meet the ground.
  const shade = add(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({ transparent: true, depthWrite: false, blending: MultiplyBlending, premultipliedAlpha: true, uniforms: U, vertexShader: "varying vec2 u; varying vec3 w; void main(){ u = uv*2. - 1.; vec4 q = modelMatrix*instanceMatrix*vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }", fragmentShader: "varying vec2 u; varying vec3 w; void main(){ float k = smoothstep(1., 0., length(u))*.72*(1. - smoothstep(10., 44., distance(w, cameraPosition))); gl_FragColor = vec4(vec3(1. - k), 1.); }" }), 3200); shade.renderOrder = 1;

  // ---- what people built: lamps, rails with reflectors, posts
  const metal = matter({ metal: true }), arm = new TubeGeometry(new CatmullRomCurve3([V(0, 0.78, 0), V(0, 0.97, 0), V(-0.05, 1.06, 0), V(-0.24, 1.085, 0)]), 14, 0.0085, 6), steel = (g: BufferGeometry, v: number) => { g.deleteAttribute("uv"); return lit(g.index ? g.toNonIndexed() : g, () => v); };
  const poles = add(mergeGeometries([steel(new CylinderGeometry(0.0095, 0.016, 0.8, 8).translate(0, 0.4, 0), 0.34), steel(new CylinderGeometry(0.021, 0.024, 0.07, 8).translate(0, 0.035, 0), 0.24), steel(arm, 0.34), steel(new BoxGeometry(0.115, 0.014, 0.04).translate(-0.27, 1.088, 0), 0.3)]), metal, 220);
  const glass = new Color(1, 1, 1), bulb = { color: glass }, heads = add(new BoxGeometry(0.095, 0.005, 0.032).translate(-0.272, 1.079, 0), shiny(glass), 220);
  const RAIL = 0.5, beam = new BufferGeometry(); { const prof = [[0, 0.058], [0.008, 0.064], [0.008, 0.074], [0, 0.08], [0, 0.085], [0.008, 0.091], [0.008, 0.101], [0, 0.107]], p: number[] = [], i: number[] = []; for (const z of [-RAIL / 2, RAIL / 2]) for (const [x, y] of prof) p.push(x, y, z); for (let k = 0; k < 7; k++) { const a = k, b = k + 1, c = k + 8, d = k + 9; i.push(a, c, b, b, c, d, a, b, c, b, d, c); } beam.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); beam.setIndex(i); }
  const rails = add(mergeGeometries([steel((() => { const g = beam.toNonIndexed(); g.computeVertexNormals(); return g; })(), 0.5), steel(new BoxGeometry(0.009, 0.1, 0.012).translate(-0.007, 0.05, 0), 0.3)]), metal, 900), cats = add(new BoxGeometry(0.005, 0.016, 0.011).translate(0.011, 0.083, 0), shiny(new Color(1.5, 0.62, 0.16)), 900);
  const posts = add(steel(new BoxGeometry(0.014, 0.115, 0.01).translate(0, 0.0575, 0), 0.75), metal, 600), eyes = add(new BoxGeometry(0.008, 0.02, 0.012).translate(0, 0.095, 0), shiny(new Color(1.4, 1.3, 1.1)), 600);

  const q = new Quaternion(), e = V(), z = V(), I = new Matrix4(), lamps: { x: number; y: number; s: number }[] = [], lampM: Matrix4[] = [], railM: { s: number; m: Matrix4 }[] = [], postM: { s: number; m: Matrix4 }[] = []; let at = 1e9;
  const sets = () => [...kinds, bush, grass, stone];
  return {
    root, lamps, bulb,
    plant({ x, y, slope, half, end, size: car }: Way) {
      const { r, R } = maker(5), edge = half * 1.16, last = end + AHEAD, k = MathUtils.clamp(car / 0.24, 0.55, 1.15); for (const o of sets()) o.all.length = 0;
      const put = (to: Plant[], s: number, off: number, wide: number, tall: number, c: Color, lower = 0) => { const px = x(s) + off; to.push({ s, x: px, c, m: new Matrix4().compose(e.set(px, y(s) - lower, -s), q.setFromAxisAngle(UP, r() * 6.28), z.set(wide, tall, wide)) }); };
      const green = () => { const v = R(0.72, 1.2); return new Color(v * R(0.9, 1.15), v, v * R(0.82, 1.02)); };
      for (let s = -BACK; s < last; s += 1 / 13) { // the further from the road, the denser the wood
        const side = r() < 0.5 ? -1 : 1, off = edge + 0.55 + r() ** 1.5 * 34, wood = Math.sin(s * 0.21 + side * 2) + Math.sin(s * 0.083 + side) * 0.8; if (off < edge + 2.4 && wood < 0.5 + r()) continue;
        const pine = r() < 0.72 + 0.2 * Math.sin(s * 0.05 + side), i = pine ? (r() < 0.5 ? 0 : 1) : r() < 0.5 ? 2 : 3, tall = (pine ? R(1, 2.05) : R(0.72, 1.25)) * MathUtils.lerp(0.72, 1, Math.min(1, (off - edge) / 3)) * k; put(kinds[i].all, s, side * off, tall * (pine ? R(0.9, 1.15) : R(0.95, 1.2)), tall, green(), 0.01);
      }
      for (let s = -BACK; s < last; s += 1 / 2.6) { const side = r() < 0.5 ? -1 : 1, v = R(0.16, 0.42) * k; put(bush.all, s, side * (edge + 0.3 + r() ** 1.6 * 7), v, v * R(0.75, 1.1), green(), 0.01); if (r() < 0.24) { const w = (r() < 0.14 ? R(0.1, 0.24) : R(0.025, 0.085)) * k; put(stone.all, s, -side * (edge + 0.14 + r() ** 1.4 * 5), w, w * R(0.8, 1.1), new Color(1, 1, 1).multiplyScalar(R(0.8, 1.2)), w * 0.2); } }
      const thick = light ? 170 : 420; for (let s = -12; s < last - 40; s += 1 / thick) { const side = r() < 0.5 ? -1 : 1, off = edge + 0.04 + r() ** 1.9 * 4.2, v = R(0.034, 0.088) * (0.6 + Math.min(1, (off - edge) * 1.6) * 0.5) * k; if (Math.sin(s * 3.1 + off * 5) + Math.sin(s * 1.3 - off * 3) < -0.9) continue; put(grass.all, s, side * off, v, v * R(0.7, 1.15), green(), 0.003); }
      lamps.length = lampM.length = railM.length = postM.length = 0; const gap = 4.8 * Math.max(0.8, k);
      // None beside the spot where the camera stays behind: it would stand right in front of it.
      for (let s = -40, n = 0; s < last; s += gap, n++) { const side = n % 2 ? -1 : 1, px = x(s) + side * (half * 1.22 + 0.03); if (s < end - car * 9 || s > end + car) lampM.push(new Matrix4().compose(e.set(px, y(s), -s), q.setFromAxisAngle(UP, side > 0 ? -Math.atan(slope(s)) : Math.PI - Math.atan(slope(s))), z.setScalar(k))); lamps.push({ x: px - side * 0.27 * k, y: y(s) + 1.06 * k, s }); }
      for (let s = -50, n = 0; s < last; s += RAIL, n++) for (const side of [-1, 1]) { const bend = Math.abs(slope(s)) > 0.12 || Math.sin(s * 0.11 + side * 1.4) > 0.62, by = (v: number) => x(v) + side * half * 1.13 * Math.sqrt(1 + slope(v) ** 2), x0 = by(s - RAIL / 2), x1 = by(s + RAIL / 2), a = -Math.atan((x1 - x0) / RAIL), long = Math.hypot(x1 - x0, RAIL) / RAIL, tilt = Math.atan((y(s + 0.25) - y(s - 0.25)) / (0.5 * long)), px = (x0 + x1) / 2, m = new Matrix4().makeRotationY(side > 0 ? a + Math.PI : a).multiply(I.makeRotationX(side > 0 ? -tilt : tilt)).scale(z.set(1, k, long * 1.004)).setPosition(px, y(s), -s); if (bend) railM.push({ s, m }); else if (n % 5 === 0) postM.push({ s, m: m.clone() }); }
      for (const [o, list] of [[poles, lampM], [heads, lampM], [rails, railM.map((v) => v.m)], [cats, railM.filter((_, i) => i % 6 < 2).map((v) => v.m)], [posts, postM.map((v) => v.m)], [eyes, postM.map((v) => v.m)]] as const) { o.userData.list = list; }
      at = 1e9;
    },
    /** Draws one of everything, so that nothing has to be prepared while the car drives. */
    warm(draw: () => void) { const all = root.children as InstancedMesh[], was = all.map((o) => o.count); for (const o of all) o.count = Math.max(1, o.count); draw(); all.forEach((o, i) => { o.count = was[i]; }); },
    /** Puts what is near the car into the picture: whole trees close by, cards further away. */
    follow(s: number, cam: number) {
      if (Math.abs(s - at) > 0.4) {
        at = s; let d = 0;
        for (const { near, far, all } of kinds) { let n = 0, f = 0; for (let j = from(all, s - BACK); j < all.length; j++) { const o = all[j], v = o.s - s; if (v > AHEAD) break; const close = (v - 3) ** 2 + (o.x - cam) ** 2 < CLOSE * CLOSE; if (close && n < 420) { for (const g of near) { g.setMatrixAt(n, o.m); g.setColorAt(n, o.c); } n++; } else if (f < 2600) { far.setMatrixAt(f, o.m); far.setColorAt(f++, o.c); } if (v < 40 && v > -20 && d < 3000) { const w = o.m.elements, k = Math.hypot(w[0], w[2]) * 0.62; shade.setMatrixAt(d++, I.makeScale(k, 1, k).setPosition(w[12], w[13] + 0.018, w[14])); } } for (const g of near) g.count = n; far.count = f; for (const g of [...near, far]) { send(g); } }
        for (const { near: [g], all, reach } of [bush, grass, stone]) { let n = 0; const most = g.instanceMatrix.count; for (let j = from(all, s - Math.min(reach, 26)); j < all.length; j++) { const o = all[j], v = o.s - s; if (v > reach + 4 || n >= most) break; g.setMatrixAt(n, o.m); g.setColorAt(n++, o.c); if (g !== grass.near[0] && d < 3200 && v < 30) { const w = o.m.elements, k = Math.hypot(w[0], w[2]) * (g === stone.near[0] ? 3.6 : 1.8); shade.setMatrixAt(d++, I.makeScale(k, 1, k).setPosition(w[12], w[13] + 0.016, w[14])); } } g.count = n; send(g); }
        shade.count = d; send(shade);
        for (const o of [poles, heads, rails, cats, posts, eyes]) { let n = 0; for (const m of (o.userData.list ?? []) as Matrix4[]) { const v = -m.elements[14] - s; if (v > -BACK && v < AHEAD && n < o.instanceMatrix.count) o.setMatrixAt(n++, m); } o.count = n; send(o); }
      }
      let i = Math.max(0, lamps.findIndex((l) => l.s > s - 9)); for (let k = 0; k < LAMPS; k++, i++) { const l = lamps[i]; if (l) U.lamps.value[k].set(l.x, l.y + root.position.y, -(l.s - root.position.z)); else U.lamps.value[k].set(0, -99, 0); }
      if (lamps.length > 1) U.row.value.set(U.lamps.value[0].z, lamps[1].s - lamps[0].s, 0);
    },
  };
}
