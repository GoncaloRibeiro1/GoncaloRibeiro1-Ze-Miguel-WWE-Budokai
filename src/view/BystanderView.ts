import * as THREE from 'three';
import { bodyContext, repainted } from './toon';
import type { CharacterDef } from '../data/characters';
import type { ArenaRules } from '../model/arenas/ArenaRules';
import { TEX } from './EffectsView';
import { drawFighter, HOME_POSES, lerpPose, RIG_GROUND, RIG_SIZE, stance, type Pose } from './rig';

const SPRITE_H = 2.7, CANVAS = 512; // as big as the fighters

/** `sits`: on the edge of a sofa, looking towards +z, whatever happens. Its x, z is where the hips are. `calm`: arms down. */
export interface Bystander { def: CharacterDef; x: number; z: number; sits?: boolean; calm?: boolean }

/** Holding the controller of the PS2. Upright enough for the head to stay over the sofa. */
const SITTING: [Pose, Pose] = [
  { lean: -10, head: 8, armF: [34, 74], armB: [26, 80], legF: [80, -76], legB: [74, -66], rot: 0 },
  { lean: -7, head: 9, armF: [32, 78], armB: [24, 84], legF: [80, -76], legB: [74, -66], rot: 0 },
];

const CALM: [Pose, Pose] = [HOME_POSES.stand, HOME_POSES.stand2];

/** Someone standing in the arena, watching the fight. Not in the model: nobody can touch them. */
export class BystanderView {
  private mesh: THREE.Mesh;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private clock = Math.random() * 5;
  private facing = 1;

  constructor(private who: Bystander, scene: THREE.Scene, arena: ArenaRules) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CANVAS;
    this.ctx = bodyContext(canvas);
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.PlaneGeometry(SPRITE_H, SPRITE_H).translate(0, SPRITE_H / 2 - ((RIG_SIZE - RIG_GROUND) / RIG_SIZE) * SPRITE_H, 0);
    this.mesh = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5 })));
    this.mesh.position.set(who.x, 0, who.z);
    this.mesh.position.y = arena.floorAt(this.mesh.position);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    shadow.position.copy(this.mesh.position); shadow.position.y += 0.012;
    scene.add(this.mesh, shadow);
  }

  /** `watching`: what they look at. */
  update(simDt: number, cam: THREE.Camera, camRight: THREE.Vector3, watching: THREE.Vector3) {
    this.clock += simDt;
    const at = this.mesh.position, { look } = this.who.def, { sits, calm } = this.who;
    const side = sits ? camRight.z : (watching.x - at.x) * camRight.x + (watching.z - at.z) * camRight.z;
    if (Math.abs(side) > 0.25) this.facing = side > 0 ? 1 : -1;
    drawFighter(this.ctx, lerpPose(...(sits ? SITTING : calm ? CALM : stance(look).idle), (Math.sin(this.clock * (sits ? 2 : 3.2)) + 1) / 2), look, this.facing);
    this.tex.needsUpdate = true;
    this.mesh.rotation.y = Math.atan2(cam.position.x - at.x, cam.position.z - at.z);
  }
}
