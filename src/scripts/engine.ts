// The engine, made from scratch without a recording: an air-cooled flat four that purrs at 850 turns a minute while the car
// stands and revs up through four gears as it gets faster. Browsers allow sound after the first tap or key press, so it
// waits for one; the button in the header switches it off for good.
const KEY = "roadfolio-engine", RATE = 44100, FIRE = 50, IDLE = 850, TOP = 5400, GEARS = [9, 18, 29, 43]; // the speed at which each gear is full

/** Sixteen turns of the crank, two cylinders firing each turn. Every cylinder is a little different, as in a real one. */
export function strokes(ctx: BaseAudioContext) {
  const count = 32, step = RATE / FIRE, length = count * step, buffer = ctx.createBuffer(1, length, RATE), out = buffer.getChannelData(0), strong = [1, 0.84, 0.94, 0.76], late = [0, 0.035, -0.02, 0.05];
  let seed = 3; const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741824) - 1;
  for (let b = 0; b < count; b++) {
    const start = Math.round((b + late[b % 4] + noise() * 0.018) * step), force = strong[b % 4] * (1 + noise() * 0.09); let air = 0;
    for (let i = 0; i < step * 2.2; i++) {
      const t = i / RATE, x = t / 0.0052; air += (noise() - air) * 0.35;
      // the valve opens, the gas rushes out, and a weaker wave comes back from the end of the pipe
      const push = x * Math.exp(1 - x), pull = t > 0.0085 ? ((t - 0.0085) / 0.006) * Math.exp(1 - (t - 0.0085) / 0.006) : 0;
      out[(start + i + length) % length] += force * (push - pull * 0.62 + air * push * 0.34);
    }
    for (let i = 0; i < 90; i++) out[(start + Math.round(step * 0.55) + i + length) % length] += noise() * Math.exp(-i / 16) * 0.05; // the valve gear ticks
  }
  let mean = 0, top = 0; for (const v of out) mean += v / length; for (let i = 0; i < length; i++) { out[i] -= mean; top = Math.max(top, Math.abs(out[i])); } for (let i = 0; i < length; i++) out[i] /= top;
  return buffer;
}
/** Turns a minute for a speed, and the gear it is driven in. A gear is kept a little longer on the way down. */
export function revs(v: number, gear: number) {
  while (gear < GEARS.length - 1 && v > GEARS[gear]) gear++;
  while (gear > 0 && v < GEARS[gear - 1] * 0.72) gear--;
  return { gear, turns: Math.max(IDLE, Math.min(TOP + 200, IDLE * (gear ? 0.9 : 1) + (TOP - IDLE) * Math.min(1.04, v / GEARS[gear]))) };
}
/** The pipes, the tin and the body, whose tones stay the same while the engine turns faster. */
export function exhaust(ctx: BaseAudioContext, to: AudioNode) {
  const into = ctx.createGain(), cover = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(); let last: AudioNode = into;
  for (const [hz, q, gain] of [[78, 1.1, 7], [165, 1.6, 5], [310, 2.2, 6], [540, 3, 5], [930, 4, 4]]) { const n = ctx.createBiquadFilter(); n.type = "peaking"; n.frequency.value = hz; n.Q.value = q; n.gain.value = gain; last.connect(n); last = n; }
  const warm = ctx.createWaveShaper(); warm.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6)); into.gain.value = 0.42;
  low.type = "highpass"; low.frequency.value = 42; cover.type = "lowpass"; cover.Q.value = 0.4; cover.frequency.value = 560; last.connect(warm).connect(low).connect(cover).connect(to); return { into, cover };
}

