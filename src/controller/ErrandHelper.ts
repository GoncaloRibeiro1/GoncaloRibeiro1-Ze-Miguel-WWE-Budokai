import { Vector3 } from 'three';
import type { FloorPlan } from '../data/floorPlan';
import type { HelperDef } from '../data/story';
import type { TableItem } from '../data/storySets';
import type { ArenaRules } from '../model/arenas/ArenaRules';
import { solidsOf } from '../model/arenas/solids';
import { Walker } from '../model/Walker';
import { Navigator } from './Navigator';

const SPEED = 1.9;  // m/s: slower than the player
const BUSY = 0.7;   // seconds to pick something up or put it down
const THERE = 0.3;  // metres: near enough

/** One of the others in an errand: goes back and forth carrying things, on their own. */
export class ErrandHelper {
  readonly walker: Walker;
  carrying: TableItem | null = null;
  private trip = 0;
  private busy = 0;
  private nav: Navigator;
  private goal = new Vector3();

  /** `onPut`: they have just put it on the table. */
  constructor(readonly def: HelperDef, arena: ArenaRules, plan: FloorPlan, private onPut: (item: TableItem) => void) {
    const [x, z] = def.start;
    this.nav = new Navigator(arena);
    this.walker = new Walker(solidsOf(plan));
    this.walker.put(x, 0, z, ...def.trips[0].from);
    this.walker.pos.y = arena.floorAt(this.walker.pos);
  }

  step(dt: number) {
    const { walker, def } = this, job = def.trips[this.trip];
    const [x, z] = !job ? def.rest : this.carrying ? job.to : job.from;
    this.goal.set(x, 0, z);
    let way: Vector3 | null = null;
    if ((this.busy -= dt) <= 0) {
      way = Math.hypot(x - walker.pos.x, z - walker.pos.z) < THERE ? null : this.nav.towards(walker.pos, this.goal);
      if (!way && job) {
        this.busy = BUSY;
        if (this.carrying) { this.onPut(this.carrying); this.carrying = null; this.trip++; } else this.carrying = job.item;
      }
    }
    walker.step(dt, way?.x ?? 0, way?.z ?? 0, SPEED);
  }
}
