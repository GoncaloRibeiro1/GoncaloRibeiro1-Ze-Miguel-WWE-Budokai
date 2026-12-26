// ============================================================
//  Keeps the game smooth on slow computers: when frames take too
//  long for a while, the 3D picture is drawn with fewer pixels.
//  (The HUD and menus are HTML and stay sharp.) If that doesn't help,
//  pixels weren't the problem (e.g. Chrome holds every page at 30 fps
//  to save battery): back to full resolution for good. Otherwise it
//  only goes down, so the picture doesn't flicker between sizes;
//  reloading the page starts again.
// ============================================================

const SCALES = [1, 0.8, 0.65];
const SLOW = 1 / 50;  // seconds per frame
const HELPED = 0.9;   // frames must get at least this much shorter for it to be worth it
const WINDOW = 90;    // frames looked at each time; the median, so one hitch (loading an arena) doesn't count

export class AdaptiveResolution {
  private level = 0;
  private times: number[] = [];
  private before = 0; // how long frames took at full resolution
  private done = false;
  private apply: (scale: number) => void;

  constructor(apply: (scale: number) => void) { this.apply = apply; }

  /** Once per frame, with its real duration. */
  frame(dt: number) {
    if (this.done) return;
    this.times.push(dt);
    if (this.times.length < WINDOW) return;
    const median = this.times.sort((a, b) => a - b)[WINDOW >> 1];
    this.times = [];
    if (median <= SLOW) return;
    if (this.level === 0) this.before = median;
    if (this.level < SCALES.length - 1) { this.apply(SCALES[++this.level]); return; }
    this.done = true; // nothing smaller to try
    if (median > this.before * HELPED) this.apply(SCALES[0]);
  }
}
