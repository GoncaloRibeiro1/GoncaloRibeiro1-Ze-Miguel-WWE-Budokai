import * as THREE from 'three';
import { bodyContext, repainted } from './toon';
import type { CharacterDef } from '../data/characters';
import { drawFromBehind } from './backBody';
import { TEX } from './EffectsView';
import { drawStick, stickInHands } from './football/stick';
import { clonePose, drawFighter, lerpPose, POSES, RIG_GROUND, RIG_SIZE, type Pose } from './rig';
import { v, type Joints } from './rigMath';

const SPRITE_H = 2.7, CANVAS = 512; // as big as the fighters

export interface KidProp {
  front?: boolean;
  side(c: CanvasRenderingContext2D, joints: Joints): void;
  back?(c: CanvasRenderingContext2D): void;
}

/** Someone walking about in the story (model/Walker.ts), on a billboard: any pose from the side, or walking away from the camera. */
export class KidView {
  readonly mesh: THREE.Mesh;
  private shadow: THREE.Mesh;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private pose = clonePose(POSES.idle);
  private facing = 1;
  /** Something they have with them, seen from the side and from behind. `front`: held in front of them with both hands. */
  prop: KidProp | null = null;

  /** `tilt`: how much of the camera's angle from above the picture leans back with. */
  constructor(readonly def: CharacterDef, scene: THREE.Scene, private tilt = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CANVAS;
    this.ctx = bodyContext(canvas);
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const g = new THREE.PlaneGeometry(SPRITE_H, SPRITE_H).translate(0, SPRITE_H / 2 - ((RIG_SIZE - RIG_GROUND) / RIG_SIZE) * SPRITE_H, 0);
    this.mesh = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5 })));
    this.mesh.rotation.order = 'YXZ';
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    scene.add(this.mesh, this.shadow);
  }

  /** Where they stand, turned to the camera. */
  place(at: THREE.Vector3, cam: THREE.Camera) {
    const dx = cam.position.x - at.x, dz = cam.position.z - at.z;
    this.mesh.position.copy(at);
    this.mesh.rotation.y = Math.atan2(dx, dz);
    this.mesh.rotation.x = -Math.atan2(cam.position.y - at.y - 0.8, Math.hypot(dx, dz)) * this.tilt;
    this.shadow.position.copy(at); this.shadow.position.y += 0.012;
  }

  set visible(on: boolean) { this.mesh.visible = this.shadow.visible = on; }

  /** Just above their head, in the world. */
  top(out: THREE.Vector3) {
    this.mesh.updateWorldMatrix(true, false);
    return this.mesh.localToWorld(out.set(0, 2.3 * (this.def.look.height ?? 1), 0));
  }

  /** `side`: how far to the right of the screen they look, -1..1. `quick`: no time to ease into it. */
  drawSide(dt: number, want: Pose, side: number, stick: boolean, quick = false) {
    this.pose = lerpPose(this.pose, want, 1 - Math.exp(-(quick ? 34 : 15) * dt));
    if (Math.abs(side) > 0.2) this.facing = side > 0 ? 1 : -1;
    drawFighter(this.ctx, this.pose, this.def.look, this.facing, 0, stick ? stickInHands(this.def.look) : this.prop ? (c, j) => this.prop!.side(c, j) : undefined);
    this.tex.needsUpdate = true;
  }

  /** From behind. `stride`: -1..1. */
  drawBack(stride: number, stick: boolean) {
    drawFromBehind(this.ctx, this.def.look, stride, stick ? (c, hand) => {
      drawStick(c, hand, v(-0.34, -0.94)); // over the shoulder
      c.beginPath(); c.arc(hand.x, hand.y, 7, 0, Math.PI * 2); c.fillStyle = this.def.look.skin; c.fill(); c.stroke();
    } : this.prop?.back && ((c) => this.prop!.back!(c)), !!this.prop?.front);
    this.tex.needsUpdate = true;
  }
}
