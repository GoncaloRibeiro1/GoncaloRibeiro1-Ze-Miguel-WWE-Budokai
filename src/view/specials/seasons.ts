import * as THREE from 'three';
import type { SeasonId } from '../../data/specials';
import { canvasTex, repainted } from '../toon';
import { OUTLINE } from '../rigMath';

type Ctx = CanvasRenderingContext2D;
export const SCREEN_W = 1280, SCREEN_H = 720;
const LEAVES = ['#d9541e', '#eba12b', '#a8371a', '#c9842a'];
const TINT: Record<SeasonId, string> = { summer: '255,196,70', autumn: '214,110,40', winter: '120,170,255' };
/** 0..1, the same for the same number: where each leaf and flake goes. */
const luck = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function leaf(c: Ctx, r: number, color: string) {
  c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r * 0.8, r, 0); c.quadraticCurveTo(0, r * 0.8, -r, 0); c.closePath();
  c.fillStyle = color; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(40,14,6,0.8)'; c.stroke();
  c.beginPath(); c.moveTo(-r * 1.3, 0); c.lineTo(r * 0.6, 0); c.stroke();
}

/** The weather, over the whole picture. `on` 0..1 = how much of this season there is. */
export function drawWeather(c: Ctx, id: SeasonId, on: number, clock: number) {
  if (on <= 0) return;
  c.save();
  c.globalAlpha = on;
  const g = c.createLinearGradient(0, 0, 0, SCREEN_H);
  g.addColorStop(0, `rgba(${TINT[id]},0.34)`); g.addColorStop(1, `rgba(${TINT[id]},0.1)`);
  c.fillStyle = g; c.fillRect(0, 0, SCREEN_W, SCREEN_H);
  if (id === 'summer') sun(c, clock);
  else for (let i = 0; i < (id === 'autumn' ? 34 : 110); i++) {
    const near = 0.5 + luck(i) * 0.9, fall = (id === 'autumn' ? 150 : 190) * near, wind = id === 'autumn' ? 120 : 45;
    const y = ((luck(i + 300) * 800 + clock * fall) % 800) - 40;
    const x = (((luck(i + 600) * 1400 - clock * wind * near + Math.sin(clock * 2 + i) * 34) % 1400) + 1400) % 1400 - 60;
    c.save(); c.translate(x, y);
    if (id === 'autumn') { c.rotate(clock * (1 + luck(i + 900) * 2) + i); c.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(clock * 2.4 + i))); leaf(c, 15 * near, LEAVES[i % LEAVES.length]); }
    else { c.beginPath(); c.arc(0, 0, 5.5 * near, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); }
    c.restore();
  }
  c.restore();
}

function sun(c: Ctx, clock: number) {
  c.save(); c.translate(1040, 230); c.rotate(clock * 0.35);
  c.fillStyle = '#ffd23c'; c.strokeStyle = OUTLINE; c.lineWidth = 5; c.lineJoin = 'round';
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    c.beginPath(); c.moveTo(72, -13); c.lineTo(72 + (i % 2 ? 26 : 40), 0); c.lineTo(72, 13); c.closePath(); c.stroke(); c.fill();
  }
  c.beginPath(); c.arc(0, 0, 58, 0, Math.PI * 2); c.fillStyle = '#ffe45e'; c.fill(); c.stroke();
  c.restore();
}

/** What each season leaves on the floor (a texture for a flat square). */
export const litter = (id: SeasonId) => canvasTex(512, 512, (c) => {
  if (id === 'winter') for (let i = 0; i < 46; i++) {
    const a = luck(i) * 6.283, d = Math.sqrt(luck(i + 50)) * 180, r = 34 + luck(i + 90) * 36;
    c.beginPath(); c.arc(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r, 0, Math.PI * 2); c.fillStyle = '#fbfdff'; c.fill();
  } else if (id === 'autumn') for (let i = 0; i < 90; i++) {
    const a = luck(i) * 6.283, d = Math.sqrt(luck(i + 50)) * 235;
    c.save(); c.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); c.rotate(i); leaf(c, 13, LEAVES[i % LEAVES.length]); c.restore();
  }
});

/** A sheet of glass right in front of the camera: whatever is drawn on `ctx` covers the picture. */
export class ScreenLayer {
  readonly ctx: Ctx;
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene) {
    const map = canvasTex(SCREEN_W, SCREEN_H, () => {});
    this.ctx = (map.image as HTMLCanvasElement).getContext('2d')!;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), repainted(new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false })));
    this.mesh.renderOrder = 30; this.mesh.visible = false; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** Every frame, after the camera has moved. True while it is on: it's clean, draw on `ctx`. */
  update(cam: THREE.Camera, on: boolean): boolean {
    this.mesh.visible = on;
    if (!on) return false;
    const c = cam as THREE.PerspectiveCamera, near = 0.5, h = 2 * near * Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
    // as wide as the picture and never squashed: on narrow or wide windows it spills over the edges
    const s = Math.max(h, (h * c.aspect * SCREEN_H) / SCREEN_W);
    this.mesh.scale.set((s * SCREEN_W) / SCREEN_H, s, 1);
    this.mesh.quaternion.copy(c.quaternion);
    this.mesh.position.set(0, 0, -near).applyQuaternion(c.quaternion).add(c.position);
    this.ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);
    this.mesh.material.map!.needsUpdate = true;
    return true;
  }
}
