import * as THREE from 'three';
import { repainted } from '../toon';
import type { FighterModel } from '../../model/FighterModel';
import type { Shot } from '../FightCamera';
import { setAxes } from './axes';
import { FLOOR, HEIGHT, UNIT, WIDTH } from './frontBody';

const RES = 1.5; // texture pixels per drawing unit

/** Cutscene of a fighter seen from the front, head to toe: the camera, and the board their front drawing (frontBody.ts) stands on. */
export class FrontStage {
  readonly ctx: CanvasRenderingContext2D;
  readonly size: number;   // kids are drawn smaller
  /** Flat direction from the fighter to the opponent (and the camera), set when the cutscene starts. */
  readonly toOpp = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3();
  private readonly body: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private filming = false;

  constructor(private model: FighterModel, scene: THREE.Scene) {
    this.size = model.def.look.height ?? 1;
    const cv = document.createElement('canvas');
    cv.width = WIDTH * RES; cv.height = HEIGHT * RES;
    this.ctx = cv.getContext('2d')!;
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
    const w = (WIDTH / UNIT) * this.size, h = (HEIGHT / UNIT) * this.size;
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - ((HEIGHT - FLOOR) / UNIT) * this.size, 0);
    this.body = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, fog: false }))); // over the ropes
    this.body.renderOrder = 12; this.body.visible = false;
    scene.add(this.body);
  }

  /** The camera, `k` = 0..1 through the cutscene: head to toe all the way, creeping in very slightly. `on`: this part of it is seen from the front. */
  shot(cam: THREE.Camera, k: number, on = this.model.cinematic): Shot | null {
    const { model: m, size } = this;
    if (!on) { this.filming = false; return null; }
    if (!this.filming) { this.filming = true; setAxes(this.toOpp, this.side, m.pos, m.opponent.pos, cam); }
    const y = m.pos.y + 1.2 * size, near = THREE.MathUtils.smoothstep(k, 0, 1);
    return {
      pos: m.pos.clone().addScaledVector(this.toOpp, (4.2 - 0.2 * near) * size).setY(y), look: m.pos.clone().setY(y),
      fov: 46, hide: [m, m.opponent],
    };
  }

  /** Every frame. True while it is on: then draw on `ctx`. */
  update(cam: THREE.Camera, on = this.model.cinematic): boolean {
    const m = this.model;
    this.body.visible = on;
    if (!on) return false;
    this.body.material.map!.needsUpdate = true;
    this.body.position.copy(m.pos);
    this.body.rotation.y = Math.atan2(cam.position.x - m.pos.x, cam.position.z - m.pos.z);
    return true;
  }
}
