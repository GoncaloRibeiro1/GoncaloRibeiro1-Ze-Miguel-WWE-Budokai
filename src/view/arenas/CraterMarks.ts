import * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import type { MatchEvent } from '../../model/events';
import { createCrater, disposeCrater } from '../craters';
import { toon } from '../toon';

/** Damage to the floor, there for the rest of the round. `edge`: nothing is drawn past ±edge. `size`: 1 = as in the ring. */
export class CraterMarks {
  private craters: THREE.Group[] = [];

  constructor(parent: THREE.Object3D, events: EventBus<MatchEvent>, edge: number, size = 1) {
    events.on('crater', (e) => {
      const crater = createCrater(e.pos, edge, toon);
      crater.scale.set(size, 1, size);
      this.craters.push(crater);
      parent.add(crater);
    });
  }

  reset() {
    for (const c of this.craters) disposeCrater(c);
    this.craters = [];
  }
}
