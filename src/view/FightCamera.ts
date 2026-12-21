import * as THREE from 'three';
import { CAMERA, RING } from '../data/config';

// ============================================================
//  Budokai-style camera.
//  The key trick: the camera always sits PERPENDICULAR to the
//  line between the two fighters, at their midpoint. So:
//   - fighters are always seen side-on (2D characters look right)
//   - when you side-step (up/down), the camera swings around
//     the ring — that's the Budokai 3 "orbit" feeling
//   - distance grows with separation → automatic zoom in/out
//  Plus shake, zoom-kicks on big hits and smoothing on everything.
// ============================================================

export class FightCamera {
  cam: THREE.PerspectiveCamera;
  yaw = Math.PI / 2;           // direction from midpoint to camera (around Y)
  dist = 7;
  mid = new THREE.Vector3(0, RING.matY, 0);
  trauma = 0;                  // 0..1, shake amount (squared)
  kick = 0;                    // 0..1, zoom punch-in
  /** world-space movement basis for player input */
  right = new THREE.Vector3(1, 0, 0);
  fwd = new THREE.Vector3(0, 0, -1);
  private t = 0;

  constructor(aspect: number) {
    this.cam = new THREE.PerspectiveCamera(CAMERA.fov, aspect, 0.1, 200);
  }

  snap(a: THREE.Vector3, b: THREE.Vector3) {
    this.update(0, a, b, false, true);
  }

  /** `dashing`: someone is flying at the opponent, so stay wide (the hit does the zoom-in). */
  update(dt: number, a: THREE.Vector3, b: THREE.Vector3, dashing = false, snap = false) {
    this.t += dt;
    const dx = b.x - a.x, dz = b.z - a.z;
    const sep = Math.hypot(dx, dz);

    // perpendicular to the fighters' axis, on the same side as the camera already is
    if (sep > 0.45) {
      let nx = -dz / sep, nz = dx / sep;
      const cx = Math.cos(this.yaw), cz = Math.sin(this.yaw);
      if (nx * cx + nz * cz < 0) { nx = -nx; nz = -nz; }
      const target = Math.atan2(nz, nx);
      let diff = target - this.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // shortest way round
      this.yaw += snap ? diff : diff * (1 - Math.exp(-CAMERA.rotateRate * dt));
    }

    // midpoint: rises partly with someone launched, fully when both are up in the air (flight)
    const ha = a.y - RING.matY, hb = b.y - RING.matY;
    const rise = Math.max(ha, hb) * CAMERA.heightFollowHigh + Math.min(ha, hb) * CAMERA.heightFollowLow;
    const midT = new THREE.Vector3((a.x + b.x) / 2, RING.matY + rise, (a.z + b.z) / 2);
    if (snap) this.mid.copy(midT); else this.mid.lerp(midT, 1 - Math.exp(-CAMERA.followRate * dt));

    const vertical = Math.abs(a.y - b.y);
    const wantDist = THREE.MathUtils.clamp(CAMERA.minDist + sep * CAMERA.distPerSep + vertical * CAMERA.distPerHeight, CAMERA.minDist, CAMERA.maxDist);
    const zoomRate = dashing && wantDist < this.dist ? CAMERA.dashZoomRate : CAMERA.zoomRate;
    this.dist = snap ? wantDist : this.dist + (wantDist - this.dist) * (1 - Math.exp(-zoomRate * dt));

    this.kick = Math.max(0, this.kick - dt * 2.2);
    this.trauma = Math.max(0, this.trauma - dt * 1.6);

    const d = this.dist * (1 - this.kick * 0.28);
    const off = new THREE.Vector3(Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const pos = this.mid.clone().addScaledVector(off, d);
    pos.y = this.mid.y + CAMERA.height + d * CAMERA.heightPerDist;

    // keep the camera inside the arena (don't clip into the crowd)
    const r = Math.hypot(pos.x, pos.z);
    if (r > CAMERA.maxRadius) { pos.x *= CAMERA.maxRadius / r; pos.z *= CAMERA.maxRadius / r; pos.y += (r - CAMERA.maxRadius) * 0.35; }

    // shake
    const s = this.trauma * this.trauma;
    const n = (k: number) => Math.sin(this.t * 61 + k) * Math.sin(this.t * 37 + k * 3);
    pos.x += n(1) * s * 0.35; pos.y += n(2) * s * 0.3; pos.z += n(3) * s * 0.35;

    this.cam.position.copy(pos);
    const look = this.mid.clone(); look.y += CAMERA.lookHeight;
    this.cam.lookAt(look);
    this.cam.rotateZ(n(4) * s * 0.05);
    this.cam.fov = CAMERA.fov * (1 - this.kick * 0.12);
    this.cam.updateProjectionMatrix();

    // movement basis (flat)
    this.fwd.set(-off.x, 0, -off.z);
    this.right.set(-this.fwd.z, 0, this.fwd.x);
  }

  shake(amount: number) { this.trauma = Math.min(1, this.trauma + amount); }
  punch(amount: number) { this.kick = Math.min(1, Math.max(this.kick, amount)); }
}
