import { AdditiveBlending, BackSide, BoxGeometry, Color, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MultiplyBlending, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, TextureLoader, type BufferGeometry, type Camera, type Material, type Texture, type WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Look } from "./land";

export interface CarFiles { model: string; skin: string; plate: { text: string; country?: string } }

export function glow(r: number, g: number, b: number) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const k = c.getContext("2d")!, f = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, `rgb(${r} ${g} ${b} / 1)`); f.addColorStop(0.3, `rgb(${r} ${g} ${b} / 0.35)`); f.addColorStop(1, `rgb(${r} ${g} ${b} / 0)`);
  k.fillStyle = f; k.fillRect(0, 0, 64, 64);
  return new SpriteMaterial({ map: new CanvasTexture(c), transparent: true, blending: AdditiveBlending, depthWrite: false });
}

/** What the paint and the chrome mirror: the sky of the theme, and a row of lamps. */
function mirror(renderer: WebGLRenderer, look: Look) {
  const room = new Scene(), dome = new Mesh(new SphereGeometry(10, 32, 24), new ShaderMaterial({ side: BackSide, uniforms: { a: { value: look.zenith }, b: { value: look.horizon }, c: { value: look.lamp }, d: { value: look.land } },
    vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: "uniform vec3 a, b, c, d; varying vec3 v; void main(){ vec3 q = normalize(v); vec3 k = mix(b*2.2 + .12, a*1.6 + .05, smoothstep(0., .7, q.y)); k = mix(d*.5, k, smoothstep(-.04, .03, q.y)); float lamp = smoothstep(.05, .0, abs(q.y - .55))*smoothstep(.35, .5, fract(atan(q.x, q.z)*1.6)); k += c*lamp*5. + vec3(.75,.8,1.)*smoothstep(.55, .95, q.y)*.9; gl_FragColor = vec4(k, 1.); }" }));
  room.add(dome); const p = new PMREMGenerator(renderer), map = p.fromScene(room, 0.008).texture; p.dispose(); return map;
}

const SKY = "#62b2ea"; // the paint
const WHEELS = [[0.435, 0.835], [-0.435, 0.835], [0.435, -0.687], [-0.435, -0.687]] as const, ROUND = 0.2195;

/** One material for each name in the model. */
function dress(env: Texture, skin: Texture) {
  const shine = { envMap: env, envMapIntensity: 1.3 }, two = { side: DoubleSide };
  return {
    paint: new MeshPhysicalMaterial({ color: SKY, roughness: 0.38, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, ...shine, envMapIntensity: 1.1 }),
    trim: new MeshStandardMaterial({ map: skin, roughness: 0.7, envMap: env, envMapIntensity: 0.6 }),
    chrome: new MeshStandardMaterial({ color: "#eef1f5", metalness: 1, roughness: 0.14, ...shine, envMapIntensity: 1.7, ...two }),
    rubber: new MeshStandardMaterial({ color: "#15161a", roughness: 0.86, envMap: env, envMapIntensity: 0.5 }),
    white: new MeshStandardMaterial({ color: "#dcd8cd", roughness: 0.7, envMap: env, envMapIntensity: 0.8, ...two }),
    rim: new MeshStandardMaterial({ color: "#e6e0cf", roughness: 0.4, ...shine, ...two }),
    dark: new MeshStandardMaterial({ color: "#090a0d", roughness: 0.8, envMap: env, envMapIntensity: 0.3, ...two }),
    glass: new MeshStandardMaterial({ color: "#0a1016", roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.5, depthWrite: false, ...shine, envMapIntensity: 1.6, ...two }),
    red: new MeshStandardMaterial({ color: "#9c0d0a", roughness: 0.14, emissive: "#ff1505", ...shine }),
    amber: new MeshStandardMaterial({ color: "#cf6a0c", roughness: 0.14, emissive: "#ff7208", emissiveIntensity: 0.3, ...shine }),
    bowl: new MeshStandardMaterial({ color: "#fff", metalness: 1, roughness: 0.1, emissive: "#ffe2b0", emissiveIntensity: 0.55, ...shine, ...two }),
    bulb: new MeshBasicMaterial({ color: new Color(6, 5.1, 3.7) }),
    lamp: new MeshStandardMaterial({ color: "#fff6e2", roughness: 0.03, transparent: true, opacity: 0.25, depthWrite: false, emissive: "#ffdfa6", emissiveIntensity: 0.9, ...shine }),
  } as Record<string, MeshStandardMaterial | MeshBasicMaterial>;
}

