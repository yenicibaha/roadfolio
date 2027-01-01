import { Color, DirectionalLight, HemisphereLight, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer } from "three";
import { createCar, type CarFiles } from "./car";
import { createSides, createSky, loadLand, type Land, type Look } from "./land";
import { LIGHT, NOISE, U } from "./light";
import { createLook } from "./look";
import { createPace } from "./pace";

// The road keeps to one margin and changes sides wherever the page changes sections. There the camera comes down to the car
// and shows all of it. At the skills the car stops and the camera walks around it. After the contact the camera stays behind, and the
// car drives off into the sunrise.
const EYE = 2.6, FAR = 95, REAR = 60, SHEET = 960;
export const TOP = 1100; // the speed limit, in scrolled pixels a second: page and car keep to it
const LEAVE = 5.5, GONE = 30; // once it drives away from the camera: its speed in road units a second and how far it goes
const SPEED = 0.024, START = 3; // road units per scrolled pixel, and where the page's top is
const SWING = 2.4, TURN = 2.6, TURNS = 8; // how far a crossing goes sideways, how long it takes, the most there can be
const CAR = 1.7, LANE = 3.05; // metres: the car's width, and half the road's
const HORIZON = 0.24, FOOT = 0.84; // where the horizon and the car stand in the window while the page is read
const ANGLES = [0.72, -2.3, 1.35, -0.8]; // where the camera goes between sections: 0 is behind the car, half a turn in front of it

interface Stop { y: number; room: number; angle: number }

