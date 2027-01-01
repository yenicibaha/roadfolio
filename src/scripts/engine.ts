// The engine, made from scratch without a recording: an air-cooled flat four that purrs at 850 turns a minute while the car
// stands and revs in proportion to its speed. Browsers allow sound after the first tap or key press, so it
// waits for one; the button in the header switches it off for good.
const KEY = "roadfolio-engine", RATE = 44100, FIRE = 50, IDLE = 850, TOP = 5400, FULL = 24; // the speed at which it turns fastest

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
/** Turns a minute for a speed, in direct proportion: faster is always higher, slower is always lower. */
export const revs = (v: number) => IDLE + (TOP - IDLE) * Math.min(1, v / FULL);
/** The pipes, the tin and the body, whose tones stay the same while the engine turns faster. */
export function exhaust(ctx: BaseAudioContext, to: AudioNode) {
  const into = ctx.createGain(), cover = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(); let last: AudioNode = into;
  for (const [hz, q, gain] of [[78, 1.1, 7], [165, 1.6, 5], [310, 2.2, 6], [540, 3, 5], [930, 4, 4]]) { const n = ctx.createBiquadFilter(); n.type = "peaking"; n.frequency.value = hz; n.Q.value = q; n.gain.value = gain; last.connect(n); last = n; }
  const warm = ctx.createWaveShaper(); warm.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6)); into.gain.value = 0.42;
  low.type = "highpass"; low.frequency.value = 42; cover.type = "lowpass"; cover.Q.value = 0.4; cover.frequency.value = 560; last.connect(warm).connect(low).connect(cover).connect(to); return { into, cover };
}

/** Two bars of a small tune on an old record, crackle and all, already running backwards. */
export function record(ctx: BaseAudioContext) {
  const step = 0.15, notes = [[196, 247, 294], [0], [294, 370], [196], [220, 262, 330], [0], [330, 392], [220], [262, 330, 392], [0], [392, 494], [262], [247, 294, 370], [294], [370, 440], [247]], length = Math.round(RATE * step * notes.length), buffer = ctx.createBuffer(1, length, RATE), out = buffer.getChannelData(0);
  let seed = 9; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  notes.forEach((chord, n) => { const start = Math.round(n * step * RATE); for (const hz of chord) if (hz) for (let i = 0; i < RATE * 0.42; i++) { const t = i / RATE, p = t * hz * 6.2832; out[(start + i) % length] += (Math.sin(p) + Math.sin(p * 2) * 0.45 + Math.sin(p * 3) * 0.22) * Math.exp(-t * 7) * Math.min(1, t / 0.004) * 0.2; }
    if (n % 4 === 0) for (let i = 0; i < RATE * 0.16; i++) { const t = i / RATE; out[(start + i) % length] += Math.sin(6.2832 * (52 * t + 4 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 20) * 0.6; } });
  for (let i = 0; i < length; i++) { out[i] = Math.tanh(out[i] * 1.3) * 0.6 + (random() - 0.5) * 0.035; if (random() < 0.00035) for (let j = 0; j < 40 && i + j < length; j++) out[i + j] += (random() - 0.5) * 0.5 * Math.exp(-j / 9); }
  out.reverse(); return buffer;
}
/** A phone's speaker plays nothing below some 400 Hz, where most of an engine is. What lies above is lifted and the whole made louder, without clipping. */
export function small(ctx: BaseAudioContext, to: AudioNode) {
  const cut = ctx.createBiquadFilter(), lift = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), loud = ctx.createGain(), round = ctx.createWaveShaper();
  cut.type = "highpass"; cut.frequency.value = 130; lift.type = "highshelf"; lift.frequency.value = 480; lift.gain.value = 11; body.type = "peaking"; body.frequency.value = 620; body.Q.value = 0.8; body.gain.value = 7; loud.gain.value = 2.1;
  round.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5) / Math.tanh(1.5) * 0.176); cut.connect(lift).connect(body).connect(loud).connect(round).connect(to); return cut;
}

