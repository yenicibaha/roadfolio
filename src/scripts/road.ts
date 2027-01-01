import { BoxGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer } from "three";
import { createCar, glow, type CarFiles } from "./car";
import { clear, createSides, createSky, dissolves, type Look } from "./land";
import { createPace } from "./pace";

// The road keeps to one margin and changes sides wherever the page changes sections. There the camera comes down to the car
// and shows all of it. At the skills the car stops and the camera walks around it; at the contact it parks for good.
const EYE = 2.6, FAR = 95, REAR = 60, SHEET = 960;
const SPEED = 0.024, START = 3; // road units per scrolled pixel, and where the page's top is
const SWING = 2.4, TURN = 2.6, TURNS = 8; // how far a crossing goes sideways, how long it takes, the most there can be
const CAR = 1.7, LANE = 3.05; // metres: the car's width, and half the road's
const HORIZON = 0.24, FOOT = 0.84; // where the horizon and the car stand in the window while the page is read
const ANGLES = [0.72, -2.3, 1.35, -0.8]; // where the camera goes between sections: 0 is behind the car, half a turn in front of it

interface Stop { y: number; room: number; angle: number }

export function createRoad(canvas: HTMLCanvasElement, still: boolean, files: CarFiles, onDraw: (around: number) => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.05, 2000), css = getComputedStyle(document.documentElement), tone = (name: string) => new Color(css.getPropertyValue(name).trim() || "#223");
  const look: Look = { zenith: tone("--zenith"), horizon: tone("--horizon"), land: tone("--land"), lamp: tone("--accent") };
  const turns = new Array<number>(TURNS).fill(1e5), time = { value: 0 };
  let half = 1, end = 1e5;
  // 1 in the right margin, -1 in the left one.
  const side = (s: number) => turns.reduce((v, c, i) => v - (i % 2 ? -1 : 1) * (1 + Math.tanh((s - c) / TURN)), 1);
  const x = (s: number) => SWING * side(s), y = (s: number) => (0.55 * Math.sin(s * 0.083) + 0.3 * Math.sin(s * 0.19)) * (1 - MathUtils.smoothstep(s, end - 40, end - 12));
  const slope = (f: (s: number) => number, s: number) => (f(s + 0.05) - f(s - 0.05)) / 0.1;

  // ---- the ground, with the road drawn into it
  const uniforms = { s: { value: 0 }, turns: { value: turns }, half_: { value: 1 }, base: { value: 0 }, mid: { value: 0 }, car: { value: 0 }, end: { value: end }, land: { value: look.land }, fog_: { value: look.horizon } };
  const ground = new Mesh(new PlaneGeometry(1, 1, 1, 420), new ShaderMaterial({
    uniforms,
    // The bends are worked out per row of the ground, not per pixel. Rows lie closer together near the car.
    vertexShader: `uniform float s, base, mid, end, turns[${TURNS}]; varying vec2 w, bend; varying float d;
      float road(float s){ float v = 1., k = 1.; for (int i = 0; i < ${TURNS}; i++) { v -= k*(1. + tanh(clamp((s - turns[i])/${TURN}, -9., 9.))); k = -k; } return ${SWING}*v; }
      void main(){ float t = mix(-sqrt(${REAR}.), sqrt(${FAR}. + 25.), uv.y); d = t*abs(t) + 3.9; w = vec2(mid + position.x*260., s + d); bend = vec2(road(w.y), (road(w.y+.05) - road(w.y-.05))/.1);
        float h = .55*sin(w.y*.083) + .3*sin(w.y*.19); h = h*(1. - smoothstep(end - 40., end - 12., w.y)) - base;
        gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h, -d, 1.); }`,
    fragmentShader: `uniform float half_, end, mid, s, car; uniform vec3 land, fog_; varying vec2 w, bend; varying float d;
      float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y); }
      float line(float v, float width){ float f = fwidth(v); return (1. - smoothstep(width - f*.5, width + f, abs(v)))*min(1., width*2.5/f + .25); }
      void main(){
        float off = (w.x - bend.x)/sqrt(1. + bend.y*bend.y), over = w.y - (end - half_);
        float mid_ = off; if (over > 0.) off = length(vec2(off, over)); // the road closes in a half circle
        float away = length(vec2(w.x - car, d - 3.9)), near = 1. - smoothstep(3., 16., away);
        float patch_ = noise(w*.35)*.6 + noise(w*1.7)*.4, blade = noise(w*vec2(46., 30.));
        vec3 c = land*(.52 + patch_*.62)*(1. + (blade - .5)*.5*near);
        vec2 g = w/1.6, f = fwidth(g), n = abs(fract(g - .5) - .5)/max(f, vec2(1e-4)); vec2 q = (1. - min(n, 1.))*(1. - smoothstep(.12, .5, f)); c += land*max(q.x, q.y)*.5; // squared paper, faintly
        float r = abs(off)/half_, soft = fwidth(off)/half_*1.2;
        vec3 gravel = mix(land, vec3(.16,.155,.17), .7)*(.7 + .5*noise(w*60.)*near + .15); c = mix(c, gravel, 1. - smoothstep(1.12, 1.24 + soft, r + noise(w*9.)*.06));
        vec2 fine = fwidth(w); float fw = max(fine.x, fine.y), grain = .5 + (noise(w*150.) - .5)*.5*(1. - smoothstep(.0015, .005, fw)) + (noise(w*420.) - .5)*.5*(1. - smoothstep(.0006, .002, fw)), worn = smoothstep(.16, .0, abs(abs(mid_)/half_ - .5) - .14);
        vec3 tar = vec3(.040,.042,.060)*(1. + (grain - .5)*.9*near + (patch_ - .5)*.3 + worn*.22); c = mix(c, tar, 1. - smoothstep(1., 1. + soft, r));
        float rub = .72 + .28*noise(w*34.); c = mix(c, vec3(.56,.57,.62)*rub, line(abs(off) - half_*.91, half_*.022)*.85);
        float dash = line(mid_, half_*.022)*smoothstep(.0, .02, fract(w.y/1.1) - .02)*smoothstep(.5, .48, fract(w.y/1.1))*step(over, -half_); c = mix(c, vec3(.78,.55,.27)*rub, dash*.9);
        gl_FragColor = vec4(mix(c, fog_, smoothstep(10., 90., away)), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  ground.frustumCulled = false; scene.add(ground); scene.fog = new Fog(look.horizon, 10, 90);

  // ---- all that stands beside it, in one group that the road pulls past the car
  const halo = glow(255, 255, 255).map!, sides = createSides(look, halo), sky = createSky(look, time); scene.add(sides.root, sky);
  const COUNT = 120, GAP = 1.5, posts = new InstancedMesh(new BoxGeometry(0.014, 0.12, 0.014).translate(0, 0.06, 0), dissolves(new MeshBasicMaterial({ color: "#8b90ae" })), COUNT), eyes = new InstancedMesh(new BoxGeometry(0.018, 0.022, 0.016).translate(0, 0.1, 0.002), dissolves(new MeshBasicMaterial({ color: "#ffb35c" })), COUNT);
  posts.frustumCulled = eyes.frustumCulled = false; scene.add(posts, eyes);

  scene.add(new HemisphereLight(look.horizon.clone().lerp(new Color("#dfe6ff"), 0.75), look.land.clone().lerp(new Color("#8d86a0"), 0.5), 1.9));
  const moon = new DirectionalLight("#dfe6ff", 1.3); moon.position.set(-4, 5, -7); scene.add(moon);
  const warm = new DirectionalLight(look.lamp.clone().lerp(new Color("#fff"), 0.35), 2.1); scene.add(warm, warm.target);
  const car = createCar(files, renderer, look, () => wake()); scene.add(car.root);

  let width = 1, height = 1, depth = 4, size = 0.6, focal = 1, reach = 1, bottom = 1, target = scrollY, now = scrollY, pending = false, last = 0, odd = false, way = 0, steer = 0, lean = 0, before = 0;
  let stops: Stop[] = [], stage = { top: 1e9, long: 0 }, close = { from: 1e9, angle: 2.45 }, shade = 0.7;
  const pace = createPace(renderer, () => renderer.setSize(width, height, false));
  const m = new Matrix4(), spot = new Vector3(), dir = new Vector3(), FOV = MathUtils.radToDeg(2 * Math.atan(0.5 / 0.9)), ease = MathUtils.smootherstep;
  /** The page without the stretch on which the car stands. */
  const driven = (top: number) => top - MathUtils.clamp(top - stage.top, 0, stage.long);
  /** What the camera does at a place on the page: how close it is, its angle, and how high the car stands in the window. */
  function shot(top: number) {
    let w = 0, angle = 0, high = 0.5;
    for (const o of stops) { const c = (o.y - top) / height, k = 1 - ease(Math.abs(c - 0.5), 0.1, 0.52 + o.room * 0.1); if (k > w) { w = k; angle = o.angle; high = MathUtils.clamp(c, 0.3, 0.72); } }
    const into = ease(top, stage.top - height * 0.85, stage.top - height * 0.2), first = 0.72;
    if (stage.long && into > w) { const p = MathUtils.clamp((top - stage.top) / stage.long, 0, 1); w = into; angle = first + (p < 1 ? MathUtils.euclideanModulo(p * Math.PI * 2 + first + Math.PI, Math.PI * 2) - Math.PI - first : 0); high = shade; }
    const done = MathUtils.smoothstep(top, close.from, bottom); if (stage.long ? done > 0 : done > w) { angle = MathUtils.lerp(stage.long ? first : 0.3, close.angle, done); high = MathUtils.lerp(stage.long ? shade : 0.5, close_, done); w = stage.long ? 1 : ease(done, 0, 0.8); }
    return { w, angle, high };
  }
  let close_ = 0.64;
  function draw(dt = 0) {
    const s = START + driven(now) * SPEED, at = s + depth, base = y(at), here = side(at), kx = slope(x, at), yaw = Math.atan(kx), v = shot(now), moved = s - before; before = s;
    uniforms.s.value = s; uniforms.base.value = base; uniforms.mid.value = SWING * here;
    way += moved; steer = MathUtils.damp(steer, still ? 0 : MathUtils.clamp(moved / Math.max(dt, 0.008) / 30, -1, 1), 5, dt); lean = MathUtils.damp(lean, MathUtils.clamp((kx - slope(x, at - 1.2)) * 0.4, -0.08, 0.08), 8, dt);
    const c = car.root; c.position.set(x(at) + half * 0.5 * Math.cos(yaw), 0.004, -depth + half * 0.5 * Math.sin(yaw)); // the middle of its lane
    c.rotation.set(Math.atan(slope(y, at)), -yaw * 0.95, lean, "YXZ"); car.move(way / size, steer); uniforms.car.value = c.position.x;
    warm.position.set(c.position.x + 2.2, 2.6, c.position.z + 1.6); warm.target.position.copy(c.position);

    // From high behind, where the picture slides so that the road stands in its margin, down and around the car.
    spot.copy(c.position).setY(size * 0.36); const w = v.w, ex = SWING * here - spot.x, ez = -spot.z, ey = EYE - spot.y, flat = Math.hypot(ex, ez), from = Math.atan2(ex, ez), far = Math.hypot(flat, ey), aspect = width / height;
    const fills = aspect > 1 ? 0.3 : 0.74, near = Math.max((size * 2.5) / (fills * 2 * Math.tan(MathUtils.degToRad(FOV / 2)) * aspect), size * 3.4);
    const a = MathUtils.lerp(from, v.angle - yaw * 0.6, w), lift = MathUtils.lerp(Math.atan2(ey, flat), 0.17, w), long = Math.exp(MathUtils.lerp(Math.log(far), Math.log(near), w));
    camera.position.set(spot.x + Math.sin(a) * Math.cos(lift) * long, Math.max(size * 0.25, spot.y + Math.sin(lift) * long), spot.z + Math.cos(a) * Math.cos(lift) * long);
    const turned = a - from * (1 - w); dir.copy(spot).sub(camera.position).normalize(); dir.lerp(m_.set(-Math.sin(turned), 0, -Math.cos(turned)), 1 - w).normalize(); camera.lookAt(dir.add(camera.position));
    camera.setViewOffset(width, height, -reach * here * (1 - w), height * MathUtils.lerp(0.5 - HORIZON, 0.5 - v.high, w), width, height);

    clear.value = long * MathUtils.smoothstep(w, 0.25, 0.85);
    sky.position.set(camera.position.x, 0, camera.position.z); sides.root.position.set(0, -base, s);
    const start = Math.ceil((s - 24) / GAP);
    for (let i = 0; i < COUNT; i++) { const p = (start + (i >> 1)) * GAP, k = Math.sqrt(1 + slope(x, p) ** 2), q = p > end - half ? 0 : 1; m.makeScale(q, q, q).setPosition(x(p) + (i % 2 ? 1 : -1) * half * 1.1 * k, y(p) - base, -(p - s)); posts.setMatrixAt(i, m); eyes.setMatrixAt(i, m); }
    posts.instanceMatrix.needsUpdate = eyes.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera); onDraw(stage.long && now > stage.top - height * 0.35 && now < stage.top + stage.long + height * 0.12 ? MathUtils.clamp((now - stage.top) / stage.long, 0, 0.9999) : -1);
  }
  const m_ = new Vector3();
  let rest = 0;
  function frame(ms: number) {
    const gap = ms - last, dt = MathUtils.clamp(gap / 1000, 0.001, 0.05); last = ms; // the first gap can be negative
    now = still ? target : MathUtils.damp(now, target, 6, dt); if (Math.abs(now - target) < 0.3) now = target;
    const calm = now === target; rest = calm ? rest + 1 : 0; pace.tick(gap, calm); time.value += still ? 0 : dt;
    odd = !odd; if (!calm || !odd || rest < 12) draw(dt); // at rest only the sky moves: half the pictures are enough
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
    close.from = stage.long ? stage.top + stage.long : Math.min(bottom - 1, top(contact) - height * 0.9); close_ = MathUtils.clamp(((top(contact) + contact.offsetHeight - bottom) / height + 1) / 2, 0.5, 0.72); shade = width < 700 ? 0.4 : 0.46;
    end = START + driven(bottom) * SPEED + depth + half * 0.55; uniforms.end.value = end; sides.plant({ x, y, slope: (s) => slope(x, s), half, end }); wake();
  }
  function resize() {
    width = canvas.clientWidth; height = innerHeight; renderer.setSize(width, height, false);
    focal = height * 0.9; camera.aspect = width / height; camera.fov = FOV; depth = (EYE * 0.9) / (FOOT - HORIZON);
    // Next to the boxes where there is room, else behind them.
    const margin = (width - SHEET) / 2, roomy = margin > 90, road = roomy ? Math.min(margin * 0.43, 170) : Math.min(width * 0.235, 120);
    reach = roomy ? SHEET / 2 + Math.min(margin * 0.5, 260) : width / 2 - road * 1.1; half = (road * depth) / focal; size = (half * CAR) / LANE; car.root.scale.setScalar(size); uniforms.half_.value = half; measure();
  }
  resize(); now = target = Math.min(scrollY, bottom); before = START + driven(now) * SPEED; draw();
  return { drive(top: number) { target = MathUtils.clamp(top, 0, bottom); wake(); }, resize, measure, info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: pace.ratio, now, bottom, shot: shot(now), stage, stops, end, size }) };
}
