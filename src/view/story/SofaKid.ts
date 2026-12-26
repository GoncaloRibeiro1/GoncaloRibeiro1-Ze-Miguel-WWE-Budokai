import * as THREE from 'three';
import { bodyContext, repainted } from '../toon';
import type { CharacterDef } from '../../data/characters';
import { faceImage } from '../faces';
import { OUTLINE } from '../rigMath';

const SIZE = 640;          // canvas pixels…
const METRES = 1.5;        // …for this much of the world
const M = SIZE / METRES;
const SHOULDER_Y = SIZE * 0.6;
const HEAD = 58 * 2.7 / 256; // metres: a head picture as big as the one the fighter has (view/rig.ts)

/** Someone sitting on the sofa, seen from behind. Whoever turns to a neighbour shows their face. */
export class SofaKid {
  readonly mesh: THREE.Mesh;
  /** On screen: -1 = turned left, 1 = right, 0 = watching the TV. */
  turned: -1 | 0 | 1 = 0;
  playing = false;  // has a controller in their hands
  talking = false;
  angry = false;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private clock = Math.random() * 9;
  private lean = 0;
  private hop = 0;

  /** `at`: the middle of their shoulders. */
  constructor(private def: CharacterDef, at: THREE.Vector3, scene: THREE.Scene) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.ctx = bodyContext(canvas);
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const g = new THREE.PlaneGeometry(METRES, METRES).translate(0, SHOULDER_Y / M - METRES / 2, 0);
    this.mesh = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5 })));
    this.mesh.position.copy(at);
    scene.add(this.mesh);
  }

  update(dt: number, eye: THREE.Vector3) {
    this.clock += dt;
    const t = this.clock, ease = 1 - Math.exp(-9 * dt);
    // playing: the whole body goes along with the controller
    const lean = this.turned ? this.turned * 0.05 : this.playing ? Math.sin(t * 2.3) * 0.09 + Math.sin(t * 5.1) * 0.03 : Math.sin(t * 0.9) * 0.03;
    this.lean += (lean - this.lean) * ease;
    const hop = this.talking ? Math.abs(Math.sin(t * 11)) * 0.022 : this.playing ? Math.abs(Math.sin(t * 17)) * 0.006 : 0;
    this.hop += (hop - this.hop) * Math.min(1, ease * 3);
    const shake = this.angry ? Math.sin(t * 60) * 0.006 : 0;
    this.draw(shake);
    this.mesh.rotation.y = Math.atan2(eye.x - this.mesh.position.x, eye.z - this.mesh.position.z);
  }

  private draw(shake: number) {
    const c = this.ctx, look = this.def.look, back = look.outfit?.jacket ?? look.top, wide = (0.15 + 0.1 * look.bulk) * M;
    c.clearRect(0, 0, SIZE, SIZE);
    c.save();
    c.translate(SIZE / 2 + shake * M, SHOULDER_Y - this.hop * M);
    c.lineJoin = c.lineCap = 'round';
    c.save();
    c.translate(0, 0.45 * M); c.rotate(this.lean * 0.6); c.translate(0, -0.45 * M);

    // back and shoulders; the arms go forward, to the controller
    const y = 0.6 * M;
    c.beginPath();
    c.moveTo(-0.07 * M, -0.01 * M);
    c.quadraticCurveTo(-wide * 0.9, 0.01 * M, -wide, 0.14 * M);
    c.quadraticCurveTo(-wide * 1.16, 0.32 * M, -wide * 1.1, y);
    c.lineTo(wide * 1.1, y);
    c.quadraticCurveTo(wide * 1.16, 0.32 * M, wide, 0.14 * M);
    c.quadraticCurveTo(wide * 0.9, 0.01 * M, 0.07 * M, -0.01 * M);
    c.closePath();
    c.fillStyle = back; c.fill();
    c.strokeStyle = OUTLINE; c.lineWidth = 7; c.stroke();
    c.lineWidth = 4; c.strokeStyle = look.outfit?.jacketTrim ?? look.outfit?.trim ?? OUTLINE;
    c.beginPath(); // sleeves, and the seam down the back
    for (const s of [-1, 1]) { c.moveTo(s * wide * 0.74, 0.15 * M); c.quadraticCurveTo(s * wide * 0.8, 0.32 * M, s * wide * 0.72, y - 8); }
    c.moveTo(0, 0.1 * M); c.lineTo(0, y - 8);
    c.stroke();

    // head
    const img = faceImage(this.turned ? look.face?.side : look.face?.back) ?? faceImage(look.face?.side);
    if (img) {
      const h = HEAD * (look.face!.size ?? 1) * (look.height ?? 1) * M, w = (h * img.width) / img.height;
      c.rotate(this.lean * 0.7);
      if (this.turned < 0) c.scale(-1, 1);
      c.drawImage(img, -w / 2, 0.05 * M - h, w, h);
    }
    c.restore();
    c.restore();
    this.tex.needsUpdate = true;
  }
}
