import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, type Material } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface CarFiles { model: string; skin: string; plate: { text: string; country?: string } }

export function glow(r: number, g: number, b: number) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const k = c.getContext("2d")!, f = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, `rgb(${r} ${g} ${b} / 1)`); f.addColorStop(0.3, `rgb(${r} ${g} ${b} / 0.35)`); f.addColorStop(1, `rgb(${r} ${g} ${b} / 0)`);
  k.fillStyle = f; k.fillRect(0, 0, 64, 64);
  return new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, blending: AdditiveBlending, depthWrite: false });
}

/** The 1963 Beetle, one unit wide, nose towards -z. */
export function createCar(files: CarFiles, onLoad: () => void) {
  const car = new Group();
  const put = (g: PlaneGeometry, m: Material, x: number, y: number, z: number) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 2; car.add(o); return o; };
  new GLTFLoader().load(files.model, ({ scene: beetle }) => {
    const paint = new TextureLoader().load(files.skin, onLoad); paint.flipY = false; paint.colorSpace = SRGBColorSpace; paint.anisotropy = 4;
    beetle.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.material = (m.material as Material).name.startsWith("lambert1") ? new MeshLambertMaterial({ map: paint }) : new MeshLambertMaterial({ color: "#0b1226" }); });
    beetle.rotation.y = Math.PI; car.add(beetle); onLoad();
  });
  for (const s of [-1, 1]) {
    put(new PlaneGeometry(0.42, 0.4), glow(255, 60, 40), s * 0.37, 0.42, 1.18);
    const beam = put(new PlaneGeometry(1.5, 4.6).rotateX(-Math.PI / 2), glow(255, 214, 150), s * 0.3, 0.05, -3.4); (beam.material as MeshBasicMaterial).opacity = 0.2;
  }
  // A plate of 52 by 11 centimetres, drawn like a European one: thin black edge, country strip, narrow letters.
  const c = document.createElement("canvas"), W = 1040, H = 220; c.width = W; c.height = H;
  const k = c.getContext("2d")!, { text, country } = files.plate, left = country ? 92 : 14;
  k.fillStyle = "#0d0d0d"; k.fillRect(0, 0, W, H); k.fillStyle = "#f7f7f3"; k.beginPath(); k.roundRect(7, 7, W - 14, H - 14, 16); k.fill();
  if (country) { k.save(); k.clip(); k.fillStyle = "#123f9c"; k.fillRect(0, 0, 92, H); k.restore(); k.fillStyle = "#fff"; k.textAlign = "center"; k.font = "700 50px Arial, sans-serif"; k.fillText(country, 50, 192, 74); }
  k.fillStyle = "#0b0b0b"; k.textAlign = "left"; k.font = '700 196px "DIN Condensed", "Arial Narrow", "Roboto Condensed", Arial, sans-serif'; k.textBaseline = "alphabetic";
  { const m = k.measureText(text), tall = m.actualBoundingBoxAscent, room = W - left - 70, sx = Math.min(1.25, room / m.width), sy = 150 / tall; k.translate(left + (W - 14 - left - m.width * sx) / 2, 185); k.scale(sx, sy); k.fillText(text, 0, 0); }
  const plate = new CanvasTexture(c); plate.colorSpace = SRGBColorSpace; plate.anisotropy = 8;
  put(new PlaneGeometry(0.325, 0.115).rotateX(-0.12), new MeshBasicMaterial({ color: "#0b0c10" }), 0, 0.478, 1.196); // its holder, over the plate the model came with
  put(new PlaneGeometry(0.31, 0.0656).rotateX(-0.12), new MeshBasicMaterial({ map: plate, color: "#dcdcdc" }), 0, 0.478, 1.2);
  return car;
}
