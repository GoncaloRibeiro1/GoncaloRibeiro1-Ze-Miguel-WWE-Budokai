import * as THREE from 'three';
import type { Walker } from '../model/Walker';

const DIST = 3.3, HEIGHT = 2.05, LOOK = 1.05, AHEAD = 0.9;
const TURN = 1.9; // how fast it swings round behind whoever it follows

/** Behind someone's back, turning with them. The walls in the way fade out, so it can go anywhere. */
export class FollowCamera {
  readonly cam: THREE.PerspectiveCamera;
  /** What "up" and "right" on the stick mean. */
  readonly fwd = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  private yaw: number;
  private at = new THREE.Vector3();
  private near = 0; // 0..1: closer, for the moment something is found

  constructor(aspect: number, private walker: Walker) {
    this.cam = new THREE.PerspectiveCamera(46, aspect, 0.05, 100);
    this.yaw = Math.atan2(walker.dir.z, walker.dir.x);
    this.at.copy(walker.pos);
    this.update(0, false);
  }

  update(dt: number, close: boolean) {
    const { pos, dir, speed } = this.walker;
    this.near += ((close ? 1 : 0) - this.near) * (1 - Math.exp(-5 * dt));
    if (speed > 0.4 && !close) {
      const want = Math.atan2(dir.z, dir.x) - this.yaw, diff = Math.atan2(Math.sin(want), Math.cos(want));
      // coming towards the camera: it stays, or it would turn round and round
      const k = Math.abs(diff) > 2.4 ? 0 : 1;
      this.yaw += diff * k * (1 - Math.exp(-TURN * dt));
    }
    this.at.lerp(pos, 1 - Math.exp(-12 * dt));
    this.fwd.set(Math.cos(this.yaw), 0, Math.sin(this.yaw));
    this.right.set(-this.fwd.z, 0, this.fwd.x);
    this.cam.position.copy(this.at).addScaledVector(this.fwd, -DIST + this.near * 0.7);
    this.cam.position.y += HEIGHT - this.near * 0.7;
    this.cam.lookAt(this.at.x + this.fwd.x * AHEAD, this.at.y + LOOK + this.near * 0.15, this.at.z + this.fwd.z * AHEAD);
  }
}
