import type { Vector3 } from 'three';
import type { ArenaDef } from '../../data/arenas';
import type { FighterHost, FighterModel } from '../FighterModel';

/** What the floor and the edge of an arena do. One class per `edge` in data/arenas.ts. */
export interface ArenaRules {
  readonly def: ArenaDef;
  /** Height of the ground under this spot. */
  floorAt(pos: Vector3): number;
  /** After a fighter moved: keep them where they may be. `onFeet`: they stood on the ground before moving. */
  contain(f: FighterModel, onFeet: boolean, host: FighterHost): void;
}

/** Is this a spot you can stand on? */
export const standable = (def: ArenaDef, x: number, z: number) => Math.abs(x) <= def.inner && Math.abs(z) <= def.inner;

/** Move `pos` (flat) to the nearest spot you can stand on. */
export function clampInside(def: ArenaDef, pos: Vector3) {
  pos.x = Math.min(def.inner, Math.max(-def.inner, pos.x));
  pos.z = Math.min(def.inner, Math.max(-def.inner, pos.z));
}
