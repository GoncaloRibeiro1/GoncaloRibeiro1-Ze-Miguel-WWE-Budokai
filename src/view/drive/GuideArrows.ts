import * as THREE from 'three';
import { RING } from '../../data/config';
import type { Town } from '../../model/drive/Town';

const EACH = 7, COUNT = 11, FROM = 7; // metres between them, how many, and how far ahead of the car the first one is

/** Blue arrows on the road ahead, the same blue as the way on the map. They run forwards. */
export class GuideArrows {
  private mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private size = new THREE.Vector3();
  private at = new THREE.Vector3();
  private turn = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(scene: THREE.Scene, private town: Town) {
    const shape = new THREE.Shape([[-2.2, 1.15], [-0.2, 1.15], [2, 0], [-0.2, -1.15], [-2.2, -1.15], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1fb4ff, transparent: true, opacity: 0.8, depthWrite: false }), COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  hide() { this.mesh.visible = false; }

  update(time: number, progress: number) {
    const { way, finish, relief } = this.town, first = Math.ceil((progress + FROM) / EACH) * EACH, run = ((time * 0.9) % 1) * 1.6;
    for (let i = 0; i < COUNT; i++) {
      const s = first + i * EACH + run, p = way.at(s), k = s > finish ? 0 : Math.min(1, (s - progress - FROM + 2) / 4, (COUNT * EACH - (s - progress) + FROM) / 12);
      this.size.setScalar(Math.max(0.001, k * 0.85));
      this.mesh.setMatrixAt(i, this.m.compose(this.at.set(p.x, RING.matY + relief.at(p.x, p.z) + 0.05, p.z), this.q.setFromEuler(this.turn.set(0, Math.atan2(-p.dz, p.dx), Math.atan(relief.slope(p.x, p.z, p.dx, p.dz)))), this.size));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
