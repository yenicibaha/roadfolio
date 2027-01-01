/** Keeps the drive smooth: less sharp at once when pictures come late, carefully back up when there is room again. */
export function createPace(least: number, start: number, most: number, apply: () => void) {
  let ratio = Math.min(start, most), top = most, sum = 0, count = 0, good = 0, skip = 10;
  const to = (r: number) => { ratio = r; sum = count = good = 0; skip = 6; apply(); };
  return {
    /** With the time since the last picture in ms, while the car moves. */
    tick(ms: number) {
      if (ms > 250 || ms <= 0) return; if (skip > 0) { skip--; return; } // the tab was away
      sum += ms; if (++count < 24 && !(count >= 6 && sum / count > 30)) return; const mean = sum / count; sum = count = 0;
      if (mean > 19.5 && ratio > least) { top = Math.max(least, ratio * 0.95); to(Math.max(least, ratio * (mean > 28 ? 0.72 : 0.86))); }
      else if (mean < 17.6 && ratio < top - 0.01 && ++good > 6) to(Math.min(top, ratio * 1.12));
    },
    /** A first guess from how long one picture took, so that the first scroll is smooth already. */
    guess(ms: number) { if (ms > 9 && ratio > least) to(Math.max(least, ratio * Math.sqrt(9 / ms))); },
    get ratio() { return ratio; },
  };
}
