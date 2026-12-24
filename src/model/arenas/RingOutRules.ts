import type { Vector3 } from 'three';
import { RING } from '../../data/config';
import type { ArenaDef } from '../../data/arenas';
import type { FighterModel, State } from '../FighterModel';
import type { ArenaRules } from './ArenaRules';

const LEDGE = 0.3; // fallen less than this below the top: you still make it back onto the platform
const BODY = 0.3;  // how far from the platform's side a falling body stays

/** On your feet, these can carry you over the edge; anything else stops there. */
const CAN_LEAVE = new Set<State>(['idle', 'walk', 'dash', 'launched', 'ko']);

/**
 * Tournament platform with grass around it, at height 0. Touching the grass loses the match (FighterModel.land).
 * You go over the edge by walking, dashing or jumping off, or when a hit throws you. A flyer can still come back.
 * Small hits, guarding and everything else done standing still never push you off.
 */
export class RingOutRules implements ArenaRules {
  constructor(readonly def: ArenaDef) {}

  private above(pos: Vector3) { return Math.abs(pos.x) <= this.def.half && Math.abs(pos.z) <= this.def.half; }

  floorAt(pos: Vector3) { return this.above(pos) && pos.y > RING.matY - LEDGE ? RING.matY : 0; }

  contain(f: FighterModel, onFeet: boolean) {
    const { half, flyOut } = this.def;
    const fallen = f.pos.y <= RING.matY - LEDGE;
    if (fallen && this.above(f.pos)) {
      // beside the platform: its wall is solid
      const axis = Math.abs(f.pos.x) > Math.abs(f.pos.z) ? 'x' : 'z', sign = Math.sign(f.pos[axis]) || 1;
      f.pos[axis] = sign * (half + BODY);
      if (f.vel[axis] * sign < 0) f.vel[axis] = 0;
    }
    const lim = onFeet && !fallen && !CAN_LEAVE.has(f.state) ? half : half + flyOut;
    for (const axis of ['x', 'z'] as const) {
      const sign = Math.sign(f.pos[axis]);
      if (Math.abs(f.pos[axis]) <= lim) continue;
      f.pos[axis] = sign * lim;
      if (f.vel[axis] * sign > 0) f.vel[axis] = 0;
    }
  }
}
