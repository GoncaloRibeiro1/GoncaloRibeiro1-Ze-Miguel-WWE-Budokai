import { Vector3 } from 'three';
import type { Rect } from '../data/floorPlan';
import { wayOut } from './arenas/solids';

const BODY = 0.3;   // half a body's width
const ACCEL = 12;   // how fast it reaches the speed asked for (exponential rate)
const TURN = 14;    // …and the direction

/** Someone who only walks (no fighting): the story's errands and Futebol de Cave. */
export class Walker {
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  /** Flat unit vector: where they look. */
  readonly dir = new Vector3(0, 0, 1);

  constructor(private solids: readonly Rect[]) {}

  put(x: number, y: number, z: number, lookX: number, lookZ: number) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0);
    this.dir.set(lookX - x, 0, lookZ - z).normalize();
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }

  /** `x`, `z`: where to, -1..1 in the world. */
  step(dt: number, x: number, z: number, speed: number) {
    const k = 1 - Math.exp(-ACCEL * dt), len = Math.hypot(x, z);
    this.vel.x += (x * speed - this.vel.x) * k;
    this.vel.z += (z * speed - this.vel.z) * k;
    if (len > 0.15) {
      const now = Math.atan2(this.dir.z, this.dir.x), want = Math.atan2(z, x), turn = Math.atan2(Math.sin(want - now), Math.cos(want - now));
      const a = now + turn * (1 - Math.exp(-TURN * dt));
      this.dir.set(Math.cos(a), 0, Math.sin(a));
    }
    this.pos.addScaledVector(this.vel, dt);
    this.contain();
  }

  /** Carried along at this speed, whatever they want (sliding, falling). */
  glide(dt: number, vx: number, vz: number) {
    this.vel.set(vx, 0, vz);
    this.pos.addScaledVector(this.vel, dt);
    this.contain();
  }

  /** Out of whatever is in the way; sliding along it is fine. */
  contain() {
    for (let pass = 0; pass < 3; pass++) { // a corner needs more than one
      let clear = true;
      for (const s of this.solids) {
        const out = wayOut(s, this.pos.x, this.pos.z, BODY);
        if (!out) continue;
        clear = false;
        this.pos.x += out.nx * out.by; this.pos.z += out.nz * out.by;
        const into = Math.min(0, this.vel.x * out.nx + this.vel.z * out.nz);
        this.vel.x -= out.nx * into; this.vel.z -= out.nz * into;
      }
      if (clear) return;
    }
  }
}
