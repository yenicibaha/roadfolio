import { MathUtils, Raycaster, SRGBColorSpace, TextureLoader, Vector2, Vector3, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import type { createBird } from "./bird";
import { VIEW, box, hero, type createTower } from "./tower";

// The stork's way from the parked car up the building. Everything here is in the building's own metres;
// the road puts it into its scene, so the car, the road and the building never leave their places.
interface Stop { pos: Vector3; look: Vector3; perch: Vector3; shift: Vector2; size: number }
/** Where the camera stands. `away` is 0 behind the car on the road and 1 once the camera has left it. */
export interface View { pos: Vector3; look: Vector3; shift: Vector2; away: number }
const { lerp, clamp, damp, smootherstep: ease } = MathUtils;

export function createFlight(o: { renderer: WebGLRenderer; tower: ReturnType<typeof createTower>; stork: ReturnType<typeof createBird>; flats: { key: string; cover: string; inside: string }[]; still: boolean; onLoad: () => void }) {
  const { tower, stork, flats, still } = o, loader = new TextureLoader(), bird = stork.flying;
  const first = tower.windows.length - flats.length, homes = flats.map((f) => box(f.key)), last = flats.length + 2;
  tower.windows.slice(first).forEach((w) => (w.uniforms.open.value = 1)); // lit while the car comes closer
  bird.rotation.order = "YXZ"; bird.visible = false; tower.root.add(bird);

  const get = (url: string) => loader.loadAsync(url).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; o.renderer.initTexture(t); return t as Texture; });
  const covers = flats.map((f, i) => get(f.cover).then((t) => { tower.pictures(first + i, t, t); o.onLoad(); return t; }));
  covers.forEach((c) => c.catch(() => {}));
  // The look inside an app arrives just before its window is reached.
  const asked = new Set<number>();
  function sharpen(i: number) {
    if (i < 0 || i >= flats.length || asked.has(i)) return;
    asked.add(i); Promise.all([covers[i], get(flats[i].inside)]).then(([a, b]) => tower.pictures(first + i, a, b)).catch(() => asked.delete(i));
  }

  // ---- flight plan: beside the car, the whole building, the lit windows from the smallest to the largest, the whole building again
  let stops: Stop[] = [], beside: Pick<Stop, "pos" | "look">;
  const door = new Vector3(), out = new Vector3();
  function plan(aspect: number, car: Vector3) {
    const wide = aspect > 1.05, h = hero(aspect), at = (x: number, y: number, z: number) => new Vector3(car.x + x, y, car.z + z);
    door.copy(at(1.0, 1.45, -0.3)); out.copy(at(3.1, 3.4, -0.9)); // the passenger's window, and the air next to it
    beside = wide ? { pos: at(8.2, 2.5, 7.4), look: at(1.6, 2.7, -3) } : { pos: at(7.4, 3.2, 14.5), look: at(0.4, 3.9, -3) };
    stops = [{ ...h, perch: out, size: 1 }, { ...h, perch: new Vector3(wide ? 21 : 9, wide ? 33 : 26, 32), size: wide ? 3 : 3.6 }];
    homes.forEach((b, i) => {
      // Large windows also look larger: they fill more of the picture.
      const part = MathUtils.mapLinear(b.w, 8.6, 17.6, 0, 1), s = i % 2 ? 1 : -1;
      const d = Math.max(b.w / ((wide ? lerp(0.46, 0.6, part) : lerp(0.8, 0.97, part)) * aspect * VIEW), b.h / (0.62 * VIEW)), look = new Vector3(b.cx, b.cy, b.z);
      stops.push({
        look, pos: look.clone().add(new Vector3(s * d * 0.3, -d * 0.1, d * 0.95)), shift: new Vector2(wide ? -0.13 : 0, wide ? 0.03 : 0.12),
        perch: new Vector3(b.cx + s * b.w * 0.46, b.cy + b.h * 0.5 + d * 0.035, b.z + d * 0.1), size: d / 10.5,
      });
    });
    const d = wide ? 116 : 172;
    stops.push({ pos: new Vector3(0.5 * d, 22, 0.84 * d), look: new Vector3(0, 33, -4), shift: new Vector2(wide ? -0.2 : 0, wide ? 0.035 : -0.14), perch: new Vector3(wide ? 22 : 10, wide ? 40 : 30, 30), size: wide ? 3 : 3.6 });
  }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }, view: View = { pos: new Vector3(), look: new Vector3(), shift: new Vector2(), away: 0 };
  const where = new Vector3(), before = new Vector3(), speed = new Vector3(), aim = new Vector3(), step = new Vector3();
  const glass = flats.map(() => ({ open: 1, flipped: false, since: 0 }));
  let target = 0, cam = 0, wing = 0, flight = 0, clock = 0;
  const leg = (u: number, from: number, to: number) => { const i = clamp(Math.floor(u), 0, last - 1); return { a: stops[i], b: stops[i + 1], e: ease(u - i, from, to) }; };

  function update(dt: number): View {
    clock += dt; cam = still ? target : damp(cam, target, 3.4, dt); wing = still ? target : damp(wing, target, 4.6, dt);
    if (!target && cam < 0.002) cam = 0; if (!target && wing < 0.002) wing = 0;

    // The stork rides along in the passenger seat. At the end of the road it climbs out of its window and takes off.
    // After that it leaves every stop early, arrives early and hovers at the corner of the window.
    const start = wing < 1, leave = start ? ease(wing, 0.32, 0.52) : 1, inside = wing < 0.325, g = leg(wing, start ? 0.5 : 0.08, start ? 0.98 : 0.78), arc = Math.sin(Math.PI * g.e);
    let big = lerp(g.a.size, g.b.size, g.e); where.lerpVectors(g.a.perch, g.b.perch, g.e); where.z += arc * 6;
    if (start) { where.lerpVectors(door, out, leave).lerp(g.b.perch, g.e); where.x += arc * 7; where.y -= arc * 5; big = lerp(lerp(0.62, 1, leave), g.b.size, g.e); }
    stork.driver.visible = inside; bird.visible = !inside; stork.pose(1 - ease(wing, 0.4, 0.55));
    if (cam > 0.02) stork.driver.rotation.y = still ? -0.4 : -0.5 - 0.4 * Math.sin(clock * 0.9); // looks around
    flight = damp(flight, arc > 0.05 || (leave > 0.02 && leave < 1) ? 1 : 0, 5, dt);
    speed.lerp(step.copy(where).sub(before).divideScalar(Math.max(dt, 0.004) * big), 0.2); before.copy(where);
    bird.position.copy(where); bird.scale.setScalar(big); if (!still) bird.position.y += Math.sin(clock * 2.1) * 0.05 * big;
    aim.copy(speed).setZ(speed.z + (start ? 0 : 0.4));
    const rest = g.e > 0.5 ? g.b : g.a, yaw = start && g.e <= 0 ? lerp(Math.PI, 1.9, leave) : flight > 0.3 ? Math.atan2(aim.x, aim.z) : rest.perch.x < rest.look.x ? 0.95 : -0.95;
    const turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.y += inside || still ? turn : turn * Math.min(1, dt * 6);
    bird.rotation.x = damp(bird.rotation.x, -clamp(speed.y * 0.09, -0.6, 0.75) * flight - 0.5 * (1 - flight), 5, dt);
    bird.rotation.z = damp(bird.rotation.z, clamp(turn, -0.5, 0.5) * flight, 5, dt);
    if (!still && !inside) stork.flap(dt * lerp(1.1, leave < 1 ? 2.1 : 1.5, flight));

    // Camera: from behind the car to its right side, up and back until the building fits, then from window to window.
    const c = leg(cam, 0.14, 0.9);
    if (cam < 1) { const back = ease(cam, 0.6, 1); view.pos.lerpVectors(beside.pos, stops[1].pos, back); view.look.lerpVectors(beside.look, stops[1].look, back); view.shift.copy(stops[1].shift).multiplyScalar(back); }
    else {
      const swing = Math.sin(Math.PI * c.e) * (cam > 2 && cam < last - 1 ? 6 + c.a.look.distanceTo(c.b.look) * 0.6 : 0);
      view.pos.lerpVectors(c.a.pos, c.b.pos, c.e); view.pos.z += swing; view.look.lerpVectors(c.a.look, c.b.look, c.e); view.shift.lerpVectors(c.a.shift, c.b.shift, c.e);
    }
    mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt);
    const reach = view.pos.distanceTo(view.look) * 0.05;
    view.pos.x += mouse.sx * reach; view.pos.y = Math.max(1.6, view.pos.y - mouse.sy * reach * 0.7);
    view.away = ease(cam, 0.01, 0.3);

    if (target > 0) { sharpen(Math.round(target) - 2); sharpen(Math.round(target) - 1); if (cam > last - 0.5) flats.forEach((_, i) => sharpen(i)); }
    glass.forEach((h, i) => {
      const at = wing < 0.3 || wing > i + 2 - 0.36; h.open = still ? +(at !== h.flipped) : damp(h.open, at !== h.flipped ? 1 : 0, 1.9, dt); if (h.open > 0.998) h.open = 1;
      const u = tower.windows[first + i].uniforms, here = Math.abs(target - i - 2) < 0.5; u.open.value = h.open;
      // Cover first, then a look inside the app, and back.
      if (!here) h.since = 0; else if (h.open > 0.96 && !still) h.since += dt;
      u.turn.value = damp(u.turn.value, h.since % 6 > 2.4 ? 1 : 0, 3.2, dt);
    });
    return view;
  }

  const ray = new Raycaster(), spot = new Vector2();
  return {
    last, plan, update,
    /** 0 is the end of the road, 1 the whole building, then one number per window, then the whole building again. */
    go(u: number) { target = clamp(u, 0, last); },
    jump(u: number) { target = cam = wing = clamp(u, 0, last); },
    get target() { return target; }, get at() { return cam; },
    get flying() { return target > 0 || cam > 0 || wing > 0; },
    /** At a stop only the wings move. */
    get calm() { return Math.abs(cam - target) < 0.004 && Math.abs(wing - target) < 0.004; },
    point(x: number, y: number) { if (!still) { mouse.x = x * 2 - 1; mouse.y = y * 2 - 1; } },
    /** Switches the glass under the pointer between black and clear. */
    knock(x: number, y: number, camera: PerspectiveCamera) {
      ray.setFromCamera(spot.set(x * 2 - 1, 1 - y * 2), camera);
      const hit = ray.intersectObjects(tower.windows.map((w) => w.glass), false)[0], h = hit && glass[(hit.object.userData.home as number) - first]; if (h) h.flipped = !h.flipped;
    },
    info: () => ({ cam, wing, open: glass.map((h) => +h.open.toFixed(2)) }),
  };
}