export interface Files extends CarFiles { land: Land }
export async function createRoad(canvas: HTMLCanvasElement, still: boolean, files: Files, onDraw: (around: number) => void, onDrive: (speed: number, dt: number, near: number) => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }), phone = Math.min(screen.width, screen.height) < 700, art = await loadLand(files.land), film = createLook(renderer);
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.04, 2000), css = getComputedStyle(document.documentElement), tone = (name: string) => new Color(css.getPropertyValue(name).trim() || "#223");
  const look: Look = { zenith: tone("--zenith"), horizon: tone("--horizon"), land: tone("--land"), lamp: tone("--accent") };
  const turns = new Array<number>(TURNS).fill(1e5), dawn = { value: 0 }, sun = { value: new Vector3(0, 0.02, -1) };
  let half = 1, end = 1e5;
  // 1 in the right margin, -1 in the left one.
  const side = (s: number) => turns.reduce((v, c, i) => v - (i % 2 ? -1 : 1) * (1 + Math.tanh((s - c) / TURN)), 1);
  const x = (s: number) => SWING * side(s), y = (s: number) => 0.55 * Math.sin(s * 0.083) + 0.3 * Math.sin(s * 0.19);
  const slope = (f: (s: number) => number, s: number) => (f(s + 0.05) - f(s - 0.05)) / 0.1;

  // ---- the ground, with the road drawn into it
  const uniforms = { ...U, s: { value: 0 }, turns: { value: turns }, half_: { value: 1 }, base: { value: 0 }, mid: { value: 0 }, land: { value: look.land }, asphalt: { value: art.asphalt }, floor_: { value: art.floor } };
  const ground = new Mesh(new PlaneGeometry(1, 1, 1, 460), new ShaderMaterial({
    uniforms,
    // The bends are worked out per row of the ground, not per pixel. Rows lie closer together near the car.
    vertexShader: `uniform float s, base, mid, turns[${TURNS}]; varying vec2 w, bend; varying vec3 p; varying float rise;
      float road(float s){ float v = 1., k = 1.; for (int i = 0; i < ${TURNS}; i++) { v -= k*(1. + tanh(clamp((s - turns[i])/${TURN}, -9., 9.))); k = -k; } return ${SWING}*v; }
      void main(){ float t = mix(-sqrt(${REAR}.), sqrt(${FAR}. + 45.), uv.y), d = t*abs(t) + 3.9; w = vec2(mid + position.x*300., s + d); bend = vec2(road(w.y), (road(w.y+.05) - road(w.y-.05))/.1);
        float h = .55*sin(w.y*.083) + .3*sin(w.y*.19) - base; rise = .55*.083*cos(w.y*.083) + .3*.19*cos(w.y*.19); p = vec3(w.x, h, -d); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D asphalt, floor_; uniform float half_; uniform vec3 land; varying vec2 w, bend; varying vec3 p; varying float rise; ${NOISE} ${LIGHT}
      #define TEX(map, k) textureGrad(map, w*(k), gx*(k), gy*(k)).rgb
      float line(float v, float width){ float f = fwidth(v); return (1. - smoothstep(width - f*.5, width + f, abs(v)))*min(1., width*2.5/f + .25); }
      /** Thin cracks where the cells of a grid meet. */
      float crack(vec2 q){ q += (noise(q*3.) - .5)*.2; vec2 i = floor(q), f = fract(q); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = g + vec2(hash(i + g), hash(i + g + 31.)) - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
      void main(){
        float off = (w.x - bend.x)/sqrt(1. + bend.y*bend.y), r = abs(off)/half_, soft = fwidth(off)/half_*1.2, away = distance(p, cameraPosition), near = 1. - smoothstep(2., 11., away), patch_ = noise(w*.35)*.6 + noise(w*1.7)*.4, lane = off/half_;
        vec3 up = normalize(vec3(0., 1., rise));
        // Every place is either road or land, and only what shows there is worked out.
        vec2 gx = dFdx(w), gy = dFdy(w); float ragged = noise(w*7.)*.5 + noise(w*23.)*.5, onRoad = 1. - smoothstep(1., 1. + soft, r + (ragged - .5)*.035), onGravel = 1. - smoothstep(1.06, 1.3 + soft, r + (ragged - .5)*.22);
        float dash = line(off, half_*.019)*smoothstep(.0, .012, fract(w.y/1.15))*smoothstep(.46, .448, fract(w.y/1.15)), edge = line(abs(off) - half_*.9, half_*.019), track = 0., mend = 0., paint = 0., fade = 1. - smoothstep(4., 15., away);
        vec3 k = vec3(0.), bump = vec3(0.), tar = vec3(0.), t = vec3(.5);
        if (onRoad < 1.) {
        // woods floor
        vec3 f1 = TEX(floor_, 1.9), f2 = textureGrad(floor_, w.yx*.47 + .37, gx.yx*.47, gy.yx*.47).rgb, ground = mix(f1, f2, .3 + .3*smoothstep(3., 14., away)); ground = ground*ground*1.5 + ground*.05; ground *= mix(vec3(1.), land/max(land.r, max(land.g, land.b)), .3)*(.55 + patch_*.8);
        // gravel beside the road
        vec3 g = onGravel > 0. ? TEX(asphalt, 1.05) : vec3(.5), gravel = vec3(.19,.175,.155)*(.35 + g.b*1.25)*(.7 + patch_*.5); k = mix(ground, gravel, onGravel); bump = mix(vec3((f1.g - .2)*.3, 0., (f1.r - .2)*.3)*near, vec3(g.r - .5, 0., g.g - .5), onGravel);
        }
        if (onRoad > 0.) {
        // asphalt: stones, tracks polished by tyres, a dark line of oil, cracks and mended places
        t = fade > 0. ? mix(vec3(.5,.5,.4), TEX(asphalt, 2.9), fade) : vec3(.5,.5,.4); float big = TEX(asphalt, .31).b;
        track = smoothstep(.15, .02, abs(abs(abs(lane) - .47) - .2));
        float oil = smoothstep(.17, .0, abs(abs(lane) - .47))*.6; vec2 m = floor(vec2(lane > 0. ? 1. : 0., w.y*.16)); mend = step(.8, hash(m + 5.))*step(.16, fract(w.y*.16))*step(.08, abs(lane))*step(abs(lane), .86);
        float split = 0., old = smoothstep(.5, .72, noise(w*.9 + 11.))*(1. - mend)*near; if (old > 0. && r < 1.) split = smoothstep(.022, .0, crack(w*vec2(3.1, 2.1)))*old; tar = vec3(.052,.054,.06)*(.35 + t.b*1.5)*(.72 + big*.5)*(1. - oil*.35)*(1. + track*.12)*(1. - mend*.34)*(1. - split*.75);
        if (max(dash, edge) > 0.) paint = max(dash, edge)*(.45 + .55*smoothstep(.16, .5, noise(w*31.)*.5 + t.b*.75)); tar = mix(tar, mix(vec3(.5), vec3(.62,.44,.15), dash)*(.6 + t.b*.5), paint);
        k = mix(k, tar, onRoad); bump = mix(bump, vec3(t.r - .5, 0., t.g - .5)*.8*fade*(1. - track*.35), onRoad);
        }
        vec3 n = normalize(up + vec3(bump.x, 0., bump.z)*1.1);
        vec3 c = k*shine(p, n, onRoad > .5 ? 0. : .25), v = normalize(cameraPosition - p);
        // the road is a little damp: it draws the lamps and the sky out towards the eye
        float gloss = onRoad > 0. ? onRoad*(1. - paint*.5)*(.5 + track*.5 + mend*.3)*(.55 + .6*smoothstep(.35, .7, noise(w*vec2(.8, .5)))) : 0.; vec3 wet = vec3(0.);
        if (gloss > 0.) for (int i = max(nearest(p), 0), to = min(i + 4, 10); i < to; i++) { vec3 l = lamps[i] - p; float q = dot(l, l); if (q > 90.) continue; vec3 h = normalize(l/sqrt(q) + v); wet += lampC*pow(max(0., dot(n, h)), 70.)*2.6/(.6 + q*.22)*(1. - q/90.); }
        if (gloss > 0.) { wet += sunC*pow(max(0., dot(n, normalize(sunD + v))), 50.)*1.7; float fres = pow(1. - max(0., dot(n, v)), 5.); c += (wet*.34 + mix(fogC, glowC, pow(max(0., dot(reflect(-v, up), sunD)), 12.))*fres*.55)*gloss; }
        gl_FragColor = vec4(haze(c, p), 1.);
      }`,
  }));
  ground.frustumCulled = false; ground.renderOrder = 8; // after what stands on it, so that nothing is worked out twice
  scene.add(ground);

  // ---- all that stands beside it, in one group that the road pulls past the car
  const sides = createSides(renderer, look, art, phone), sky = createSky(look, dawn, sun); scene.add(sides.root, sky);
  const fill = new HemisphereLight("#fff", "#fff", 1), key = new DirectionalLight("#fff", 1), warm = new DirectionalLight("#fff", 1); scene.add(fill, key, key.target, warm, warm.target);
  const car = createCar(files, renderer, look, () => wake()); scene.add(car.root);
  const night = { hemi: look.horizon.clone().lerp(new Color("#9fb0e8"), 0.45).multiplyScalar(1.15), under: look.land.clone().lerp(look.horizon, 0.4).multiplyScalar(0.42), moon: new Color("#a9bcff").multiplyScalar(0.62), fog: look.horizon.clone().multiplyScalar(0.92), lamp: look.lamp.clone().lerp(new Color("#ffb45e"), 0.45).multiplyScalar(1.7) };
  const day = { hemi: new Color("#8fa3d8").multiplyScalar(1.25), under: new Color("#8a5a48").multiplyScalar(0.55), sun: new Color("#ffb070").multiplyScalar(2.3), fog: new Color("#a06a72"), glow: new Color("#ffb070").multiplyScalar(1.05) }, moonD = new Vector3(-0.42, 0.62, -0.66).normalize();
  /** 0 is night, 1 the sunrise. */
  const light = (k: number) => {
    dawn.value = k; U.hemi.value.copy(night.hemi).lerp(day.hemi, k); U.under.value.copy(night.under).lerp(day.under, k); U.sunC.value.copy(night.moon).multiplyScalar(1 - Math.min(1, k * 2)); if (k > 0.5) U.sunC.value.copy(day.sun).multiplyScalar(k * 2 - 1);
    sun.value.set(0.03, -0.05 + k * 0.125, -1).normalize(); U.sunD.value.copy(k > 0.5 ? sun.value : moonD); U.fogC.value.copy(night.fog).lerp(day.fog, k); U.glowC.value.copy(night.fog).lerp(day.glow, k); const on = 1 - MathUtils.smoothstep(k, 0.55, 0.9); U.lampC.value.copy(night.lamp).multiplyScalar(on); sides.bulb.color.copy(night.lamp).multiplyScalar(0.25 + 3.6 * on);
    fill.color.copy(U.hemi.value); fill.groundColor.copy(U.under.value); fill.intensity = 2.1; key.color.copy(k > 0.5 ? day.sun : night.moon); key.intensity = (k > 0.5 ? k * 2 - 1 : 1 - k * 2) * 2.2;
  };

  let width = 1, height = 1, depth = 4, size = 0.6, focal = 1, reach = 1, bottom = 1, target = scrollY, now = scrollY, pending = false, last = 0, odd = false, way = 0, steer = 0, lean = 0, before = 0, beforeS = 0;
  let stops: Stop[] = [], stage = { top: 1e9, long: 0 }, close = { from: 1e9, angle: 0.12, stays: 1e9 }, shade = 0.7;
  // The canvas keeps the sharpness of the display. Only the picture behind it gets lighter while the car moves.
  let DISPLAY = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(DISPLAY); let sharp = false, able = true, slow = 0;
  const pace = createPace(0.7, 1.3, Math.min(DISPLAY, 1.5), () => fit());
  /** A device that is busy or weak gets a smaller canvas too, once and for good. */
  function fit() { if (pace.ratio < 0.95 && DISPLAY > 1.5) { DISPLAY = 1.5; able = false; sharp = false; renderer.setPixelRatio(DISPLAY); renderer.setSize(width, height, false); } const r = sharp ? DISPLAY : pace.ratio; film.size(Math.round(width * r), Math.round(height * r), sharp ? "rest" : "drive"); }
  const spot = new Vector3(), dir = new Vector3(), FOV = MathUtils.radToDeg(2 * Math.atan(0.5 / 0.9)), ease = MathUtils.smootherstep;
  /** The page without the stretch on which the car stands. */
  const driven = (top: number) => top - MathUtils.clamp(top - stage.top, 0, stage.long);
  /** What the camera does at a place on the page: how close it is, its angle, and how high the car stands in the window. */
  function shot(top: number) {
    let w = 0, angle = 0, high = 0.5;
    for (const o of stops) { const c = (o.y - top) / height, k = 1 - ease(Math.abs(c - 0.5), 0.1, 0.52 + o.room * 0.1); if (k > w) { w = k; angle = o.angle; high = MathUtils.clamp(c, 0.3, 0.72); } }
    const into = ease(top, stage.top - height * 0.85, stage.top - height * 0.2), first = 0.72;
    if (stage.long && into > w) { const p = MathUtils.clamp((top - stage.top) / stage.long, 0, 1); w = into; angle = first + (p < 1 ? MathUtils.euclideanModulo(p * Math.PI * 2 + first + Math.PI, Math.PI * 2) - Math.PI - first : 0); high = shade; }
    const done = MathUtils.smootherstep(top, close.from, close.stays); if (stage.long ? done > 0 : done > w) { angle = MathUtils.lerp(stage.long ? first : 0.3, close.angle, done); high = MathUtils.lerp(stage.long ? shade : 0.5, close_, done); w = stage.long ? 1 : ease(done, 0, 0.8); }
    return { w, angle, high, low: MathUtils.lerp(0.17, 0.2, done) };
  }
  let close_ = 0.64;
  function draw(dt = 0) {
    // Past the contact the camera stays, and only the car goes on.
    const gone = MathUtils.clamp((now - close.stays) / Math.max(1, bottom - close.stays), 0, 1), s = START + driven(Math.min(now, close.stays)) * SPEED, at = s + depth, there = at + left, base = y(at), here = side(at), kx = slope(x, at), yaw = Math.atan(kx), v = shot(now), moved = s + left - before, rolled = s - beforeS; before = s + left; beforeS = s; light(MathUtils.smoothstep(gone, 0.02, 0.8)); const turn = Math.atan(slope(x, there));
    if (dt) onDrive((rolled / SPEED / dt) * 0.012 + MathUtils.clamp(leaves / LEAVE, -1, 1) * 11, dt, 1 - (left / GONE) * 0.85); uniforms.s.value = s; uniforms.base.value = base; uniforms.mid.value = SWING * here;
    way += moved; steer = MathUtils.damp(steer, still ? 0 : MathUtils.clamp(moved / Math.max(dt, 0.008) / 30, -1, 1), 5, dt); lean = MathUtils.damp(lean, MathUtils.clamp((kx - slope(x, at - 1.2)) * 0.4, -0.08, 0.08), 8, dt);
    const c = car.root; c.position.set(x(there) + half * 0.5 * Math.cos(turn), y(there) - base + 0.004, -depth - left + half * 0.5 * Math.sin(turn)); // the middle of its lane
    c.rotation.set(Math.atan(slope(y, there)), -turn * 0.95, lean, "YXZ"); U.car.value.copy(c.position); U.ahead.value.set(Math.sin(turn), 0, -Math.cos(turn)); U.metre.value = CAR / size;

    // From high behind, where the picture slides so that the road stands in its margin, down and around the car.
    spot.set(x(at) + half * 0.5 * Math.cos(yaw), size * 0.36, -depth + half * 0.5 * Math.sin(yaw)); const w = v.w, ex = SWING * here - spot.x, ez = -spot.z, ey = EYE - spot.y, flat = Math.hypot(ex, ez), from = Math.atan2(ex, ez), far = Math.hypot(flat, ey), aspect = width / height;
    const fills = aspect > 1 ? 0.3 : 0.74, near = Math.max((size * 2.5) / (fills * 2 * Math.tan(MathUtils.degToRad(FOV / 2)) * aspect), size * 3.4);
    const a = MathUtils.lerp(from, v.angle - yaw * 0.6, w), lift = MathUtils.lerp(Math.atan2(ey, flat), v.low, w), long = Math.exp(MathUtils.lerp(Math.log(far), Math.log(near), w));
    camera.position.set(spot.x + Math.sin(a) * Math.cos(lift) * long, Math.max(size * 0.25, spot.y + Math.sin(lift) * long), spot.z + Math.cos(a) * Math.cos(lift) * long);
    const turned = a - from * (1 - w); dir.copy(spot).sub(camera.position).normalize(); dir.lerp(m_.set(-Math.sin(turned), 0, -Math.cos(turned)), 1 - w).normalize(); camera.lookAt(dir.add(camera.position));
    camera.setViewOffset(width, height, -reach * here * (1 - w), height * MathUtils.lerp(0.5 - HORIZON, 0.5 - v.high, w), width, height);

    U.clear.value = long * MathUtils.smoothstep(w, 0.25, 0.85); car.move(way / size, steer, camera.position.distanceTo(c.position) / size, camera, seen(s, base));
    sky.position.set(camera.position.x, 0, camera.position.z); sides.root.position.set(0, -base, s); sides.follow(s, SWING * here);
    // The nearest lamp lights the car as it passes.
    { let best = 99, l = U.lamps.value[0]; for (const o of U.lamps.value) { const d = o.distanceTo(c.position); if (d < best) { best = d; l = o; } } warm.position.copy(l); warm.target.position.copy(c.position); warm.color.copy(U.lampC.value); warm.intensity = 3.4 / (0.55 + best * best * 0.55); key.position.copy(c.position).addScaledVector(U.sunD.value, 5); key.target.position.copy(c.position); }
    film.draw(scene, camera, U.time.value); onDraw(stage.long && now > stage.top - height * 0.35 && now < stage.top + stage.long + height * 0.12 ? MathUtils.clamp((now - stage.top) / stage.long, 0, 0.9999) : -1);
  }
  const m_ = new Vector3();
  /** Whether the lamps can be seen over the road, which is all hills: 1 when they can, 0 when one is in between. */
  function seen(s: number, base: number) {
    const a = camera.position, b = car.root.position, h = b.y + size * 0.43; let least = 1;
    for (let i = 1; i < 40; i++) { const t = i / 41; least = Math.min(least, MathUtils.lerp(a.y, h, t) - (y(s - MathUtils.lerp(a.z, b.z, t)) - base)); }
    return MathUtils.smoothstep(least, 0, size * 0.12);
  }
  // The last stretch: the page says how far the car may go, and it drives there by itself at a speed a car would have.
  let left = 0, leaves = 0;
  const goal = () => GONE * MathUtils.clamp((now - close.stays) / Math.max(1, bottom - close.stays), 0, 1) ** 2;
  function leave(dt: number) {
    const to = goal(), home = now < close.stays, want = MathUtils.clamp((to - left) * 2.5, home ? -30 : -LEAVE, LEAVE);
    leaves = MathUtils.damp(leaves, want, home ? 8 : 1.8, dt); left = Math.max(0, left + leaves * dt); if (leaves > 0 && left >= to && !home) { left = to; leaves = 0; } if (Math.abs(to - left) < 0.02 && Math.abs(leaves) < 0.1) { left = to; leaves = 0; }
  }
  let rest = 0, rest_ = 0, free = false;
  function frame(ms: number) {
    const gap = ms - last, dt = MathUtils.clamp(gap / 1000, 0.001, 0.05); last = ms; // the first gap can be negative
    { const was = now, most = TOP * (free ? 12 : 1.15) * Math.max(1, Math.abs(target - was) / (height * 1.6)) * dt; now = still ? target : was + MathUtils.clamp(MathUtils.damp(was, target, 6, dt) - was, -most, most); } // only a jump to another part of the page is faster
    if (Math.abs(now - target) < 0.3) now = target;
    if (still) left = goal(); else leave(dt); const calm = now === target && !leaves; rest = calm ? rest + 1 : 0; if (!calm && rest_ > 2) pace.tick(gap); rest_ = calm ? 0 : rest_ + 1;
    { const f = able && rest > 10; if (f !== sharp) { sharp = f; slow = 0; fit(); } else if (sharp && rest > 16 && gap < 250) { slow = slow * 0.9 + gap * 0.1; if (rest > 50 && slow > 24) able = false; } } // too slow for every pixel: stay light
    U.time.value += still ? 0 : dt;
    odd = !odd; if (!calm || rest < 13 || (rest < 240 ? odd : rest % 4 === 0)) draw(dt); // at rest only the sky moves: fewer pictures are enough
    if (!document.hidden && (!still || rest < 20)) requestAnimationFrame(frame); else pending = false;
  }
  const wake = () => { rest = 0; if (!pending && !document.hidden) { pending = true; last = performance.now(); requestAnimationFrame(frame); } }; document.addEventListener("visibilitychange", wake);
  /** Finds the open stretches between the page's sections and the one the car stands on. */
  function measure() {
    const top = (el: Element) => el.getBoundingClientRect().top + scrollY, pin = document.querySelector<HTMLElement>(".stage"), contact = document.querySelector<HTMLElement>("#contact")!;
    bottom = Math.max(1, document.documentElement.scrollHeight - height); stage = pin ? { top: top(pin), long: Math.max(1, pin.offsetHeight - height) } : { top: 1e9, long: 0 };
    const gaps = [...document.querySelectorAll<HTMLElement>("main > section")].map((el) => ({ el, open: parseFloat(getComputedStyle(el).marginTop) })).filter(({ el, open }) => open > 20 && el !== pin && el !== contact);
    stops = gaps.map(({ el, open }, i) => ({ y: top(el) - open / 2, room: open / height, angle: ANGLES[i % ANGLES.length] }));
    const early = width < 700 ? 120 : 240; turns.fill(1e5); stops.slice(0, TURNS).forEach((o, i) => (turns[i] = START + driven(Math.max(o.y - 0.5 * height, early)) * SPEED + depth));
    const last = document.querySelector<HTMLElement>(".away"); close.stays = Math.max(1, bottom - (last?.offsetHeight ?? 0)); close.from = stage.long ? stage.top + stage.long : Math.min(close.stays - 1, top(contact) - height * 0.9); close_ = MathUtils.clamp(((top(contact) + contact.offsetHeight - close.stays) / height + 1) / 2, 0.5, 0.72); shade = width < 700 ? 0.4 : 0.46;
    end = START + driven(close.stays) * SPEED + depth; sides.plant({ x, y, slope: (s) => slope(x, s), half, end, size }); wake();
  }
  function resize() {
    width = canvas.clientWidth; height = innerHeight; renderer.setSize(width, height, false); fit();
    focal = height * 0.9; camera.aspect = width / height; camera.fov = FOV; depth = (EYE * 0.9) / (FOOT - HORIZON);
    // Next to the boxes where there is room, else behind them.
    const margin = (width - SHEET) / 2, roomy = margin > 90, road = roomy ? Math.min(margin * 0.43, 170) : Math.min(width * 0.235, 120);
    reach = roomy ? SHEET / 2 + Math.min(margin * 0.5, 260) : width / 2 - road * 1.1; half = (road * depth) / focal; size = (half * CAR) / LANE; car.root.scale.setScalar(size); uniforms.half_.value = half; measure();
  }
  resize(); now = target = Math.min(scrollY, bottom); left = goal(); beforeS = START + driven(Math.min(now, close.stays)) * SPEED; before = beforeS + left; draw(); sides.warm(() => draw()); draw();
  /** Milliseconds for the quickest of some pictures at a place on the page, waiting for the graphics card each time. */
  const bench = (top: number, ratio: number, n = 12) => { const gl = renderer.getContext(), px = new Uint8Array(4), old = now; film.size(Math.round(width * ratio), Math.round(height * ratio)); now = top; const one = () => { draw(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; one(); let ms = 1e3; for (let i = 0; i < n; i++) { const t = performance.now(); one(); ms = Math.min(ms, performance.now() - t); } now = old; fit(); return +ms.toFixed(1); };
  pace.guess(bench(now, pace.ratio, 4)); draw();
  return { /** Lifts the speed limit, for winding back. */ free(yes: boolean) { free = yes; }, drive(top: number) { target = MathUtils.clamp(top, 0, bottom); wake(); }, resize, measure, bench, info: () => ({ left, leaves, seen: seen(START + driven(Math.min(now, close.stays)) * SPEED, y(START + driven(Math.min(now, close.stays)) * SPEED + depth)), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: pace.ratio, now, bottom, shot: shot(now), stage, stops, end, size }) };
}
