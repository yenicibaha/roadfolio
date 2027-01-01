import { AdditiveBlending, BackSide, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, MultiplyBlending, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, type Material, type WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Look } from "./land";

export interface CarFiles { model: string; skin: string; plate: { text: string; country?: string } }

export function glow(r: number, g: number, b: number) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const k = c.getContext("2d")!, f = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, `rgb(${r} ${g} ${b} / 1)`); f.addColorStop(0.3, `rgb(${r} ${g} ${b} / 0.35)`); f.addColorStop(1, `rgb(${r} ${g} ${b} / 0)`);
  k.fillStyle = f; k.fillRect(0, 0, 64, 64);
  return new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, blending: AdditiveBlending, depthWrite: false });
}

/** What the paint and the chrome mirror: the sky of the theme, and a row of lamps. */
function mirror(renderer: WebGLRenderer, look: Look) {
  const room = new Scene(), dome = new Mesh(new SphereGeometry(10, 32, 24), new ShaderMaterial({ side: BackSide, uniforms: { a: { value: look.zenith }, b: { value: look.horizon }, c: { value: look.lamp }, d: { value: look.land } },
    vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: "uniform vec3 a, b, c, d; varying vec3 v; void main(){ vec3 q = normalize(v); vec3 k = mix(b*2.2 + .12, a*1.6 + .05, smoothstep(0., .7, q.y)); k = mix(d*.5, k, smoothstep(-.04, .03, q.y)); float lamp = smoothstep(.05, .0, abs(q.y - .55))*smoothstep(.35, .5, fract(atan(q.x, q.z)*1.6)); k += c*lamp*5. + vec3(.75,.8,1.)*smoothstep(.55, .95, q.y)*.9; gl_FragColor = vec4(k, 1.); }" }));
  room.add(dome); const p = new PMREMGenerator(renderer), map = p.fromScene(room, 0.02).texture; p.dispose(); return map;
}

/** The 1963 Beetle, one unit wide, nose towards -z. */
export function createCar(files: CarFiles, renderer: WebGLRenderer, look: Look, onLoad: () => void) {
  const root = new Group(), car = new Group(), env = mirror(renderer, look), brakes: MeshBasicMaterial[] = []; root.add(car);
  const put = (g: PlaneGeometry, m: Material, x: number, y: number, z: number, to = car) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 5; to.add(o); return o; };
  new GLTFLoader().load(files.model, ({ scene: beetle }) => {
    const paint = new TextureLoader().load(files.skin, onLoad); paint.flipY = false; paint.colorSpace = SRGBColorSpace; paint.anisotropy = 16;
    beetle.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.material = (m.material as Material).name.startsWith("lambert1") ? new MeshStandardMaterial({ map: paint, roughness: 0.34, metalness: 0.12, envMap: env, envMapIntensity: 1 }) : new MeshStandardMaterial({ color: "#0b1226", roughness: 0.08, metalness: 0.4, envMap: env, envMapIntensity: 1.1 }); });
    beetle.rotation.y = Math.PI; car.add(beetle); onLoad();
  });
  // It stands on the road, not above it.
  { const c = document.createElement("canvas"); c.width = 128; c.height = 256; const k = c.getContext("2d")!; k.fillStyle = "#fff"; k.fillRect(0, 0, 128, 256); k.filter = "blur(11px)"; k.fillStyle = "rgb(0 0 0 / .93)"; k.beginPath(); k.roundRect(26, 28, 76, 200, 26); k.fill(); const o = put(new PlaneGeometry(1.5, 3.1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(c), blending: MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false }), 0, 0.012, 0, root); o.renderOrder = 2; }
  for (const s of [-1, 1]) {
    const back = put(new PlaneGeometry(0.42, 0.4), glow(255, 60, 40), s * 0.37, 0.42, 1.18); brakes.push(back.material as MeshBasicMaterial);
    put(new PlaneGeometry(0.62, 0.62).rotateY(Math.PI), glow(255, 226, 176), s * 0.345, 0.4, -1.14);
    const beam = put(new PlaneGeometry(1.7, 5.2).rotateX(-Math.PI / 2), glow(255, 214, 150), s * 0.3, 0.03, -3.5, root); (beam.material as MeshBasicMaterial).opacity = 0.34; beam.renderOrder = 3;
  }
  // A plate of 52 by 11 centimetres, drawn like a European one: thin black edge, country strip, narrow letters.
  const c = document.createElement("canvas"), W = 1040, H = 220; c.width = W; c.height = H;
  const k = c.getContext("2d")!, { text, country } = files.plate, left = country ? 92 : 14;
  k.fillStyle = "#0d0d0d"; k.fillRect(0, 0, W, H); k.fillStyle = "#f7f7f3"; k.beginPath(); k.roundRect(7, 7, W - 14, H - 14, 16); k.fill();
  if (country) { k.save(); k.clip(); k.fillStyle = "#123f9c"; k.fillRect(0, 0, 92, H); k.restore(); k.fillStyle = "#fff"; k.textAlign = "center"; k.font = "700 50px Arial, sans-serif"; k.fillText(country, 50, 192, 74); }
  k.fillStyle = "#0b0b0b"; k.textAlign = "left"; k.font = '700 196px "DIN Condensed", "Arial Narrow", "Roboto Condensed", Arial, sans-serif'; k.textBaseline = "alphabetic";
  { const m = k.measureText(text), tall = m.actualBoundingBoxAscent, room = W - left - 70, sx = Math.min(1.25, room / m.width), sy = 150 / tall; k.translate(left + (W - 14 - left - m.width * sx) / 2, 185); k.scale(sx, sy); k.fillText(text, 0, 0); }
  const plate = new CanvasTexture(c); plate.colorSpace = SRGBColorSpace; plate.anisotropy = 16;
  put(new PlaneGeometry(0.325, 0.115).rotateX(-0.12), new MeshBasicMaterial({ color: "#0b0c10" }), 0, 0.478, 1.196); // its holder, over the plate the model came with
  put(new PlaneGeometry(0.31, 0.0656).rotateX(-0.12), new MeshBasicMaterial({ map: plate, fog: false, color: "#dcdcdc" }), 0, 0.478, 1.2);
  return {
    root,
    /** `way` in car widths since the start; `push` is how hard it goes, -1 to 1. It squats a little, and never quite stands still while it drives. */
    move(way: number, push: number) { car.rotation.x = push * 0.012; car.position.y = Math.sin(way * 1.9) * 0.004 * Math.min(1, Math.abs(push) * 3); for (const b of brakes) b.opacity = 1 - 0.45 * Math.min(1, Math.abs(push) * 2); },
  };
}
