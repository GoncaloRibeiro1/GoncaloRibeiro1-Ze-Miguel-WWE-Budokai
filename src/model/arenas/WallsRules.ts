import type { Vector3 } from 'three';
import { RING } from '../../data/config';
import type { ArenaDef } from '../../data/arenas';
import { groundAt, within, type FloorPlan } from '../../data/floorPlan';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { ArenaRules } from './ArenaRules';
import { solidsOf, wayOut, type Solid } from './solids';

const BODY = 0.3;        // half a body's width
const HEAD = 1.8;        // a body's height, for the ceiling
const SHOULDERS = 0.26; // …a little less for a straight walk: brushing past a corner is fine
const ROOM = 0.45;       // free space round a spot you're put on
const ONTO = 0.35;       // this close to the top of something, you land on it instead of bumping into it
const STEP = 0.4;        // on foot, a drop up to this is walked down, not fallen
const THROWN_AT = 4;     // m/s into a wall that count as being thrown at it
const BOUNCE = 0.35;     // …and what is left of that speed on the way back
const SEARCH = 8;        // metres: how far it looks for a free spot

/**
 * Inside a building (data/floorPlan.ts): walls and furniture stop fighters, blasts and beams. You can jump onto
 * anything low enough, and walk up and down steps. Nobody can be thrown out.
 */
export class WallsRules implements ArenaRules {
  private readonly plan: FloorPlan;
  private readonly solids: Solid[];

  constructor(readonly def: ArenaDef) {
    if (!def.plan) throw new Error(`Arena "${def.id}" has walls but no plan`);
    this.plan = def.plan;
    this.solids = solidsOf(def.plan);
  }

  floorAt(pos: Vector3) {
    let y = RING.matY + (groundAt(this.plan, pos.x, pos.z) ?? 0);
    for (const s of this.solids) if (s.top > y && pos.y >= s.top - ONTO && within(s, pos.x, pos.z)) y = s.top;
    return y;
  }

  isOut() { return false; }

  contain(f: FighterModel, onFeet: boolean, host: FighterHost) {
    const { pos, vel } = f;
    for (let pass = 0; pass < 3; pass++) { // a corner needs more than one
      let clear = true;
      for (const s of this.solids) if (pos.y < s.top - ONTO && this.pushOut(f, s, host)) clear = false;
      if (clear) break;
    }
    const cap = this.ceilingAt(pos.x, pos.z) - HEAD;
    if (pos.y > cap) { pos.y = cap; if (vel.y > 0) vel.y = 0; }
    if (onFeet && vel.y <= 0) { // down a step
      const floor = this.floorAt(pos);
      if (pos.y > floor && pos.y - floor <= STEP) pos.y = floor;
    }
  }

  /** Out of a solid they overlap, the shortest way. */
  private pushOut(f: FighterModel, s: Solid, host: FighterHost): boolean {
    const { pos, vel } = f;
    const out = wayOut(s, pos.x, pos.z, BODY);
    if (!out) return false;
    const { nx, nz, by } = out;
    pos.x += nx * by; pos.z += nz * by;
    const into = -(vel.x * nx + vel.z * nz);
    if (into <= 0) return true;
    const thrown = (f.state === 'launched' || f.state === 'ko') && into > THROWN_AT;
    const back = into * (thrown ? 1 + BOUNCE : 1);
    vel.x += nx * back; vel.z += nz * back;
    if (thrown) host.emit({ type: 'wall', fighter: f, speed: into });
    return true;
  }

  private ceilingAt(x: number, z: number) {
    const c = this.plan.ceilings.find((r) => within(r, x, z));
    return RING.matY + (c ? c.y0 + ((c.y1 - c.y0) * (x - c.x0)) / (c.x1 - c.x0) : 3.5);
  }

  standable(x: number, z: number) { return this.free(x, z, BODY); }

  /** Room for a body of this half-width, feet on the floor. */
  private free(x: number, z: number, body: number) {
    if (groundAt(this.plan, x, z) === null) return false;
    return !this.solids.some((s) => Math.hypot(x - Math.min(s.x1, Math.max(s.x0, x)), z - Math.min(s.z1, Math.max(s.z0, z))) < body - 1e-6);
  }

  canWalk(from: Vector3, to: Vector3) {
    const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.12);
    for (let i = 0; i <= n; i++) if (!this.free(from.x + ((to.x - from.x) * i) / (n || 1), from.z + ((to.z - from.z) * i) / (n || 1), SHOULDERS)) return false;
    return true;
  }

  clampInside(pos: Vector3) {
    const { x, z } = pos;
    search: for (let r = 0; r <= SEARCH; r += 0.15) {
      const turns = r === 0 ? 1 : 24;
      for (let i = 0; i < turns; i++) {
        const a = (i / turns) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (!this.free(px, pz, ROOM)) continue;
        pos.x = px; pos.z = pz;
        break search;
      }
    }
    pos.y = RING.matY + (groundAt(this.plan, pos.x, pos.z) ?? 0);
  }

  reach(from: Vector3, to: Vector3) {
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    let best = 1;
    for (const s of this.solids) {
      let enter = 0, leave = best;
      for (const [o, v, lo, hi] of [[from.x, d.x, s.x0, s.x1], [from.z, d.z, s.z0, s.z1], [from.y, d.y, -Infinity, s.top]]) {
        if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) leave = -1; continue; }
        const a = (lo - o) / v, b = (hi - o) / v;
        enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b));
      }
      if (enter <= leave) best = Math.min(best, enter);
    }
    return best;
  }
}
