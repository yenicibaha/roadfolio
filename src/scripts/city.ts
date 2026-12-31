import {
  DirectionalLight, HemisphereLight, MathUtils, PerspectiveCamera, Raycaster, Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, type Texture,
} from "three";
import { createBird, seat, type BirdFiles } from "./bird";
import { createCar, type CarFiles } from "./car";
import { createPace } from "./pace";
import { CAR, PARKED, VIEW, aimAt, box, createTower, hero, kerbside, type TowerFiles } from "./tower";

interface Options {
  canvas: HTMLCanvasElement; files: TowerFiles; flats: { key: string; cover: string; inside: string }[];
  bird: BirdFiles; car: CarFiles; name: string; sign: [string, string]; still: boolean; onReady: () => void;
}
interface Stop { pos: Vector3; look: Vector3; perch: Vector3; shift: Vector2; size: number }
const { lerp, clamp, damp, smootherstep } = MathUtils;

export function createCity({ canvas, files, flats, bird: model, car: carFiles, name, sign, still, onReady }: Options) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const scene = new Scene(), camera = new PerspectiveCamera(40, 1, 0.5, 1500), loader = new TextureLoader();
  let shown = false;
  const tower = createTower(files, sign, name, () => {}), first = tower.windows.length - flats.length; scene.add(tower.root);
  const homes = flats.map((f) => box(f.key)), last = flats.length + 1;

  scene.add(new HemisphereLight("#e8edff", "#cfc4c4", 2.7));
  const sun = new DirectionalLight("#ffe9d6", 1.6); sun.position.set(-3, 5, 6); scene.add(sun);
  const car = createCar(carFiles, () => {}); car.scale.setScalar(CAR); car.position.set(PARKED.x, 0.02, PARKED.z); car.rotation.y = PARKED.turn; scene.add(car);

  // ---- sharp pictures arrive just before their window does
  const asked = new Set<number>();
  function sharpen(i: number) {
    if (i < 0 || i >= flats.length || asked.has(i)) return;
    asked.add(i);
    const get = (url: string) => loader.loadAsync(url).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; renderer.initTexture(t); return t as Texture; });
    Promise.all([get(flats[i].cover), get(flats[i].inside)]).then(([a, b]) => tower.pictures(first + i, a, b)).catch(() => asked.delete(i));
  }

  // ---- the stork
  const stork = createBird(model), bird = stork.flying; bird.rotation.order = "YXZ"; scene.add(bird); seat(car, stork.driver);

  // ---- flight plan: the forecourt, the lit windows from the smallest up to the largest, then the whole building
  let width = 0, height = 0, stops: Stop[] = [], kerb: Stop;
  const DOOR = new Vector3(PARKED.x - 0.35, 1.45, PARKED.z + 1.1), OUT = new Vector3(PARKED.x - 0.6, 3.5, PARKED.z + 3.2); // the driver's window, and the air next to it
  function plan() {
    const aspect = width / height, wide = aspect > 1.05, h = hero(aspect);
    stops = [{ ...h, perch: DOOR.clone(), size: 0.62 }]; kerb = { ...kerbside(aspect), perch: DOOR.clone(), size: 0.62 };
    homes.forEach((b, i) => {
      // Large windows also look larger: they fill more of the picture.
      const part = MathUtils.mapLinear(b.w, 8.6, 17.6, 0, 1), s = i % 2 ? 1 : -1;
      const d = Math.max(b.w / ((wide ? lerp(0.46, 0.6, part) : lerp(0.8, 0.97, part)) * aspect * VIEW), b.h / (0.62 * VIEW));
      const look = new Vector3(b.cx, b.cy, b.z);
      stops.push({
        look, pos: look.clone().add(new Vector3(s * d * 0.3, -d * 0.1, d * 0.95)), shift: new Vector2(wide ? -0.13 : 0, wide ? 0.03 : 0.12),
        perch: new Vector3(b.cx + s * b.w * 0.46, b.cy + b.h * 0.5 + d * 0.035, b.z + d * 0.1), size: d / 10.5,
      });
    });
    const d = wide ? 116 : 172, pos = new Vector3(0.5 * d, 22, 0.84 * d), look = new Vector3(0, 33, -4);
    stops.push({ pos, look, shift: new Vector2(wide ? -0.2 : 0, wide ? 0.035 : -0.14), perch: new Vector3(wide ? 22 : 10, wide ? 40 : 30, 30), size: wide ? 3 : 3.6 });
  }
  function resize() { width = canvas.clientWidth; height = canvas.clientHeight; renderer.setSize(width, height, false); camera.aspect = width / height; plan(); }
  const pace = createPace(renderer, 1.5, () => renderer.setSize(width, height, false));

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const eye = new Vector3(), look = new Vector3(), shift = new Vector2(), where = new Vector3(), before = new Vector3(), speed = new Vector3(), aim = new Vector3(), step = new Vector3();
  const glass = flats.map(() => ({ open: 0, flipped: false, since: 0 }));
  let target = 0, cam = 0, wing = 0, flight = 0, clock = 0, lastTime = 0, lastTick = 0, odd = false, running = true;
  const between = (u: number, from: number, to: number) => { const i = Math.min(last - 1, Math.floor(u)); return { a: stops[i], b: stops[i + 1], e: smootherstep(u - i, from, to) }; };

  function frame(ms: number) {
    if (!running) return;
    requestAnimationFrame(frame);
    pace.tick(ms - lastTick); lastTick = ms;
    // At rest only the wings move: every other picture is enough.
    const calm = shown && Math.abs(cam - target) < 0.004 && Math.abs(wing - target) < 0.004;
    odd = !odd; if (calm && odd) return;
    const dt = Math.min(0.05, (ms - lastTime) / 1000 || 0.016); lastTime = ms; clock += dt;
    cam = damp(cam, target, 3.4, dt); wing = damp(wing, target, 4.6, dt);

    // Stork: leaves early, arrives early, then hovers at the corner of the window.
    // First it sits at the wheel; between the forecourt and the first window it climbs out and takes off.
    const g = between(wing, wing < 1 ? 0.66 : 0.08, wing < 1 ? 0.98 : 0.78), leave = wing < 1 ? smootherstep(wing, 0.48, 0.68) : 1, inside = wing < 0.485, arc = Math.sin(Math.PI * g.e);
    let big = lerp(g.a.size, g.b.size, g.e); where.lerpVectors(g.a.perch, g.b.perch, g.e); where.z += arc * 6;
    if (wing < 1) { step.lerpVectors(DOOR, OUT, leave); where.lerpVectors(step, g.b.perch, g.e); where.z += arc * 6; big = lerp(lerp(0.62, 1, leave), g.b.size, g.e); }
    stork.driver.visible = inside; bird.visible = !inside; stork.pose(1 - smootherstep(wing, 0.55, 0.7));
    stork.driver.rotation.y = still ? 0.4 : 0.55 + 0.45 * Math.sin(clock * 0.8); // looks around
    flight = damp(flight, arc > 0.05 || (leave > 0.02 && leave < 1) ? 1 : 0, 5, dt);
    speed.lerp(step.copy(where).sub(before).divideScalar(dt * big), 0.2); before.copy(where);
    bird.position.copy(where); bird.scale.setScalar(big); if (!still) bird.position.y += Math.sin(clock * 2.1) * 0.05 * big;
    aim.copy(speed).setZ(speed.z + 0.4);
    const rest = g.e > 0.5 ? g.b : g.a, yaw = g.e <= 0 && wing < 1 ? lerp(-Math.PI / 2, -0.5, leave) : flight > 0.3 ? Math.atan2(aim.x, aim.z) : rest.perch.x < rest.look.x ? 0.95 : -0.95;
    const turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.y += inside ? turn : turn * Math.min(1, dt * 6);
    bird.rotation.x = damp(bird.rotation.x, -clamp(speed.y * 0.09, -0.6, 0.75) * flight - 0.5 * (1 - flight), 5, dt);
    bird.rotation.z = damp(bird.rotation.z, clamp(turn, -0.5, 0.5) * flight, 5, dt);
    if (!still) stork.flap(dt * lerp(1.1, leave < 1 ? 2.1 : 1.5, flight));

    // Camera: comes down to the parked car, then holds still at every window and swings out in between so that the façade passes by.
    const early = cam < 0.5, c = cam < 1 ? { a: early ? stops[0] : kerb, b: early ? kerb : stops[1], e: early ? smootherstep(cam, 0.04, 0.44) : smootherstep(cam, 0.62, 0.98) } : between(cam, 0.14, 0.9);
    const hop = c.a.look.distanceTo(c.b.look), swing = Math.sin(Math.PI * c.e) * (cam > 1 && cam < last - 1 ? 6 + hop * 0.6 : 0);
    mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt);
    eye.lerpVectors(c.a.pos, c.b.pos, c.e); look.lerpVectors(c.a.look, c.b.look, c.e); shift.lerpVectors(c.a.shift, c.b.shift, c.e);
    const reach = eye.distanceTo(look) * 0.05;
    camera.position.set(eye.x + mouse.sx * reach, Math.max(1.6, eye.y - mouse.sy * reach * 0.7), eye.z + swing);
    aimAt(camera, look, shift, width, height);
    tower.sky.position.copy(camera.position);

    sharpen(Math.round(target) - 1); sharpen(Math.round(target)); if (cam > last - 0.5) flats.forEach((_, i) => sharpen(i));
    glass.forEach((h, i) => {
      const at = wing > i + 1 - 0.36; h.open = damp(h.open, at !== h.flipped ? 1 : 0, 1.9, dt); if (h.open > 0.998) h.open = 1;
      const u = tower.windows[first + i].uniforms; u.open.value = h.open;
      // Cover first, then a look inside the app, and back.
      if (Math.abs(target - i - 1) < 0.5 && h.open > 0.96 && !still) h.since += dt; else if (Math.abs(target - i - 1) >= 0.5) h.since = 0;
      u.turn.value = damp(u.turn.value, h.since % 6 > 2.4 ? 1 : 0, 3.2, dt);
    });
    renderer.render(scene, camera);
    if (tower.ready && !shown) { shown = true; canvas.classList.add("ready"); onReady(); }
  }

  const ray = new Raycaster(), spot = new Vector2();
  return {
    /** 0 is the forecourt, then one whole number per window, then the whole building. */
    fly(u: number) { target = clamp(u, 0, last); },
    jump(u: number) { target = cam = wing = clamp(u, 0, last); },
    resize,
    point(x: number, y: number) { if (!still) { mouse.x = (x / width) * 2 - 1; mouse.y = (y / height) * 2 - 1; } },
    /** Switches the glass under the pointer between black and clear. */
    knock(x: number, y: number) {
      ray.setFromCamera(spot.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      const hit = ray.intersectObjects(tower.windows.map((w) => w.glass), false)[0];
      const h = hit && glass[(hit.object.userData.home as number) - first]; if (h) h.flipped = !h.flipped;
    },
    start() { resize(); before.copy(DOOR); requestAnimationFrame(frame); },
    pause(off: boolean) { if (running === !off) return; running = !off; if (running) requestAnimationFrame(frame); },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: pace.ratio, u: cam, open: glass.map((h) => +h.open.toFixed(2)) }),
  };
}
