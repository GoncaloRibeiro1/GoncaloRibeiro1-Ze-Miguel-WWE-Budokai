import type * as THREE from 'three';
import type { FieldDef } from '../data/specials';
import type { ArenaDef } from '../data/arenas';
import type { FighterModel } from './FighterModel';

/** In metres: it depends on the size of the arena. */
export const fieldRadius = (def: FieldDef, arena: ArenaDef) => def.reach * arena.half;

/**
 * The middle of the ring on fire: whoever stands in it gets hurt, its owner too, at any height.
 * It outlives the special that lit it, so it belongs to the Match (like a ki blast). Centred on the ring.
 */
export class KiFieldModel {
  /** Seconds since it appeared. */
  t = 0;
  dead = false;
  private wait = [0, 0]; // per fighter: until it can hurt them again

  readonly radius: number;

  constructor(readonly owner: FighterModel, readonly def: FieldDef) { this.radius = fieldRadius(def, owner.arena.def); }

  /** Lit: before this it only shows where it will be. */
  get burning() { return !this.dead && this.t >= this.def.warnTime; }

  covers(pos: THREE.Vector3) { return Math.hypot(pos.x, pos.z) < this.radius; }

  /** One simulation step. Being inside hurts at once, then again every `tickEvery`. */
  update(dt: number, fighters: FighterModel[]) {
    const { warnTime, burnTime, tickEvery, damage } = this.def;
    const wasBurning = this.burning;
    this.t += dt;
    if (this.t >= warnTime + burnTime) { this.dead = true; return 'out'; }
    if (this.burning) for (const f of fighters) {
      this.wait[f.index] -= dt;
      if (this.wait[f.index] > 1e-6 || !this.covers(f.pos) || f.invulnerable) continue;
      this.wait[f.index] = Math.max(this.wait[f.index], -dt) + tickEvery; // keeps the rhythm exact
      f.burn(damage * tickEvery);
      if (f.hp <= 0) break; // never both at once
    }
    return this.burning && !wasBurning ? 'lit' : null;
  }
}
