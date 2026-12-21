// ============================================================
//  The browser frame loop: requestAnimationFrame + real dt.
//  dt is capped so a background tab or a hitch doesn't make the
//  game jump. Fixed-step simulation lives in the scenes that need
//  it (FightScene), since it depends on their hit-stop/slow-mo.
// ============================================================

const MAX_DT = 0.05;

export class GameLoop {
  private last = performance.now();

  constructor(private tick: (dt: number) => void) {}

  start() { requestAnimationFrame(this.frame); }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const dt = Math.min(MAX_DT, (now - this.last) / 1000);
    this.last = now;
    this.tick(dt);
  };
}