export function createEngine(button: HTMLButtonElement) {
  let heard = 0, close = 1, ctx: AudioContext | undefined, gain: GainNode, source: AudioBufferSourceNode, pipe: ReturnType<typeof exhaust>, fan: OscillatorNode, whir: GainNode, pace = 0, gear = 0, shifted = -9, on = true;
  try { on = localStorage.getItem(KEY) !== "off"; } catch {}
  const show = () => { const live = on && ctx?.state === "running"; button.setAttribute("aria-pressed", String(live)); button.title = live ? button.dataset.on! : button.dataset.off!; };
  const HANDS = ["pointerup", "touchend", "keydown", "click"];
  /** Browsers stop the sound when the page is left and may want another tap after coming back, so it keeps listening until it plays. */
  const arm = () => { for (const n of HANDS) addEventListener(n, hand, true); }, disarm = () => { for (const n of HANDS) removeEventListener(n, hand, true); };
  const settle = () => { if (ctx?.state === "running") { disarm(); if (document.hidden) void ctx.suspend(); } else if (on && !document.hidden) arm(); show(); };
  const wake = () => {
    if (!on) return; if (ctx?.state === "closed") ctx = undefined;
    if (!ctx) { ctx = new AudioContext(); gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); pipe = exhaust(ctx, gain); source = ctx.createBufferSource(); source.buffer = strokes(ctx); source.loop = true; source.playbackRate.value = IDLE / 30 / FIRE; source.connect(pipe.into); source.start();
      fan = ctx.createOscillator(); fan.type = "triangle"; fan.frequency.value = 200; whir = ctx.createGain(); whir.gain.value = 0; fan.connect(whir).connect(gain); fan.start();
      ctx.onstatechange = settle; }
    if (!document.hidden) ctx!.resume().then(settle, settle); show();
  };
  const hand = (e: Event) => {
    if (button.contains(e.target as Node)) return; wake(); const old = ctx;
    setTimeout(() => { if (on && !document.hidden && old && ctx === old && old.state !== "running" && e.type !== "touchend" && navigator.userActivation?.hasBeenActive !== false) { old.onstatechange = null; void old.close().catch(() => {}); ctx = undefined; wake(); } }, 600); // some never wake again: start a new one
  };
  arm();
  button.addEventListener("click", () => { on = !(on && ctx?.state === "running"); try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {} if (on) wake(); else { disarm(); void ctx?.suspend().then(show); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden) void ctx?.suspend(); else back(); });
  const back = () => { if (!ctx) return; wake(); setTimeout(wake, 350); }; // the second call is for browsers that were still falling asleep
  addEventListener("pageshow", (e) => { if (e.persisted) back(); });
  try { if (on && sessionStorage.getItem(KEY)) wake(); } catch {} // came back from a project: it was playing before
  addEventListener("pagehide", () => { try { ctx && on ? sessionStorage.setItem(KEY, "1") : sessionStorage.removeItem(KEY); } catch {} });
  button.hidden = false; show();
  // The road stops drawing when the car stands. The engine then falls back to idling by itself.
  setInterval(() => { if (ctx?.state === "running" && performance.now() - heard > 90) me.drive(0, 0.05, close); }, 50);
  const me = {
    /** Metres a second; `near` fades the sound as the car drives away. A standing car idles. */
    drive(speed: number, dt: number, near = 1) {
      if (!ctx || ctx.state !== "running") return; const now = ctx.currentTime; const at = performance.now(); dt = Math.min(0.2, heard ? (at - heard) / 1000 : dt); heard = at; close = near;
      const want = Math.min(120, Math.abs(speed)), rises = want > pace; pace += (want - pace) * (1 - Math.exp(-dt / (rises ? 0.28 : want ? 0.5 : 0.32))); if (pace < 0.15) pace = 0;
      const r = revs(pace, gear); if (r.gear !== gear) { shifted = now; gear = r.gear; } const high = (r.turns - IDLE) / (TOP - IDLE), clutch = now - shifted < 0.13 ? 0.45 : 1, load = rises && want - pace > 1 ? 1 : 0;
      source.playbackRate.setTargetAtTime(r.turns / 30 / FIRE, now, 0.09); pipe.cover.frequency.setTargetAtTime(560 + high * 1500 + load * 700 * clutch, now, 0.1);
      gain.gain.setTargetAtTime((0.22 + high * 0.07 + load * 0.05) * clutch * near, now, 0.08); fan.frequency.setTargetAtTime((r.turns / 60) * 13, now, 0.1); whir.gain.setTargetAtTime(high * 0.022, now, 0.15);
    },
    get state() { return { ctx: ctx?.state ?? "none", gain: ctx ? gain.gain.value : 0, turns: ctx ? Math.round(source.playbackRate.value * FIRE * 30) : 0, gear: gear + 1 }; },
  };
  return me;
}
