import * as THREE from 'three';
import { RING } from '../../data/config';
import type { KiFieldModel } from '../../model/KiFieldModel';
import { TEX, type EffectsView } from '../EffectsView';

const TALL = 5.6;          // metres: over the head of anyone flying
const BOLTS = 0.9;         // per square metre of radius²: a bigger field gets more of them
const SHAPES = 5;          // different drawings of a bolt
const FADE = 1.2;          // seconds it dies down before it goes out
const spot = new THREE.Vector3();

type Basic<G extends THREE.BufferGeometry> = THREE.Mesh<G, THREE.MeshBasicMaterial>;

/** What the burning middle of the ring looks like: a wide pillar of light, a hot circle on the mat and bolts all over it. */
export class KiFieldLooks {
  private readonly group = new THREE.Group();
  private readonly disc: Basic<THREE.PlaneGeometry>;
  private readonly pillar: Basic<THREE.CylinderGeometry>;
  private readonly bolts: { mesh: Basic<THREE.PlaneGeometry>; left: number }[] = [];
  private readonly shapes: THREE.Texture[];
  private clock = 0;
  private clear = 1;         // 1 = full strength .. lower: see-through, someone is behind it

  constructor(scene: THREE.Scene, private color: number, private radius: number) {
    const flat = { transparent: true, depthWrite: false, fog: false } as const;
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.1, radius * 2.1), new THREE.MeshBasicMaterial({ ...flat, map: discTexture(color) }));
    this.disc.rotation.x = -Math.PI / 2; this.disc.position.y = 0.02;
    const tube = new THREE.CylinderGeometry(radius, radius, TALL, 48, 1, true); tube.translate(0, TALL / 2, 0);
    this.pillar = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ ...flat, map: pillarTexture(color), side: THREE.DoubleSide }));
    this.pillar.renderOrder = 8;
    this.shapes = Array.from({ length: SHAPES }, () => boltTexture(color));
    const g = new THREE.PlaneGeometry(1.1, TALL); g.translate(0, TALL / 2, 0);
    for (let i = 0; i < BOLTS * radius * radius; i++) {
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...flat, map: this.shapes[i % SHAPES], side: THREE.DoubleSide }));
      mesh.renderOrder = 9;
      this.bolts.push({ mesh, left: 0 });
    }
    this.group.add(this.disc, this.pillar, ...this.bolts.map((b) => b.mesh));
    this.group.position.y = RING.matY;
    this.group.visible = false;
    scene.add(this.group);
  }

  update(field: KiFieldModel | null, dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const on = !!field && !field.dead;
    this.group.visible = on;
    if (!on) return;
    this.clock += simDt;
    const { warnTime, burnTime } = field.def, lit = field.burning;
    const warm = Math.min(1, field.t / warnTime);
    // never hide the fight: thinner while it stands between the camera and a fighter
    const { owner } = field, hidden = [owner, owner.opponent].some((f) => this.blocks(cam.position, f.pos));
    this.clear += ((hidden ? 0.3 : 1) - this.clear) * (1 - Math.exp(-8 * dt));
    const strength = this.clear * Math.min(1, Math.max(0.25, (warnTime + burnTime - field.t) / FADE)); // about to go out: weaker and weaker

    // before it burns: only the circle, blinking faster and faster, and a low rim of light
    this.disc.material.opacity = lit ? strength * (0.85 + Math.sin(this.clock * 21) * 0.1) : 0.35 + 0.45 * (Math.sin(field.t * field.t * 30) * 0.5 + 0.5);
    this.disc.rotation.z += simDt * 0.5;
    this.pillar.scale.y = lit ? Math.min(1, 0.12 + (field.t - warnTime) * 7) : 0.02 + 0.1 * warm;
    this.pillar.material.opacity = (lit ? 0.62 + Math.sin(this.clock * 33) * 0.07 : 0.8) * strength;

    for (const b of this.bolts) {
      b.mesh.visible = lit;
      if (!lit) { b.left = 0; continue; }
      b.left -= simDt;
      if (b.left <= 0) { // strikes somewhere else
        b.left = 0.07 + Math.random() * 0.16;
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (this.radius - 0.3);
        b.mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        b.mesh.scale.set((Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.7), 0.6 + Math.random() * 0.4, 1);
        b.mesh.material.map = this.shapes[Math.floor(Math.random() * SHAPES)];
        b.mesh.material.opacity = (0.65 + Math.random() * 0.35) * strength;
        if (Math.random() < 0.35) { spot.copy(b.mesh.position); spot.y = RING.matY + 0.1; fx.add(TEX.glow, spot, this.color, 0.9, 0.2, 0.2); }
      }
      b.mesh.rotation.y = Math.atan2(cam.position.x - b.mesh.position.x, cam.position.z - b.mesh.position.z);
    }
  }

  /** Does the pillar stand between the camera and this spot? */
  private blocks(cam: THREE.Vector3, at: THREE.Vector3) {
    const x = at.x - cam.x, z = at.z - cam.z, k = Math.min(1, Math.max(0, -(cam.x * x + cam.z * z) / (x * x + z * z || 1)));
    return Math.hypot(cam.x + x * k, cam.z + z * k) < this.radius * 0.85;
  }
}

