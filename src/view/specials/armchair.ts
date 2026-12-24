import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from '../toon';

const BEIGE = 0xd9c09a, CUSHION = 0xe8d4b2, DARK = 0xa98c64;
const SUNK = 0.26; // how deep it is buried once it has landed

/** The beige recliner: a real 3D model, front towards +Z, standing on y = 0. */
export class Armchair {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private back = new THREE.Group();
  private foot = new THREE.Group();

  constructor(scene: THREE.Scene) {
    const box = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, color: number, r = 0.09) => {
      const g = new RoundedBoxGeometry(w, h, d, 3, r);
      const m = new THREE.Mesh(g, toon(color));
      m.position.set(x, y, z);
      // cartoon outline: the same shape a little bigger, seen from inside
      const line = new THREE.Mesh(new RoundedBoxGeometry(w + 0.045, h + 0.045, d + 0.045, 2, r), new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide }));
      m.add(line);
      parent.add(m);
    };
    box(this.body, 0.86, 0.42, 0.9, 0, 0.25, 0, DARK);
    box(this.body, 0.8, 0.2, 0.88, 0, 0.54, 0.04, CUSHION);
    for (const s of [-1, 1]) {
      box(this.body, 0.24, 0.74, 1, s * 0.52, 0.4, 0, BEIGE);
      box(this.body, 0.29, 0.14, 1.04, s * 0.52, 0.8, 0.01, CUSHION, 0.06);
    }
    // the back leans on its bottom edge, the footrest swings up from under the seat
    this.back.position.set(0, 0.45, -0.38);
    box(this.back, 0.94, 0.95, 0.24, 0, 0.5, -0.08, BEIGE);
    box(this.back, 0.74, 0.44, 0.14, 0, 0.36, 0.07, CUSHION, 0.06);
    box(this.back, 0.78, 0.32, 0.18, 0, 0.8, 0.07, CUSHION, 0.08);
    this.foot.position.set(0, 0.46, 0.46);
    box(this.foot, 0.74, 0.5, 0.12, 0, -0.25, 0.02, CUSHION, 0.05);
    this.body.add(this.back, this.foot);
    this.body.scale.setScalar(1.15);
    this.group.add(this.body);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** `height`: metres above the mat while falling (0 = landed: half buried and crooked). `recline` 0..1. */
  place(at: THREE.Vector3, front: THREE.Vector3, height: number, spin: number, recline: number) {
    const landed = height <= 0;
    this.group.position.copy(at); this.group.position.y += landed ? -SUNK : height;
    this.group.rotation.y = Math.atan2(front.x, front.z);
    this.body.rotation.set(landed ? 0.05 : spin * 0.5, 0, landed ? 0.09 : spin);
    this.back.rotation.x = -0.12 - recline * 0.75;
    this.foot.rotation.x = -recline * 1.35;
  }
}
