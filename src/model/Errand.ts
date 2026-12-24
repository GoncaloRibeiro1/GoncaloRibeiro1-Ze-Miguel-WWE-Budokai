import { RING } from '../data/config';
import type { FloorPlan, FurnitureDef, FurnitureKind } from '../data/floorPlan';
import { solidsOf } from './arenas/solids';
import { Walker } from './Walker';

const SPEED = 2.9;    // m/s
const REACH = 1.05;   // metres from it, to be able to take it

/** Walking through a building to fetch something. */
export class Errand {
  readonly walker: Walker;
  readonly target: FurnitureDef;
  taken = false;
  private readonly far: number; // how far away it was at the start

  constructor(plan: FloorPlan, fetch: FurnitureKind, [x, z]: readonly [number, number]) {
    this.target = plan.furniture.find((f) => f.kind === fetch)!;
    this.walker = new Walker(solidsOf(plan));
    this.walker.put(x, RING.matY, z, x + 1, z);
    this.far = this.distance;
  }

  get distance() { return Math.hypot(this.target.x - this.walker.pos.x, this.target.z - this.walker.pos.z); }
  get inReach() { return !this.taken && this.distance < REACH; }
  /** What the radar picks up: 0 where it started (or further) .. 1 right in front of it. */
  get signal() { return Math.min(1, Math.max(0, 1 - (this.distance - REACH) / (this.far - REACH))); }

  step(dt: number, x: number, z: number, take: boolean) {
    if (take && this.inReach) {
      this.taken = true;
      this.walker.dir.set(this.target.x - this.walker.pos.x, 0, this.target.z - this.walker.pos.z).normalize();
    }
    this.walker.step(dt, this.taken ? 0 : x, this.taken ? 0 : z, SPEED);
  }
}
