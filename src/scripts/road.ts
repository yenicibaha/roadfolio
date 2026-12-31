import {
  BoxGeometry, BufferAttribute, BufferGeometry, DirectionalLight, HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from "three";
import { createCar, type CarFiles } from "./car";
import { createPace } from "./pace";
import { createBird, seat, type BirdFiles } from "./bird";
import { createFlight } from "./flight";
import { CAR, STREET, createTower, type TowerFiles } from "./tower";

// The road keeps to one margin and changes sides wherever the page changes sections. It ends in front of the building,
// where the stork gets out and flies. Road, car and building share one scene and one ground from start to end.
const EYE = 2.6, FAR = 95, SHEET = 960;
const SPEED = 0.024, START = 3; // road units per scrolled pixel, and where the page's top is
const SWING = 2.4, TURN = 2.6, TURNS = 8; // how far a crossing goes sideways, how long it takes, the most there can be
const REAR = 48; // how much of the road behind the car is drawn once the camera looks back

interface House { name: string; sign: [string, string]; flats: { key: string; cover: string; inside: string }[]; files: TowerFiles; car: CarFiles; bird: BirdFiles }

export function createRoad(canvas: HTMLCanvasElement, still: boolean, house: House, onStop: (atEnd: boolean) => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 2000);
  const turns = new Array<number>(TURNS).fill(1e5);
  let half = 1, end = 1e5;
  // 1 in the right margin, -1 in the left one.
  const side = (s: number) => turns.reduce((v, c, i) => v - (i % 2 ? -1 : 1) * (1 + Math.tanh((s - c) / TURN)), 1);
  const x = (s: number) => SWING * side(s);
  // Hills, level again well before the building.
  const y = (s: number) => (0.55 * Math.sin(s * 0.083) + 0.3 * Math.sin(s * 0.19)) * (1 - MathUtils.smoothstep(s, end - 62, end - 46));
  const slope = (f: (s: number) => number, s: number) => (f(s + 0.05) - f(s - 0.05)) / 0.1;

  // ---- squared ground with the road drawn into it
  const uniforms = { s: { value: 0 }, turns: { value: turns }, half_: { value: 1 }, keep: { value: 1 }, base: { value: 0 }, mid: { value: 0 }, end: { value: end }, rear: { value: 0 } };
  const ground = new Mesh(new PlaneGeometry(1, 1, 1, 260), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    // The bends are worked out per row of the ground, not per pixel: that was most of the cost of a frame.
    vertexShader: `uniform float s, base, mid, end, rear, turns[${TURNS}]; varying vec2 w, bend; varying float d;
      float road(float s){ float v = 1., k = 1.; for (int i = 0; i < ${TURNS}; i++) { v -= k*(1. + tanh(clamp((s - turns[i])/${TURN}, -9., 9.))); k = -k; } return ${SWING}*v; }
      void main(){ float t = uv.y; d = mix(.6 - rear, ${FAR}., t*t); w = vec2(mid + position.x*(30. + abs(d)*5.), s + d); bend = vec2(road(w.y), (road(w.y+.05) - road(w.y-.05))/.1);
        float h = .55*sin(w.y*.083) + .3*sin(w.y*.19); h = h*(1. - smoothstep(end - 62., end - 46., w.y)) - base;
        gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h, -d, 1.); }`,
    fragmentShader: `uniform float half_, end, keep, rear; varying vec2 w, bend; varying float d;
      float line(float v, float width){ float f = fwidth(v); return 1. - smoothstep(width, width + f*1.4, abs(v)); }
      void main(){
        float off = (w.x - bend.x)/sqrt(1. + bend.y*bend.y), over = w.y - (end - half_);
        float mid_ = off; if (over > 0.) off = length(vec2(off, over)); // the road closes in a half circle
        vec2 g = w/1.6, f = fwidth(g), n = abs(fract(g - .5) - .5)/max(f, vec2(1e-4)); vec2 q = (1. - min(n, 1.))*(1. - smoothstep(.12, .5, f));
        vec4 c = vec4(.70,.74,1., max(q.x, q.y)*.34*keep);
        float a = 1. - smoothstep(half_, half_ + fwidth(off)*1.4, abs(off));
        c = mix(c, vec4(.030,.034,.085,.96), a);
        float edge = line(abs(off) - half_*.9, half_*.028); c = mix(c, vec4(.80,.84,1.,.95), edge);
        float dash = line(mid_, half_*.03)*step(.5, fract(w.y/2.4))*step(over, -half_); c = mix(c, vec4(1.,.76,.42,1.), dash);
        c.a *= exp(-max(d, 0.)*max(d, 0.)/2600.)*smoothstep(${FAR}., ${FAR - 25}., d)*(rear > 0. ? smoothstep(-rear, 12. - rear, d) : 1.);
        gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
  }));
  ground.frustumCulled = false; ground.renderOrder = 2; // over the paving in front of the building
  scene.add(ground);

  // ---- reflector posts, for a sense of speed
  const COUNT = 44, GAP = 4.4;
  const posts = new InstancedMesh(new BoxGeometry(0.05, 0.42, 0.05).translate(0, 0.21, 0), new MeshBasicMaterial({ color: "#565c86", transparent: true }), COUNT);
  const lamps = new InstancedMesh(new BoxGeometry(0.07, 0.08, 0.06).translate(0, 0.4, 0.01), new MeshBasicMaterial({ color: "#ffc477", transparent: true }), COUNT);
  posts.frustumCulled = lamps.frustumCulled = false; scene.add(posts, lamps);

  // ---- stars above the horizon
  const dots = new Float32Array(150 * 3);
  for (let i = 0, r = 7; i < 150; i++) { const n = () => (r = (r * 16807) % 2147483647) / 2147483647; dots.set([(n() - 0.5) * 460, 4 + n() * 90, -190], i * 3); }
  const stars = new BufferGeometry(); stars.setAttribute("position", new BufferAttribute(dots, 3));
  const sky = new Points(stars, new PointsMaterial({ size: 1.6, sizeAttenuation: false, color: "#dfe4ff", transparent: true, opacity: 0.7 }));
  scene.add(sky);

  scene.add(new HemisphereLight("#e8edff", "#9a90a8", 2.7));
  const sun = new DirectionalLight("#ffe9d6", 1.9); sun.position.set(-3, 5, 6); scene.add(sun);
  const car = createCar(house.car, () => wake()), stork = createBird(house.bird, () => wake()), { driver } = stork; seat(car, driver); scene.add(car);

  // ---- where the road ends: the very building the flight goes around, its windows lit
  const tower = createTower(house.files, house.sign, house.name, () => wake()), home = tower.root; tower.evening(0); scene.add(home);
  const flight = createFlight({ renderer, tower, stork, flats: house.flats, still, onLoad: () => wake() });

  let width = 0, height = 0, depth = 4, size = 0.6, focal = 1, reach = 1, bottom = 1e9, wanted = 0, target = scrollY, now = scrollY, pending = false, rolling = false, last = 0, owed = 0, odd = false;
  const pace = createPace(renderer, 1.25, () => renderer.setSize(width, height, false));
  const m = new Matrix4(), spot = new Vector3(), eye = new Vector3(), FOV = MathUtils.radToDeg(2 * Math.atan(0.5 / 0.9));
  function draw(dt = 0) {
    const s = START + now * SPEED, at = s + depth, base = y(at), here = side(at);
    uniforms.s.value = s; uniforms.base.value = base; uniforms.mid.value = SWING * here;
    // The camera stays behind the car, and the picture slides so that the road stands in its margin.
    sky.position.x = SWING * here - (reach * here * 190) / focal;
    const kx = slope(x, at), turn = (kx - slope(x, at - 1.2)) * 0.4, yaw = Math.atan(kx);
    car.position.set(x(at) + half * 0.5 * Math.cos(yaw), 0.01, -depth + half * 0.5 * Math.sin(yaw)); // the middle of its lane
    driver.rotation.y = MathUtils.clamp(-kx * 0.9, -0.6, 0.6); // the stork looks into the bend
    car.rotation.set(Math.atan(slope(y, at)), -yaw * 0.95, MathUtils.clamp(turn, -0.08, 0.08), "YXZ");
    const k = home.scale.x, wall = end + 17 * k; home.position.set(x(wall), y(wall) - base, -(wall - s));
    camera.position.set(SWING * here, EYE, 0); camera.quaternion.identity();
    // The flight only moves the camera and the stork. The evening falls while they leave the car.
    let e = 0, night = 0; camera.fov = FOV;
    if (flight.flying) {
      const v = flight.update(dt); e = v.away; night = MathUtils.smoothstep(flight.at, 0.06, 0.6);
      const world = (o: Vector3, p: Vector3) => o.copy(p).multiplyScalar(k).add(home.position);
      eye.copy(camera.position).lerp(world(spot, v.pos), e); camera.position.copy(eye);
      spot.set(SWING * here, EYE, home.position.z).lerp(world(eye, v.look), e); camera.lookAt(spot);
      camera.fov = MathUtils.lerp(FOV, 40, e);
      camera.setViewOffset(width, height, (-reach * here * (1 - e)) + v.shift.x * width * e, height * ((0.5 - HORIZON) * (1 - e) + v.shift.y * e), width, height);
    } else camera.setViewOffset(width, height, -reach * here, height * (0.5 - HORIZON), width, height);
    tower.evening(night); tower.sky.position.copy(camera.position).sub(home.position).divideScalar(k);
    uniforms.rear.value = flight.flying ? REAR : 0; uniforms.keep.value = 1 - 0.6 * night; sky.visible = night < 0.5;
    const from = Math.ceil((s + 1.5 - uniforms.rear.value * 0.8) / GAP);
    for (let i = 0; i < COUNT; i++) {
      const p = (from + (i >> 1)) * GAP, k = Math.sqrt(1 + slope(x, p) ** 2), side = (i % 2 ? 1 : -1) * half * 1.2 * k;
      m.makeScale(...(p > end - half ? [0, 0, 0] : [size * 2, size * 2, size * 2]) as [number, number, number]).setPosition(x(p) + side, y(p) - base, -(p - s));
      posts.setMatrixAt(i, m); lamps.setMatrixAt(i, m);
    }
    posts.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  // Draws only while the car still has somewhere to go.
  function frame(ms: number) {
    const gap = ms - last, dt = MathUtils.clamp(gap / 1000, 0.001, 0.05); // the first gap can be negative
    if (rolling) pace.tick(gap); rolling = true; last = ms;
    // Hovering at a window: every other picture is enough.
    owed += dt; if (flight.flying && flight.calm && (odd = !odd)) return void requestAnimationFrame(frame);
    const time = Math.min(0.05, owed); owed = 0;
    // The car waits until the stork is back in its seat, and the stork until the car stands. Long jumps skip that.
    if (target < bottom - height * 1.5) flight.jump(0);
    const goal = flight.flying && target < bottom ? bottom : target;
    now = still ? goal : MathUtils.damp(now, goal, 6, time);
    if (Math.abs(now - goal) < 0.3) now = goal;
    const up = now > bottom - 6 ? wanted : 0; still ? flight.jump(up) : flight.go(up);
    draw(time);
    pending = now !== target || flight.flying;
    if (!pending) onStop(target >= bottom - 4 && !wanted);
    if (pending) requestAnimationFrame(frame); else rolling = false;
  }
  const wake = () => { if (!pending) { pending = true; last = performance.now(); requestAnimationFrame(frame); } };
  // Finds the open stretches between the page's sections: the car changes sides as each one passes it.
  function measure() {
    const gaps: number[] = [];
    document.querySelectorAll<HTMLElement>("main > section").forEach((el) => {
      const open = parseFloat(getComputedStyle(el).marginTop);
      if (open > 20) gaps.push(el.getBoundingClientRect().top + scrollY - open / 2);
    });
    const early = width < 700 ? 120 : 240;
    turns.fill(1e5); gaps.slice(0, TURNS).forEach((g, i) => (turns[i] = START + Math.max(g - foot * height, early) * SPEED + depth));
    bottom = Math.max(1, document.querySelector(".street")!.getBoundingClientRect().top + scrollY - innerHeight);
    end = START + bottom * SPEED + depth + size * 1.25 + half * 1.9;
    uniforms.end.value = end;
    // The middle of its lane at the end of the road, in the building's metres.
    const k = size / CAR, wall = end + 17 * k, stand = START + bottom * SPEED + depth;
    flight.plan(width / height, spot.set((x(stand) + half * 0.5 - x(wall)) / k, 0, (wall - stand) / k)); wake();
  }
  const HORIZON = 0.24, foot = 0.84;
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    focal = height * 0.9; camera.aspect = width / height;
    camera.position.set(0, EYE, 0); depth = (EYE * 0.9) / (foot - HORIZON);
    // Next to the boxes where there is room, else behind them.
    const margin = (width - SHEET) / 2, roomy = margin > 90, road = roomy ? Math.min(margin * 0.43, 170) : Math.min(width * 0.235, 120);
    reach = roomy ? SHEET / 2 + Math.min(margin * 0.5, 260) : width / 2 - road * 1.1;
    half = (road * depth) / focal; size = (half * CAR) / STREET.half;
    car.scale.setScalar(size); home.scale.setScalar(size / CAR); uniforms.half_.value = half;
    measure();
  }
  resize(); now = target = Math.min(scrollY, bottom); draw();
  return {
    /** `top` is how far the page is scrolled, `u` how far the flight is. */
    drive(top: number, u: number) { target = MathUtils.clamp(top, 0, bottom); wanted = u; wake(); },
    /** Starts right there, for links to the building. */
    land(u: number) { now = target = bottom; wanted = u; flight.jump(u); wake(); },
    get end() { return bottom; }, last: flight.last, resize, measure,
    point: flight.point, knock(x: number, y: number) { flight.knock(x, y, camera); },
    info: () => ({ ...flight.info(), calls: renderer.info.render.calls, ratio: pace.ratio, now, bottom }),
  };
}