/** The Beetle, one unit wide, nose towards -z. */
export function createCar(files: CarFiles, renderer: WebGLRenderer, look: Look, onLoad: () => void) {
  const root = new Group(), car = new Group(), env = mirror(renderer, look), wheels: Group[] = [], halos: Sprite[] = [], eye = new Vector3(); let tail: MeshStandardMaterial | undefined; root.add(car);
  const put = (g: BufferGeometry, m: Material, x: number, y: number, z: number, to = car) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 5; to.add(o); return o; };
  new GLTFLoader().load(files.model, ({ scene: beetle }) => {
    const skin = new TextureLoader().load(files.skin, onLoad); skin.flipY = false; skin.colorSpace = SRGBColorSpace; skin.anisotropy = 16;
    const look = dress(env, skin); tail = look.red as MeshStandardMaterial;
    beetle.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.material = look[(m.material as Material).name] ?? look.trim; if ((m.material as Material).transparent) m.renderOrder = 4; } });
    // One wheel is in the model; it is used four times, and each turns with the road.
    const one = beetle.getObjectByName("wheel"); if (one) { one.removeFromParent(); for (const [x, z] of WHEELS) { const turn = new Group(), side = new Group(); side.add(one.clone()); if (x < 0) side.rotation.y = Math.PI; turn.add(side); turn.position.set(x, 0.22, z); beetle.add(turn); wheels.push(turn); } }
    beetle.rotation.y = Math.PI; car.add(beetle); onLoad();
  });
  // It stands on the road, not above it.
  { const c = document.createElement("canvas"); c.width = 128; c.height = 256; const k = c.getContext("2d")!; k.fillStyle = "#fff"; k.fillRect(0, 0, 128, 256); k.filter = "blur(11px)"; k.fillStyle = "rgb(0 0 0 / .93)"; k.beginPath(); k.roundRect(26, 28, 76, 200, 26); k.fill(); const o = put(new PlaneGeometry(1.5, 3.1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(c), blending: MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false }), 0, 0.012, 0, root); o.renderOrder = 2; }
  for (const s of [-1, 1]) {
    for (const [m, x, y, z] of [[glow(255, 42, 22), 0.342, 0.35, 1.11], [glow(255, 226, 176), 0.325, 0.43, -1.19]] as const) { const o = new Sprite(m); o.position.set(s * x, y, z); o.renderOrder = 6; car.add(o); halos.push(o); }
  }
  // A plate of 52 by 11 centimetres, drawn like a European one: thin black edge, country strip, narrow letters.
  const c = document.createElement("canvas"), W = 1040, H = 220; c.width = W; c.height = H;
  const k = c.getContext("2d")!, { text, country } = files.plate, left = country ? 92 : 14;
  k.fillStyle = "#0d0d0d"; k.fillRect(0, 0, W, H); k.fillStyle = "#f7f7f3"; k.beginPath(); k.roundRect(7, 7, W - 14, H - 14, 16); k.fill();
  if (country) { k.save(); k.clip(); k.fillStyle = "#123f9c"; k.fillRect(0, 0, 92, H); k.restore(); k.fillStyle = "#fff"; k.textAlign = "center"; k.font = "700 50px Arial, sans-serif"; k.fillText(country, 50, 192, 74); }
  k.fillStyle = "#0b0b0b"; k.textAlign = "left"; k.font = '700 196px "DIN Condensed", "Arial Narrow", "Roboto Condensed", Arial, sans-serif'; k.textBaseline = "alphabetic";
  { const m = k.measureText(text), tall = m.actualBoundingBoxAscent, room = W - left - 70, sx = Math.min(1.25, room / m.width), sy = 150 / tall; k.translate(left + (W - 14 - left - m.width * sx) / 2, 185); k.scale(sx, sy); k.fillText(text, 0, 0); }
  const plate = new CanvasTexture(c); plate.colorSpace = SRGBColorSpace; plate.anisotropy = 16;
  const holder = new MeshStandardMaterial({ color: "#0b0c10", roughness: 0.6, envMap: env }), sign = new MeshBasicMaterial({ map: plate, color: "#cfcfcf" });
  put(new BoxGeometry(0.326, 0.08, 0.012).rotateX(-0.42), holder, 0, 0.415, 1.128); put(new PlaneGeometry(0.31, 0.0656).rotateX(-0.42), sign, 0, 0.4185, 1.1355);
  put(new BoxGeometry(0.326, 0.08, 0.012), holder, 0, 0.25, -1.312); put(new PlaneGeometry(0.31, 0.0656).rotateY(Math.PI), sign, 0, 0.25, -1.319);
  return {
    root,
    /** `way` in car widths since the start; `push` is how hard it goes, -1 to 1. It squats a little, and never quite stands still while it drives. */
    move(way: number, push: number, away: number, camera: Camera, seen = 1) { for (const w of wheels) w.rotation.x = (way / ROUND) % (Math.PI * 2); car.rotation.x = push * 0.012; car.position.y = Math.sin(way * 1.9) * 0.004 * Math.min(1, Math.abs(push) * 3); const on = 1 - 0.55 * Math.min(1, Math.abs(push) * 2); 
      // The glow of a lamp is only seen from its own side, and not through a hill: `seen` is 0 behind one.
      root.worldToLocal(eye.copy(camera.position)).normalize(); for (const o of halos) { const back = o.position.z > 0, k = Math.max(0, Math.min(1, (back ? eye.z : -eye.z) * 1.8 - 0.25)); o.material.opacity = seen * k * (back ? 0.15 + on * 0.4 : 0.6); o.scale.setScalar((back ? 0.34 : 0.5) * Math.max(1, away * 0.028)); }
      if (tail) tail.emissiveIntensity = 0.45 + on * 1.3; },
  };
}
