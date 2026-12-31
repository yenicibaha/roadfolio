import { AnimationMixer, BufferAttribute, DoubleSide, Group, MathUtils, Mesh, MeshLambertMaterial, SkinnedMesh, SRGBColorSpace, TextureLoader, type BufferGeometry, type Material } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface BirdFiles { model: string; skins: Record<string, string> }
const MID = 0, ss = MathUtils.smoothstep; // height of the line through its body, from bill to feet

/** Bends the flying stork: `neck` 1 raises the neck and keeps the bill level, `legs` 1 lets the legs hang. */
function bend(g: BufferGeometry, flat: Float32Array, neck: number, legs: number) {
  const N = 120, L = 2.2, fore: number[][] = [], aft: number[][] = [];
  for (const [list, angle] of [[fore, (f: number) => neck * (1.35 * ss(f, 0.05, 0.4) - 1.0 * ss(f, 0.86, 1.12))], [aft, (f: number) => -legs * 1.45 * ss(f, 0.4, 0.7)]] as const)
    for (let i = 0, x = 0, y = 0; i <= N; i++) { const a = angle((i / N) * L); list.push([x, y, a]); x += (Math.cos(a) * L) / N; y += (Math.sin(a) * L) / N; }
  const p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const f = -flat[i * 3 + 2], h = flat[i * 3 + 1] - MID, list = f > 0 ? fore : aft, q = Math.min(N - 1.001, (Math.abs(f) / L) * N), k = Math.floor(q), t = q - k, [a, b] = [list[k], list[k + 1]], at = (n: number) => a[n] + (b[n] - a[n]) * t, s = Math.sin(at(2)), c = Math.cos(at(2));
    p.setXYZ(i, flat[i * 3], MID + at(1) + c * h, (f > 0 ? -1 : 1) * (at(0) - s * h));
  }
  p.needsUpdate = true; g.computeVertexNormals();
}

/** The stork. `flying` is the whole bird, looking along +z; `driver` is only what shows above a car door, looking along -z. */
export function createBird(files: BirdFiles, onLoad = () => {}) {
  const flying = new Group(), driver = new Group(), loader = new TextureLoader();
  let mixer: AnimationMixer | undefined, shape = -1;
  const parts: [BufferGeometry, Float32Array][] = [];
  new GLTFLoader().load(files.model, ({ scene: stork, animations }) => {
    const turned = new Group(); stork.position.set(1.26, 0.2, 0); turned.add(stork); stork.updateWorldMatrix(true, true);
    const added: Mesh[] = [];
    stork.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      if (/pCube1/.test(m.name) || /pCube1/.test(m.parent?.name ?? "")) { m.visible = false; return; } // the bundle in its beak
      const skin = loader.load(files.skins[(m.material as Material).name.at(-1)!], onLoad); skin.flipY = false; skin.colorSpace = SRGBColorSpace;
      m.material = new MeshLambertMaterial({ map: skin, side: DoubleSide }); m.frustumCulled = false;
      if ((m as SkinnedMesh).isSkinnedMesh) return;
      // Everything but the wings: its points are kept where they are in flight, to be bent from there.
      const body = m.geometry.clone(), packed = body.getAttribute("position"), open = new Float32Array(packed.count * 3); // the file stores points as small integers
      for (let i = 0; i < packed.count; i++) open.set([packed.getX(i), packed.getY(i), packed.getZ(i)], i * 3);
      body.setAttribute("position", new BufferAttribute(open, 3)); body.setAttribute("normal", new BufferAttribute(new Float32Array(open.length), 3)); body.applyMatrix4(m.matrixWorld); const flat = Float32Array.from(open); parts.push([body, flat]); shape = -1; m.visible = false;
      const whole = new Mesh(body, m.material); whole.frustumCulled = false; added.push(whole);
      const bust = body.clone(), all = body.index!.array, near: number[] = []; for (let i = 0; i < all.length; i += 3) if ([0, 1, 2].every((k) => flat[all[i + k] * 3 + 2] < -0.12)) near.push(all[i], all[i + 1], all[i + 2]);
      bust.setIndex(near); bend(bust, flat, 1, 0); const head = new Mesh(bust, m.material); head.frustumCulled = false; driver.add(head);
    });
    turned.add(...added); turned.rotation.y = Math.PI; turned.scale.setScalar(0.42); flying.add(turned);
    if (animations[0]) { mixer = new AnimationMixer(stork); mixer.clipAction(animations[0]).play(); mixer.update(0.3); }
    bendAll(0); onLoad();
  });
  const bendAll = (v: number) => { shape = v; for (const [g, flat] of parts) bend(g, flat, v, v * 0.8); };
  return {
    flying, driver,
    flap(dt: number) { mixer?.update(dt); },
    /** 0: stretched out in flight. 1: neck up, legs down, as when it climbs out of the car. */
    pose(v: number) { if (!parts.length || Math.abs(v - shape) < 0.004) return; bendAll(v); },
  };
}

/** Puts the stork in the passenger seat of a car one unit wide, its neck out of the right window. */
export function seat(car: Group, driver: Group) { driver.position.set(0.43, 0.62, -0.02); driver.rotation.set(0, 0, -0.42); driver.scale.setScalar(0.46); car.add(driver); }
