import { RING } from '../../data/config';
import type { ArenaDef } from '../../data/arenas';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { ArenaRules } from './ArenaRules';

/** Wrestling ring: nobody leaves it, and whoever is thrown into the ropes comes flying back. */
export class RopesRules implements ArenaRules {
  constructor(readonly def: ArenaDef) {}

  floorAt() { return RING.matY; }

  contain(f: FighterModel, _onFeet: boolean, host: FighterHost) {
    const lim = this.def.inner;
    const thrown = f.state === 'launched' || f.state === 'ko' || f.state === 'hitstun';
    for (const axis of ['x', 'z'] as const) {
      const p = f.pos[axis];
      if (Math.abs(p) <= lim) continue;
      const sign = Math.sign(p);
      const out = f.vel[axis] * sign; // speed going outward
      f.pos[axis] = sign * lim;
      if (thrown && out > 4 && f.ropeCooldown <= 0 && f.pos.y < RING.matY + 1.8) {
        // WWE rope rebound: fly back into the ring
        f.vel[axis] = -f.vel[axis] * 0.85;
        if (f.vel.y < 1.5) f.vel.y = 1.5;
        f.ropeCooldown = 0.35;
        host.emit({ type: 'rope', fighter: f, speed: out });
      } else if (out > 0) {
        f.vel[axis] = 0;
      }
    }
  }
}
