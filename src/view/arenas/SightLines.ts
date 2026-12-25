import * as THREE from 'three';
import type { FadingPiece } from './FadingPiece';

/** Fades whatever stands between the camera and what it must see. */
export class SightLines {
  private targets: THREE.Vector3[] = [];
  private around: THREE.Vector3[] = [];

  constructor(private readonly pieces: readonly FadingPiece[]) {}

  /** As in ArenaView.update. */
  update(dt: number, eye: THREE.Vector3, subjects: readonly THREE.Vector3[], focus?: THREE.Vector3) {
    // head, chest and feet of each, and a bit to both sides
    let n = 0;
    const target = (x: number, y: number, z: number) => { (this.targets[n++] ??= new THREE.Vector3()).set(x, y, z); };
    for (const s of subjects) {
      const dx = s.x - eye.x, dz = s.z - eye.z, d = Math.hypot(dx, dz) || 1, sx = (-dz / d) * 0.28, sz = (dx / d) * 0.28;
      for (const y of [0.15, 1, 1.85]) target(s.x, s.y + y, s.z);
      for (const k of [-1, 1]) target(s.x + sx * k, s.y + 1, s.z + sz * k);
    }
    if (focus) { // about as wide as an armchair with someone asleep in it
      const dx = focus.x - eye.x, dz = focus.z - eye.z, d = Math.hypot(dx, dz) || 1;
      for (const k of [-1.2, -0.6, 0, 0.6, 1.2]) target(focus.x - (dz / d) * k, focus.y, focus.z + (dx / d) * k);
    }
    this.targets.length = n;
    // the space between them, and a little past each one
    if (subjects.length === 2) [-0.2, 0.25, 0.5, 0.75, 1.2].forEach((k, i) => {
      const at = (this.around[i] ??= new THREE.Vector3()).lerpVectors(subjects[0], subjects[1], k);
      at.y += 1;
    });
    for (const p of this.pieces) p.update(dt, eye, this.targets, this.around);
  }
}
