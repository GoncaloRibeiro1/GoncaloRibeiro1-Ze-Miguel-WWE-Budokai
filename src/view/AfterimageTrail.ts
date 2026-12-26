import * as THREE from 'three';
import { bodyContext, repainted } from './toon';

// ============================================================
//  Dash afterimages: ghost copies of the fighter left along its
//  path, tinted in the aura colour and fading out (the Budokai
//  "tsszz" streak). Owned by FighterView, which hands it the
//  fighter's canvas and billboard each frame. A small fixed pool:
//  nothing is allocated mid-fight.
//  Runs on simulation time, so ghosts freeze in hit-stop too.
// ============================================================

const COUNT = 6;
const EVERY = 0.028;   // sim seconds between ghosts
const LIFE = 0.2;      // sim seconds a ghost lasts
const ALPHA = 0.65;    // starting opacity
const TINT = 0.7;      // how much of the aura colour is painted over the copy

interface Ghost {
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  life: number;
}

export class AfterimageTrail {
  private ghosts: Ghost[] = [];
  private next = 0;
  private timer = 0;
  private tint = '';

  /** `geometry`: the fighter's billboard (shared, not copied). `size`: its canvas size in pixels. */
  constructor(scene: THREE.Scene, geometry: THREE.BufferGeometry, size: number, color: number) {
    this.color = color;
    for (let i = 0; i < COUNT; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(geometry, repainted(new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      })));
      mesh.visible = false;
      scene.add(mesh);
      this.ghosts.push({ ctx: bodyContext(canvas), tex, mesh, life: 0 });
    }
  }

  set color(c: number) { this.tint = `#${c.toString(16).padStart(6, '0')}`; }

  /** `active`: leave ghosts this frame. `source`/`body`: the fighter's canvas and billboard, already drawn and placed. */
  update(simDt: number, active: boolean, source: HTMLCanvasElement, body: THREE.Object3D) {
    for (const g of this.ghosts) {
      if (g.life <= 0) continue;
      g.life -= simDt;
      const k = Math.max(0, g.life / LIFE);
      g.mesh.material.opacity = ALPHA * k * k;
      g.mesh.visible = g.life > 0;
    }
    if (!active) { this.timer = 0; return; }
    this.timer -= simDt;
    if (this.timer > 0) return;
    this.timer = EVERY;
    this.spawn(source, body);
  }

  /** Leave one ghost right now (a teleport), whatever `update` is doing. */
  leave(source: HTMLCanvasElement, body: THREE.Object3D) { this.spawn(source, body); }

  private spawn(source: HTMLCanvasElement, body: THREE.Object3D) {
    const g = this.ghosts[this.next];
    this.next = (this.next + 1) % COUNT;
    const c = g.ctx, W = c.canvas.width;
    c.clearRect(0, 0, W, W);
    c.drawImage(source, 0, 0);
    // paint the aura colour over the body only (source-atop keeps the silhouette)
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = TINT;
    c.fillStyle = this.tint;
    c.fillRect(0, 0, W, W);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    g.tex.needsUpdate = true;

    g.mesh.position.copy(body.position);
    g.mesh.rotation.copy(body.rotation);
    g.mesh.material.opacity = ALPHA;
    g.mesh.visible = true;
    g.life = LIFE;
  }
}
