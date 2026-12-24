import { Vector3 } from 'three';
import type { ArenaRules } from '../model/arenas/ArenaRules';

const CELL = 0.25;  // metres
const AHEAD = 24;   // cells of the way looked at, to cut its corners

/** Finds the way through doors and round furniture, on a grid of where a body fits (arenas with a floor plan). */
export class Navigator {
  private readonly x0: number;
  private readonly z0: number;
  private readonly nx: number;
  private readonly nz: number;
  private readonly open: boolean[];
  private steps: Int32Array; // from each cell to `goal`, -1 = no way
  private goal = -1;

  constructor(private arena: ArenaRules) {
    const floors = arena.def.plan!.floors;
    this.x0 = Math.min(...floors.map((f) => f.x0)); this.z0 = Math.min(...floors.map((f) => f.z0));
    this.nx = Math.ceil((Math.max(...floors.map((f) => f.x1)) - this.x0) / CELL) + 1;
    this.nz = Math.ceil((Math.max(...floors.map((f) => f.z1)) - this.z0) / CELL) + 1;
    this.open = Array.from({ length: this.nx * this.nz }, (_, i) => { const c = this.centre(i); return arena.standable(c.x, c.z); });
    this.steps = new Int32Array(this.open.length).fill(-1);
  }

  /** Flat direction to walk in to get from `from` to `to`, or null when that's as near as one can walk. */
  towards(from: Vector3, to: Vector3): Vector3 | null {
    const goal = this.nearest(to);
    let at = this.nearest(from);
    if (goal < 0 || at < 0) return null;
    if (goal !== this.goal) this.flood(goal);
    if (this.steps[at] < 0) return null;

    let best = this.centre(at);
    for (let i = 0; i < AHEAD && this.steps[at] > 0; i++) {
      at = this.neighbours(at).find((n) => this.steps[n] === this.steps[at] - 1)!;
      const c = this.centre(at);
      if (this.arena.canWalk(from, c)) best = c;
    }
    const dir = best.sub(from).setY(0);
    return dir.length() < 0.15 ? null : dir.normalize();
  }

  private centre(i: number) { return new Vector3(this.x0 + (i % this.nx) * CELL, 0, this.z0 + Math.floor(i / this.nx) * CELL); }

  private neighbours(i: number) {
    const x = i % this.nx, out: number[] = [];
    if (x > 0) out.push(i - 1);
    if (x < this.nx - 1) out.push(i + 1);
    if (i >= this.nx) out.push(i - this.nx);
    if (i < this.nx * (this.nz - 1)) out.push(i + this.nx);
    return out;
  }

  /** The nearest cell a body fits in, -1 if there's none around. */
  private nearest(pos: Vector3) {
    const cx = Math.round((pos.x - this.x0) / CELL), cz = Math.round((pos.z - this.z0) / CELL);
    let best = -1, bestD = Infinity;
    for (let z = Math.max(0, cz - 6); z <= Math.min(this.nz - 1, cz + 6); z++) for (let x = Math.max(0, cx - 6); x <= Math.min(this.nx - 1, cx + 6); x++) {
      const i = z * this.nx + x;
      if (!this.open[i]) continue;
      const d = Math.hypot(this.x0 + x * CELL - pos.x, this.z0 + z * CELL - pos.z);
      if (d < bestD) { best = i; bestD = d; }
    }
    return best;
  }

  private flood(goal: number) {
    this.goal = goal;
    this.steps.fill(-1);
    this.steps[goal] = 0;
    const queue = [goal];
    for (let q = 0; q < queue.length; q++) for (const n of this.neighbours(queue[q])) {
      if (!this.open[n] || this.steps[n] >= 0) continue;
      this.steps[n] = this.steps[queue[q]] + 1;
      queue.push(n);
    }
  }
}
