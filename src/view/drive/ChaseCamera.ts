import * as THREE from 'three';
import { RING } from '../../data/config';
import { CAR, CHASE, DRIFT } from '../../data/drive';
import type { Drive } from '../../model/drive/Drive';

const ROOM = 0.6; // it stays this far from the edge of the street, or it would go into the houses

/** Behind the car and above it. At the school it goes round to the other side of the street, to show the gate. */
export class ChaseCamera {
  readonly cam: THREE.PerspectiveCamera;
  private yaw: number;
  private shake = 0;
  private side = 0; // 0 = behind the car, 1 = the last picture, at the school
  private clock = 0;

  constructor(aspect: number, private drive: Drive) {
    this.cam = new THREE.PerspectiveCamera(CHASE.fov, aspect, 0.2, 1000);
    this.yaw = drive.car.heading;
    this.update(0);
  }

  bump(k: number) { this.shake = Math.max(this.shake, k); }

  update(dt: number) {
    const { car, arrived, town, arrivedFor } = this.drive, { pos } = car, fast = Math.max(0, car.speed) / CAR.maxSpeed;
    this.clock += dt;
    const to = car.heading + car.slip * DRIFT.look * car.drift - this.yaw; // drifting, it shows the car from the side
    this.yaw += Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-CHASE.turn * dt));
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (arrived) this.side += (Math.min(1, arrivedFor / 0.8) - this.side) * (1 - Math.exp(-2.2 * dt));

    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), ground = (x: number, z: number) => RING.matY + town.relief.at(x, z), y = pos.y;
    const eye = new THREE.Vector3(pos.x - c * CHASE.back, y + CHASE.height, pos.z - s * CHASE.back), look = new THREE.Vector3(pos.x + c * CHASE.ahead, ground(pos.x + c * CHASE.ahead, pos.z + s * CHASE.ahead) + CHASE.look, pos.z + s * CHASE.ahead);
    if (this.side > 0) {
      const { dx, dz } = town.way.at(town.finish), k = this.side;
      eye.lerp(new THREE.Vector3(pos.x + dz * 4.8 - dx * 6, y + 3.2, pos.z - dx * 4.8 - dz * 6), k);
      look.lerp(new THREE.Vector3(pos.x - dz * 8 + dx * 3.4, y + 2.3, pos.z + dx * 8 + dz * 3.4), k);
    }
    if (!town.inGarden(eye.x, eye.z) && !town.inGarden(pos.x, pos.z)) {
      const { left, nx, nz } = town.room(eye.x, eye.z);
      // coming out of the gate it is still over the garden wall: it slides into the street little by little
      if (left < ROOM) { const k = Math.min(ROOM - left, Math.max(0, Math.hypot(pos.x, pos.z) - 16)); eye.x += nx * k; eye.z += nz * k; }
    }
    eye.y += (ground(eye.x, eye.z) - y) * 0.6; // on a slope it follows the ground under it, but not all the way
    const j = this.shake ** 2 * 0.28 + (car.offRoad && Math.abs(car.speed) > 2 ? 0.02 : 0);
    eye.x += Math.sin(this.clock * 61) * j; eye.y += Math.sin(this.clock * 73) * j;
    this.cam.position.copy(eye);
    this.cam.lookAt(look);
    this.cam.fov = CHASE.fov + (CHASE.fovFast - CHASE.fov) * fast * (1 - this.side);
    this.cam.updateProjectionMatrix();
  }
}
