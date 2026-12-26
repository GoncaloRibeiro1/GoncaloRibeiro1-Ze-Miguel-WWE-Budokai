import { RING } from '../data/config';
import { groundAt, type FloorPlan, type FurnitureDef, type FurnitureKind } from '../data/floorPlan';
import { footprint, solidsOf } from './arenas/solids';
import { Walker } from './Walker';

const SPEED = 2.9;    // m/s
const REACH = 1.05;   // metres from it, to be able to take it…
const REACH_OVER = 1.35; // …or to put something on it: chairs are in the way

interface ErrandDef {
  start: readonly [number, number];
  facing?: readonly [number, number];
  fetch: FurnitureKind;
  spot?: readonly [number, number];
  deliver?: { to: FurnitureKind };
}

/** Walking through a building to fetch something, and maybe to take it somewhere else. */
export class Errand {
  readonly walker: Walker;
  /** It's in their hands. */
  taken = false;
  /** …and where it had to go: nothing left to do. */
  done = false;
  private readonly source: { x: number; z: number };
  private readonly destination?: FurnitureDef;
  private far: number; // how far away the target was at the start

  constructor(private readonly plan: FloorPlan, { start: [x, z], facing = [1, 0], fetch, spot, deliver }: ErrandDef) {
    const find = (kind: FurnitureKind) => plan.furniture.find((f) => f.kind === kind)!;
    this.source = spot ? { x: spot[0], z: spot[1] } : find(fetch);
    this.destination = deliver && find(deliver.to);
    this.walker = new Walker(solidsOf(plan));
    this.walker.put(x, this.floor(x, z), z, x + facing[0], z + facing[1]);
    this.far = this.distance;
  }

  /** What they're after now. */
  get target(): { x: number; z: number } { return this.taken && this.destination ? this.destination : this.source; }

  /** To the middle of what is fetched, but only to the edge of where it goes: a table is big. */
  get distance() {
    const { x, z } = this.walker.pos, { target } = this;
    if (target !== this.destination) return Math.hypot(target.x - x, target.z - z);
    const r = footprint(this.destination);
    return Math.hypot(x - Math.min(r.x1, Math.max(r.x0, x)), z - Math.min(r.z1, Math.max(r.z0, z)));
  }

  get inReach() { return !this.done && this.distance < this.reach; }
  private get reach() { return this.taken ? REACH_OVER : REACH; }
  /** What the radar picks up: 0 where it started (or further) .. 1 right in front of it. */
  get signal() { return Math.min(1, Math.max(0, 1 - (this.distance - this.reach) / (this.far - this.reach))); }

  /** `act`: take it, or put it down. */
  step(dt: number, x: number, z: number, act: boolean) {
    const { walker, target } = this;
    if (act && this.inReach) {
      walker.dir.set(target.x - walker.pos.x, 0, target.z - walker.pos.z).normalize();
      if (!this.taken && this.destination) { this.taken = true; this.far = this.distance; } else this.taken = this.done = true;
      x = z = 0;
    }
    walker.step(dt, this.done ? 0 : x, this.done ? 0 : z, SPEED);
    walker.pos.y = this.floor(walker.pos.x, walker.pos.z);
  }

  private floor(x: number, z: number) { return RING.matY + (groundAt(this.plan, x, z) ?? 0); }
}