export function createEngine(button: HTMLButtonElement) {
  const phone = matchMedia("(hover: none) and (pointer: coarse)").matches, OPEN = phone ? 1500 : 560; let ran = false, winding = false, wind: GainNode, disc: AudioBufferSourceNode;
  let heard = 0, close = 1, ctx: AudioContext | undefined, gain: GainNode, source: AudioBufferSourceNode, pipe: ReturnType<typeof exhaust>, fan: OscillatorNode, whir: GainNode, pace = 0, on = true;
  let skipping = false, skipped = 0; addEventListener("scroll", () => { if (skipping) skipped = performance.now(); }, { passive: true }); for (const n of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(n, () => { skipping = false; }, { passive: true });
  let calm = 0;
  try { on = localStorage.getItem(KEY) !== "off"; } catch {}
  const show = () => { const live = on && ctx?.state === "running"; button.setAttribute("aria-pressed", String(live)); button.title = live ? button.dataset.on! : button.dataset.off!; };
  const HANDS = ["pointerup", "touchend", "keydown", "click"];
  /** Browsers stop the sound when the page is left and may want another tap after coming back, so it keeps listening until it plays. */
  const arm = () => { for (const n of HANDS) addEventListener(n, hand, true); }, disarm = () => { for (const n of HANDS) removeEventListener(n, hand, true); };
  const settle = () => { if (ctx?.state === "running") { ran = true; disarm(); if (document.hidden) void ctx.suspend(); } else if (on && !document.hidden) arm(); show(); };
  const wake = () => {
    if (!on) return; if (ctx?.state === "closed") ctx = undefined;
    if (!ctx) {
      // An iPhone mutes web pages with its silent switch unless they say that they play something.
      try { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) s.type = "playback"; } catch {}
      ctx = new AudioContext(); const out = phone ? small(ctx, ctx.destination) : ctx.destination; gain = ctx.createGain(); gain.gain.value = 0; gain.connect(out); pipe = exhaust(ctx, gain); source = ctx.createBufferSource(); source.buffer = strokes(ctx); source.loop = true; source.playbackRate.value = IDLE / 30 / FIRE; source.connect(pipe.into); source.start();
      fan = ctx.createOscillator(); fan.type = "triangle"; fan.frequency.value = 200; whir = ctx.createGain(); whir.gain.value = 0; fan.connect(whir).connect(gain); fan.start();
      wind = ctx.createGain(); wind.gain.value = 0; disc = ctx.createBufferSource(); disc.buffer = record(ctx); disc.loop = true; disc.connect(wind).connect(ctx.destination); disc.start(); ctx.onstatechange = settle; }
    if (!document.hidden) ctx!.resume().then(settle, settle); show();
  };
  const hand = (e: Event) => {
    if (button.contains(e.target as Node) || (!ctx && navigator.userActivation?.isActive === false)) return; // the end of a swipe allows no sound yet
    wake(); const old = ctx;
    setTimeout(() => { if (ran && on && !document.hidden && old && ctx === old && old.state !== "running" && e.type !== "touchend" && navigator.userActivation?.hasBeenActive !== false) { old.onstatechange = null; void old.close().catch(() => {}); ctx = undefined; wake(); } }, 600); // some never wake again: start a new one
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
      const want = Math.min(120, Math.abs(speed)); pace += (want - pace) * (1 - Math.exp(-dt / 0.1)); if (pace < 0.15) pace = 0;
      calm = want > 0.6 ? 0 : calm + dt; const mute = skipping && (calm < 0.25 || performance.now() - skipped < 600);
      const turns = revs(pace), high = (turns - IDLE) / (TOP - IDLE), load = Math.min(1, Math.max(0, (want - pace) / 4));
      if (winding) disc.playbackRate.setTargetAtTime(0.7 + Math.min(1, pace / 40) * 1.9, now, 0.1);
      source.playbackRate.setTargetAtTime(turns / 30 / FIRE, now, 0.05); pipe.cover.frequency.setTargetAtTime(OPEN + high * 1500 + load * 700, now, 0.1);
      gain.gain.setTargetAtTime((0.22 + high * 0.07 + load * 0.05) * near * (mute ? 0 : winding ? 0.12 : 1), now, mute ? 0.03 : 0.08); fan.frequency.setTargetAtTime((turns / 60) * 13, now, 0.1); whir.gain.setTargetAtTime(high * 0.022, now, 0.15);
    },
    /** A jump to a section from the menu: the car hurries there without a sound and only idles, until somebody drives on. */
    skip() { skipping = true; calm = 0; skipped = performance.now(); },
    /** The way back to the start sounds like a record wound back by hand: it whirrs faster and faster, then slows down and stops. */
    rewind(yes: boolean) { winding = yes; if (ctx) { wind.gain.setTargetAtTime(yes ? (phone ? 0.128 : 0.34) : 0, ctx.currentTime, yes ? 0.06 : 0.14); if (!yes) disc.playbackRate.setTargetAtTime(0.25, ctx.currentTime, 0.1); } },
    get state() { return { ctx: ctx?.state ?? "none", gain: ctx ? gain.gain.value : 0, turns: ctx ? Math.round(source.playbackRate.value * FIRE * 30) : 0, wind: ctx ? wind.gain.value : 0 }; },
  };
  return me;
}
