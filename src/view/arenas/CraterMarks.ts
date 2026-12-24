import * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import type { MatchEvent } from '../../model/events';
import { createCrater, disposeCrater } from '../craters';
import { toon } from '../toon';

const MISSILE = 0.55; // a missile's crater, next to an armchair's

/** Damage to the floor, there for the rest of the round. `edge`: nothing is drawn past ±edge. `size`: 1 = as in the ring. */
export class CraterMarks {
  private craters: THREE.Group[] = [];

  constructor(parent: THREE.Object3D, events: EventBus<MatchEvent>, edge: number, size = 1) {
    const smash = (at: THREE.Vector3, size: number) => {
      const crater = createCrater(at, edge, toon);
      crater.scale.set(size, 1, size);
      if (size < 0.5) for (const slab of crater.children.slice(1)) slab.scale.setScalar(size * 1.4); // or they'd stand up like spikes
      this.craters.push(crater);
      parent.add(crater);
    };
    events.on('crater', (e) => smash(e.pos, size));
    events.on('missileHit', (e) => smash(e.pos, size * MISSILE));
  }

  reset() {
    for (const c of this.craters) disposeCrater(c);
    this.craters = [];
  }
}
