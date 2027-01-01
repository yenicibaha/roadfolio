import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, FrontSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, Quaternion,
  ShaderMaterial, SphereGeometry, Vector3, type Material, type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The country around the road: sky, hills, woods and street lamps. Lengths are in road units; one is about eight metres.
export interface Look { zenith: Color; horizon: Color; land: Color; lamp: Color }
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const coloured = (g: BufferGeometry, tone: string, shade = 0) => {
  const c = new Color(tone), p = g.attributes.position, a = new Float32Array(p.count * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox!;
  for (let i = 0; i < p.count; i++) { const k = 1 - shade + (shade * (p.getY(i) - min.y)) / (max.y - min.y); a.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute("color", new BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g.index ? g.toNonIndexed() : g;
};

/** Everything too far away to come closer. It follows the camera. */
export function createSky(look: Look, time: { value: number }) {
  const root = new Group(), moon = new Vector3(-0.3, 0.17, -0.94).normalize();
  const dome = new Mesh(new SphereGeometry(900, 48, 32), new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: { zenith: { value: look.zenith }, horizon: { value: look.horizon }, moon: { value: moon }, time },
    vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: `uniform vec3 zenith, horizon, moon; uniform float time; varying vec3 v;
      float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1.,0.)), f.x), mix(h(i + vec2(0.,1.)), h(i + 1.), f.x), f.y); }
      void main(){ vec3 q = normalize(v); float y = max(q.y, 0.), m = max(dot(q, moon), 0.);
        vec3 c = mix(horizon, zenith, pow(smoothstep(0., .62, y), .62)); c += (horizon*.9 + .05)*pow(m, 24.)*.55;
        vec3 g = q*150.; vec3 cell = floor(g); float s = h(cell.xy + cell.z*7.1), r = length(fract(g) - .5); c += vec3(.86,.9,1.)*step(.985, s)*smoothstep(.34, .0, r)*(.35 + 1.1*h(cell.yz + 3.))*smoothstep(.02, .2, y)*(.8 + .2*sin(time*(1. + s*3.) + s*900.));
        vec2 p = q.xz/(y + .2)*1.4 + vec2(time*.008, 0.); float k = n(p)*.5 + n(p*2.1 + 3.)*.27 + n(p*4.3 + 8.)*.15 + n(p*9.)*.08; k = smoothstep(.46, .82, k)*smoothstep(.02, .14, y)*(1. - smoothstep(.5, .95, y));
        c = mix(c, horizon*1.25 + vec3(.02) + vec3(.22,.21,.26)*pow(m, 12.), k*.7);
        float d = smoothstep(.99962, .99972, m); c = mix(c, vec3(1.,.95,.86)*(.84 + .16*n(q.xy*120.)), d);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  })); dome.renderOrder = -3; root.add(dome);
  // Three ridges, paler the further they are. The last one has a village in front of it.
  const r = random(11);
  for (const [far, high, mix, seed] of [[700, 62, 0.62, 1.3], [520, 38, 0.38, 4.1], [380, 20, 0.16, 8.7]] as const) {
    const g = new CylinderGeometry(far, far, 1, 220, 1, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), up = p.getY(i) > 0, h = 0.55 + 0.25 * Math.sin(a * 5 + seed) + 0.16 * Math.sin(a * 13 + seed * 3) + 0.09 * Math.sin(a * 31 + seed * 5); p.setY(i, up ? high * Math.max(0.12, h) : -30); }
    const o = new Mesh(g, new MeshBasicMaterial({ color: look.land.clone().multiplyScalar(0.55).lerp(look.horizon, mix), side: BackSide, depthWrite: false })); o.renderOrder = -2; root.add(o);
  }
  const at: number[] = [], tone: number[] = [];
  for (let i = 0; i < 260; i++) { const town = [-0.55, 0.42, 1.9, 3.5][i % 4], a = town + (r() + r() + r() - 1.5) * 0.16, d = 350; at.push(Math.sin(a) * d, -1 + r() * r() * 9, -Math.cos(a) * d); const c = new Color(r() < 0.8 ? "#ffbe78" : "#cfe0ff").multiplyScalar(0.35 + r() * 0.65); tone.push(c.r, c.g, c.b); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(tone), 3));
  const town = new Points(g, new ShaderMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: "varying vec3 c; uniform float size; void main(){ c = color; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); gl_PointSize = 4.5; }", fragmentShader: "varying vec3 c; void main(){ float r = length(gl_PointCoord - .5)*2.; gl_FragColor = vec4(c*pow(max(0., 1. - r), 1.4), 1.);\n#include <colorspace_fragment>\n}" }));
  town.renderOrder = -1; root.add(town);
  return root;
}

/** Nothing may stand between the camera and the car: what comes closer than this dissolves. */
export const clear = { value: 0 };
export function dissolves<T extends Material>(m: T) {
  m.onBeforeCompile = (s) => { s.uniforms.clear = clear; s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float clear;\nvoid main() { { float k = (1./gl_FragCoord.w - clear*.72)/max(clear*.16, 1e-4); if (clear > 0. && k < 1. && k < fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }"); };
  return m;
}

interface Way { x: (s: number) => number; y: (s: number) => number; slope: (s: number) => number; half: number; end: number }
/** Woods, bushes, stones and lamps along the whole road. Placed again whenever the page changes its length. */
export function createSides(look: Look, glow: Texture) {
  const root = new Group(), MOST = 1500, LAMPS = 90, solid = dissolves(new MeshLambertMaterial({ vertexColors: true }));
  const fir = mergeGeometries([coloured(new CylinderGeometry(0.03, 0.045, 0.24, 5).translate(0, 0.12, 0), "#4a3528"), ...[[0.3, 0.46, 0.38], [0.235, 0.42, 0.64], [0.16, 0.38, 0.9]].map(([w, h, y]) => coloured(new ConeGeometry(w, h, 7).translate(0, y, 0), "#4f8a6c", 0.55))]);
  const oak = mergeGeometries([coloured(new CylinderGeometry(0.03, 0.05, 0.4, 5).translate(0, 0.2, 0), "#54402f"), ...[[0, 0.62, 0, 0.27], [0.16, 0.5, 0.06, 0.19], [-0.15, 0.52, -0.05, 0.2]].map(([x, y, z, w]) => coloured(new IcosahedronGeometry(w, 1).translate(x, y, z), "#6d9a5c", 0.5))]);
  const bush = mergeGeometries([[0, 0.05, 0, 0.09], [0.08, 0.035, 0.03, 0.06], [-0.07, 0.04, -0.02, 0.07]].map(([x, y, z, w]) => coloured(new IcosahedronGeometry(w, 1).translate(x, y, z), "#57866a", 0.5)));
  const stone = coloured(new IcosahedronGeometry(0.06, 0).scale(1.3, 0.7, 1).translate(0, 0.02, 0), "#8b8fa6", 0.4);
  const kinds = [fir, oak, bush, stone].map((g) => { const o = new InstancedMesh(g, solid, MOST); o.frustumCulled = false; root.add(o); return o; });
  const pole = mergeGeometries([new CylinderGeometry(0.011, 0.018, 1.05, 6).translate(0, 0.525, 0), new BoxGeometry(0.26, 0.016, 0.02).translate(-0.12, 1.045, 0)].map((g) => coloured(g, "#6a7090")));
  const poles = new InstancedMesh(pole, solid, LAMPS), heads = new InstancedMesh(new BoxGeometry(0.1, 0.014, 0.036).translate(-0.22, 1.03, 0), dissolves(new MeshBasicMaterial({ color: look.lamp.clone().lerp(new Color("#fff"), 0.5), fog: false })), LAMPS);
  const light = (opacity: number, side = false) => new MeshBasicMaterial({ map: glow, color: look.lamp, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: side ? DoubleSide : FrontSide, fog: false });
  const pools = new InstancedMesh(new PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2).translate(-0.26, 0.012, 0), light(0.34), LAMPS), halos = new InstancedMesh(mergeGeometries([new PlaneGeometry(0.5, 0.5), new PlaneGeometry(0.5, 0.5).rotateY(Math.PI / 2)]).translate(-0.22, 1.02, 0), light(0.5, true), LAMPS);
  pools.renderOrder = 3; halos.renderOrder = 4; for (const o of [poles, heads, pools, halos]) { o.frustumCulled = false; root.add(o); }
  const m = new Matrix4(), tilt = new Matrix4(), turned = new Matrix4().makeRotationY(Math.PI), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), z = new Vector3(), tint = new Color();
  return {
    root, /** Where the lamps stand, for the light on the road. */
    plant({ x, y, half, end }: Way) {
      const r = random(5), count = [0, 0, 0, 0], last = end + 34, each = Math.min(1, (MOST * 0.9) / (last * 7));
      for (let s = -46; s < last; s += 1 / 7 / each) {
        const close = r() < 0.3, side = r() < 0.5 ? -1 : 1, kind = close ? (r() < 0.72 ? 2 : 3) : r() < 0.68 ? 0 : 1, edge = half * 1.5, off = close ? edge + 0.1 + r() * 1.1 : edge + 1.75 + r() ** 1.7 * 30;
        const over = s - end, wide = over > -1 ? Math.max(off, over < half * 3 + 2 ? edge + (close ? 0.3 : 2.1) : 0) : off; if (over > half && r() < 0.2) continue; if (count[kind] >= MOST) continue;
        const size = (kind === 0 ? 0.75 + r() * 0.75 : kind === 1 ? 0.8 + r() * 0.5 : 0.6 + r() * 0.8), behind = over > half * 2 + 2.2 && r() < 0.6 ? side * r() * 12 : x(Math.min(s, end)) + side * wide;
        m.compose(p.set(behind, y(s), -s), q.setFromAxisAngle(up, r() * 6.28), z.set(size, size * (0.9 + r() * 0.3), size)); const o = kinds[kind], i = count[kind]++; o.setMatrixAt(i, m); o.setColorAt(i, tint.copy(look.land).lerp(new Color("#fff"), 0.45 + r() * 0.3));
      }
      kinds.forEach((o, i) => { o.count = count[i]; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; });
      const gap = Math.max(4.6, (last + 20) / LAMPS); let n = 0;
      for (let s = end - half * 0.4; s > -20 && n < LAMPS; s -= gap, n++) { const side = n % 2 ? -1 : 1; m.compose(p.set(x(s) + side * half * 1.28, y(s), -s), q.setFromAxisAngle(up, side > 0 ? 0 : Math.PI), z.set(1, 1, 1)); for (const o of [poles, heads, halos]) o.setMatrixAt(n, m); // the light lies on the slope
        tilt.makeRotationX(Math.atan((y(s + 0.4) - y(s - 0.4)) / 0.8)).setPosition(x(s) + side * half * 1.28, y(s), -s); pools.setMatrixAt(n, side > 0 ? tilt : tilt.multiply(turned)); }
      for (const o of [poles, heads, pools, halos]) { o.count = n; o.instanceMatrix.needsUpdate = true; }
    },
  };
}
