import * as THREE from 'three';
import type { FighterModel } from './FighterModel';

/** A ki blast in flight. Slight homing towards the target, like Budokai. */
export class KiBlastModel {
  vel = new THREE.Vector3();
  life = 2.2;
  dead = false;
  /** How big it is drawn; 1 = as fired. Grows in a blast clash. */
  size = 1;

  constructor(readonly owner: FighterModel, public pos: THREE.Vector3, dir: THREE.Vector3, speed: number) {
    this.vel.copy(dir).multiplyScalar(speed);
  }

  update(dt: number, target: THREE.Vector3) {
    // gentle homing
    const want = target.clone().sub(this.pos).normalize().multiplyScalar(this.vel.length());
    this.vel.lerp(want, 1 - Math.exp(-2.2 * dt));
    this.pos.addScaledVector(this.vel, dt);
    this.life -= dt;
  }
}
