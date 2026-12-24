import { Vector3 } from 'three';
import { RING } from '../../data/config';
import type { ArenaDef } from '../../data/arenas';
import type { FighterHost, FighterModel } from '../FighterModel';

/** What the floor, the edge and whatever stands in an arena do. One class per `edge` in data/arenas.ts. */
export interface ArenaRules {
  readonly def: ArenaDef;
  /** Height of the ground under this spot. */
  floorAt(pos: Vector3): number;
  /** After a fighter moved: keep them where they may be. `onFeet`: they stood on the ground before moving. */
  contain(f: FighterModel, onFeet: boolean, host: FighterHost): void;
  /** Landing here loses the match. */
  isOut(pos: Vector3): boolean;
  /** Is this a spot you can stand on? */
  standable(x: number, z: number): boolean;
  /** Move `pos` to the nearest spot you can stand on, at the height of the ground there. */
  clampInside(pos: Vector3): void;
  /** How far one gets from `from` to `to` before something solid is in the way: 0..1 (1 = all the way). */
  reach(from: Vector3, to: Vector3): number;
  /** Can you walk from one to the other in a straight line? */
  canWalk(from: Vector3, to: Vector3): boolean;
}

/** Puts `out` (flat) `dist` metres from `at`: in direction `dir`, or the nearest one with room for it and no wall in between.
 *  False, and `out` stays as it was, if there's none. */
export function placeBeside(arena: ArenaRules, at: Vector3, dir: Vector3, dist: number, out: Vector3): boolean {
  const straight = Math.atan2(dir.z, dir.x), spot = new Vector3();
  for (const turn of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1]) {
    const a = straight + turn * Math.PI;
    spot.set(at.x + Math.cos(a) * dist, at.y, at.z + Math.sin(a) * dist);
    if (!arena.standable(spot.x, spot.z) || !arena.canWalk(at, spot)) continue;
    out.x = spot.x; out.z = spot.z;
    return true;
  }
  return false;
}

/** A square with nothing in it, centred on (0, 0). */
export abstract class OpenArena implements ArenaRules {
  constructor(readonly def: ArenaDef) {}

  abstract floorAt(pos: Vector3): number;
  abstract contain(f: FighterModel, onFeet: boolean, host: FighterHost): void;

  isOut(_pos: Vector3) { return false; }
  standable(x: number, z: number) { return Math.abs(x) <= this.def.inner && Math.abs(z) <= this.def.inner; }
  clampInside(pos: Vector3) {
    const { inner } = this.def;
    pos.x = Math.min(inner, Math.max(-inner, pos.x));
    pos.z = Math.min(inner, Math.max(-inner, pos.z));
    pos.y = RING.matY;
  }
  reach(_from: Vector3, _to: Vector3) { return 1; }
  canWalk(_from: Vector3, _to: Vector3) { return true; }
}
