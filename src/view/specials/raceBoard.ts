import * as THREE from 'three';
import { repainted } from '../toon';
import { OUTLINE } from '../rigMath';

const W = 1280, H = 270, WIDE = 1.95, AWAY = 2; // the drawing; metres wide, that far from the camera
const FONT = `'Arial Black', Impact, 'DejaVu Sans', sans-serif`;

export interface Racer { name: string; done: number; color: string }

/** The two bars to fill and the button to hammer, stuck to the camera. */
export class RaceBoard {
  private ctx: CanvasRenderingContext2D;
  private mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    this.ctx = cv.getContext('2d')!;
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, (WIDE * H) / W), repainted(new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false })));
    this.mesh.renderOrder = 45; this.mesh.visible = false;
    scene.add(this.mesh);
  }

  hide() { this.mesh.visible = false; }

  /** `racers`: left and right on screen (null = only the title). `press` 0..1: how far down the button is; null = no button now. */
  show(cam: THREE.Camera, title: string, racers: [Racer, Racer] | null, press: number | null) {
    const { ctx, mesh } = this;
    mesh.visible = true;
    mesh.quaternion.copy(cam.quaternion);
    mesh.position.set(0, 0.32, -AWAY).applyQuaternion(cam.quaternion).add(cam.position);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    this.text(title, W / 2, 44, 58, '#ffe14a', 'center');
    racers?.forEach((r, i) => {
      const w = 480, x = i ? W - 20 - w : 20, y = 150, h = 62, full = Math.min(1, r.done) * (w - 12);
      this.text(r.name, i ? x + w - 6 : x + 6, y - 32, 36, '#fff', i ? 'right' : 'left', w - 20);
      ctx.fillStyle = OUTLINE; ctx.beginPath(); ctx.roundRect(x - 5, y - 5, w + 10, h + 10, 16); ctx.fill();
      ctx.fillStyle = '#2b2d3d'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 8); ctx.clip();
      const left = i ? x + w - 6 - full : x + 6; // both fill towards the middle… from their own edge
      ctx.fillStyle = r.color; ctx.fillRect(left, y + 6, full, h - 12);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(left, y + 10, full, 10);
      if (full > 4) { ctx.fillStyle = '#fffaf0'; ctx.fillRect(i ? left : left + full - 9, y + 6, 9, h - 12); } // foam
      ctx.restore();
    });
    if (press !== null) this.button(press);
    mesh.material.map!.needsUpdate = true;
  }

  private button(press: number) {
    const { ctx } = this, y = 180 + press * 10;
    for (const [x, key] of [[W / 2 - 52, 'J'], [W / 2 + 52, '']] as const) {
      ctx.fillStyle = OUTLINE; ctx.beginPath(); ctx.roundRect(x - 44, 146, 88, 92, 20); ctx.fill();
      ctx.fillStyle = press > 0.5 ? '#ffe14a' : '#f4f5fa'; ctx.beginPath(); ctx.roundRect(x - 37, y - 34, 74, 70, 15); ctx.fill();
      if (key) { ctx.font = `900 48px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = OUTLINE; ctx.fillText(key, x, y + 3); }
      else { ctx.lineWidth = 8; ctx.strokeStyle = '#d0509a'; ctx.strokeRect(x - 17, y - 16, 34, 34); }
    }
  }

  private text(s: string, x: number, y: number, px: number, color: string, align: CanvasTextAlign, max?: number) {
    const { ctx } = this;
    ctx.font = `italic 900 ${px}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = px * 0.26; ctx.strokeStyle = OUTLINE; ctx.strokeText(s, x, y, max);
    ctx.fillStyle = color; ctx.fillText(s, x, y, max);
  }
}
