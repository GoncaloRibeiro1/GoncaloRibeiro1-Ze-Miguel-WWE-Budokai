import type { Look } from '../data/characters';
import { clonePose, drawFighter, lerpPose, POSES, stance } from './rig';

const SIZE = 768; // canvas pixels

/** A fighter standing in a menu, on a canvas of their own: breathing, or striking the victory pose. Faces right. */
export class PosingFighter {
  readonly canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private clock = 0;
  private pose = clonePose(POSES.idle);

  constructor() {
    this.canvas.className = 'body';
    this.canvas.width = this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext('2d')!;
  }

  update(dt: number, look: Look, victory: boolean) {
    this.clock += dt;
    const idle = lerpPose(...stance(look).idle, (Math.sin(this.clock * 3.2) + 1) / 2);
    this.pose = lerpPose(this.pose, victory ? POSES.victory : idle, 1 - Math.exp(-13 * dt));
    drawFighter(this.ctx, this.pose, look, 1);
  }
}