// ---------------- textures ----------------

const css = (hex: number, a: number) => `rgba(${hex >> 16},${(hex >> 8) & 255},${hex & 255},${a})`;

function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A jagged line from top to bottom: a coloured glow with a white heart. */
function boltTexture(color: number) {
  return texture(128, 512, (c) => {
    const line = (x: number, y: number, to: number, wild: number) => {
      const p = new Path2D(); p.moveTo(x, y);
      while (y < to) { y += 18 + Math.random() * 26; x = Math.min(100, Math.max(28, x + (Math.random() - 0.5) * wild)); p.lineTo(x, y); }
      return p;
    };
    const main = line(64, -4, 520, 52), fork = line(64, 150 + Math.random() * 120, 400, 74);
    c.lineJoin = c.lineCap = 'round';
    for (const [width, style] of [[26, css(color, 0.22)], [15, css(color, 0.55)], [8, css(color, 1)], [4, '#fff']] as const) {
      c.strokeStyle = style;
      c.lineWidth = width; c.stroke(main);
      c.lineWidth = width * 0.6; c.stroke(fork);
    }
  });
}

/** Up the pillar: strongest at the mat, gone at the top. */
function pillarTexture(color: number) {
  return texture(256, 256, (c) => {
    for (let x = 0; x < 256; x += 4) {
      const g = c.createLinearGradient(0, 0, 0, 256), a = 0.5 + Math.random() * 0.5;
      g.addColorStop(0, css(color, 0)); g.addColorStop(0.55, css(color, 0.28 * a)); g.addColorStop(0.93, css(color, 0.65 * a)); g.addColorStop(1, 'rgba(255,235,200,0.95)');
      c.fillStyle = g; c.fillRect(x, 0, 4, 256);
    }
  });
}

/** The circle on the mat: scorched, with a bright edge that says where it's safe. */
function discTexture(color: number) {
  return texture(1024, 1024, (c) => {
    const R = 1024 / 2.1;
    c.translate(512, 512);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, 'rgba(255,240,215,0.95)'); g.addColorStop(0.3, css(color, 0.75)); g.addColorStop(0.85, css(color, 0.5)); g.addColorStop(1, css(color, 0.85));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < 16; i++) { // cracks of light
      let a = (i / 16) * Math.PI * 2, r = 40;
      const p = new Path2D(); p.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      while (r < R - 40) { r += 30 + Math.random() * 40; a += (Math.random() - 0.5) * 0.35; p.lineTo(Math.cos(a) * Math.min(r, R - 12), Math.sin(a) * Math.min(r, R - 12)); }
      c.lineWidth = 9; c.strokeStyle = css(color, 0.9); c.stroke(p);
      c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.stroke(p);
    }
    c.lineWidth = 20; c.strokeStyle = css(color, 1); c.beginPath(); c.arc(0, 0, R - 11, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke();
  });
}
