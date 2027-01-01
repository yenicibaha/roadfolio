import type { WebGLRenderer } from "three";

/** Full sharpness while the picture rests, a little less on the move, and less again on devices that cannot keep up. */
export function createPace(renderer: WebGLRenderer, apply: () => void) {
  const ratio = { fly: Math.min(devicePixelRatio, 1.5), rest: Math.min(devicePixelRatio, 3) };
  let mode: keyof typeof ratio = "fly", sum = 0, count = 0, skip = 20, calm = 0;
  const set = () => { if (renderer.getPixelRatio() === ratio[mode]) return; renderer.setPixelRatio(ratio[mode]); apply(); };
  renderer.setPixelRatio(ratio.fly);
  return {
    /** Call before drawing, with the time since the last screen refresh in ms and whether the camera stands still. */
    tick(ms: number, resting: boolean) {
      calm = resting ? calm + 1 : 0; const next = calm > 6 ? "rest" : "fly";
      if (next !== mode) { mode = next; sum = count = 0; skip = 8; set(); }
      if (skip > 0) { skip--; return; }
      if (ms > 250) return; // tab was away
      sum += ms;
      if (++count < 30 && !(count >= 8 && sum / count > 30)) return;
      const mean = sum / count, least = mode === "rest" ? 1 : 0.6; sum = count = 0;
      if (mean > 21 && ratio[mode] > least) { ratio[mode] = Math.max(least, ratio[mode] * (mean > 32 ? 0.65 : 0.8)); set(); skip = 6; }
    },
    get ratio() { return renderer.getPixelRatio(); },
  };
}
