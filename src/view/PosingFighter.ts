import type { Look } from '../data/characters';
import { clonePose, drawFighter, lerpPose, POSES, stance } from './rig';
import { bodyContext } from './toon';

const SIZE = 768;   // canvas pixels
const BREATH = 16;  // drawings between breathing in and out
const BLEND = 0.5;  // seconds to move into (or out of) the victory pose

/** A fighter standing in a menu, on a canvas of their own: breathing, or striking the victory pose. Faces right.
 *  Drawing a body takes about 10 ms on a laptop's graphics, so each drawing of the breathing is made once and kept. */
export class PosingFighter {
  readonly canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private clock = 0;
  private pose = clonePose(POSES.idle);
  private who = '';
  private victory = false;
  private blend = 0;
  private kept = new Map<number, HTMLCanvasElement>(); // of `who`, by step of the breath
  private shown: number | null = null;                 // the step on the canvas now

  constructor() {
    this.canvas.className = 'body';
    this.canvas.width = this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext('2d')!;
  }

  update(dt: number, look: Look, victory: boolean) {
    this.clock += dt;
    const who = JSON.stringify(look); // looks are made anew each time, so compare what's in them
    if (who !== this.who) { this.who = who; this.kept.clear(); this.shown = null; }
    if (victory !== this.victory) { this.victory = victory; this.blend = BLEND; }

    const step = victory ? BREATH + 1 : Math.round(((Math.sin(this.clock * 3.2) + 1) / 2) * BREATH);
    const target = victory ? POSES.victory : lerpPose(...stance(look).idle, step / BREATH);
    if (this.blend > 0) { // on the way from one pose to the other: nothing to reuse
      this.blend -= dt;
      this.pose = lerpPose(this.pose, target, 1 - Math.exp(-13 * dt));
      drawFighter(this.ctx, this.pose, look, 1);
      this.shown = null;
      return;
    }
    this.pose = target;
    if (step === this.shown) return;
    this.shown = step;
    const kept = this.kept.get(step) ?? this.keep(step, look);
    this.ctx.clearRect(0, 0, SIZE, SIZE);
    this.ctx.drawImage(kept, 0, 0);
  }

  private keep(step: number, look: Look) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = SIZE;
    drawFighter(bodyContext(cv), this.pose, look, 1);
    this.kept.set(step, cv);
    return cv;
  }
}
