export const STEP = 1 / 60;

/** Turns frames of any length into simulation steps of the same length. */
export class FixedStep {
  private acc = 0;
  /** `step(first)`: buttons pressed this frame only count on the first one. Returns how many ran (0 = keep the presses for the next frame). */
  run(dt: number, step: (first: boolean) => void): number {
    let n = 0;
    for (this.acc += dt; this.acc >= STEP - 1e-9; this.acc -= STEP) step(n++ === 0);
    return n;
  }
}
