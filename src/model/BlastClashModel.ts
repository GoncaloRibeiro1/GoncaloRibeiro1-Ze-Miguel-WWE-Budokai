import * as THREE from 'three';
import { BLAST_CLASH } from '../data/config';
import type { ButtonRace } from './ButtonRace';
import type { FighterModel } from './FighterModel';
import type { KiBlastModel } from './KiBlastModel';

/**
 * Two ki blasts met. The fight stands still (see Match.step) while they push against each other,
 * and a ButtonRace decides: the winner's blast grows and flies at the loser, who can't avoid it.
 * A draw: the blasts just burst.
 */
export class BlastClashModel {
  /** `blasts`: P1's and P2's. */
  constructor(readonly blasts: readonly [KiBlastModel, KiBlastModel], readonly race: ButtonRace) {
    const [a, b] = blasts;
    // side by side on the line between the fighters, each on its owner's side
    const mid = a.pos.clone().lerp(b.pos, 0.5);
    const axis = new THREE.Vector3().subVectors(b.owner.pos, a.owner.pos);
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    axis.normalize().multiplyScalar(BLAST_CLASH.gap / 2);
    a.pos.copy(mid).sub(axis); b.pos.copy(mid).add(axis);
    a.size = b.size = BLAST_CLASH.pushSize;
  }

  get winner(): FighterModel | null { return this.race.winner === null ? null : this.blasts[this.race.winner].owner; }
}
