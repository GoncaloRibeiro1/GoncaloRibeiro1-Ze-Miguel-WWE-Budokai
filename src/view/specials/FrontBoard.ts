import * as THREE from 'three';
import type { Look } from '../../data/characters';
import { dressFace } from '../faces';
import { canvasTex, repainted } from '../toon';
import { FLOOR, HEIGHT, UNIT, WIDTH } from './frontBody';

/** Somebody drawn from the front (frontBody.ts), standing in the arena and always turned to the camera. */
export class FrontBoard {
  readonly ctx: CanvasRenderingContext2D;
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene) {
    const map = canvasTex(WIDTH, HEIGHT, () => {}), h = HEIGHT / UNIT;
    this.ctx = (map.image as HTMLCanvasElement).getContext('2d')!;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH / UNIT, h).translate(0, h / 2 - (HEIGHT - FLOOR) / UNIT, 0), repainted(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })));
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  hide() { this.mesh.visible = false; }

  place(pos: THREE.Vector3, size: number, cam: THREE.Camera) {
    this.mesh.visible = true;
    this.mesh.position.copy(pos);
    this.mesh.scale.setScalar(size);
    this.mesh.rotation.y = Math.atan2(cam.position.x - pos.x, cam.position.z - pos.z);
  }

  /** After drawing on `ctx`. */
  drawn() { this.mesh.material.map!.needsUpdate = true; }
}

/** The same look with its front head as a bitmap: much quicker to draw over and over than the SVG. */
export function quickFront(look: Look): Look {
  const head = look.face?.front;
  if (!head) return look;
  const plain = `${head}#plain`;
  dressFace(head, plain, () => {});
  return { ...look, face: { ...look.face!, front: plain } };
}
