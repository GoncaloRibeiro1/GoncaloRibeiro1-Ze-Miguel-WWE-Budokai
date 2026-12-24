import * as THREE from 'three';
import { canvasTex } from '../toon';
import type { ArenaRules } from '../../model/arenas/ArenaRules';

const ACROSS = 36, ALONG = 10;       // pieces the cloth is made of
const RADIUS = 3.3, OPEN = 0.95;     // in the air: a piece of a circle this big, up to this angle (rad) on both sides
const HEIGHT = 1.75;                 // …from its lower edge to its upper one
const ABOVE = 2.75;                  // …and how far its lower edge is above his feet
const FLAT_W = 5, FLAT_D = 2.9;      // on the floor
const FALL = 1.1;                    // seconds from landing until all of it lies on the floor
const HAND = 2.0;                    // height of his hands, above his feet
const LINES = 7;                     // strings to each hand

const UP = new THREE.Vector3(0, 1, 0);
const smooth = (x: number) => { const k = THREE.MathUtils.clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** João's glider: a big cloth wing on strings, which collapses when he lands and stays on the floor, over whatever is there. */
export class Glider {
  private readonly cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly strings: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  /** Where every corner of the cloth ends up on the floor. */
  private floor: THREE.Vector3[] = [];
  /** Screen right of the shot he flies in, and away from its camera. */
  private readonly right = new THREE.Vector3(1, 0, 0);
  private readonly back = new THREE.Vector3(0, 0, -1);
  private readonly feet = new THREE.Vector3();
  private fallT = 0;
  private falling = false;

  constructor(scene: THREE.Scene, motto: string) {
    // see-through (and after the floor's cracks, before the shadows): it never hides anyone's feet or shadow
    this.cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, ACROSS, ALONG),
      new THREE.MeshBasicMaterial({ map: clothTexture(motto), side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false }));
    this.cloth.renderOrder = 1;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(LINES * 2 * 6), 3));
    this.strings = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xd8d4de, fog: false }));
    this.cloth.frustumCulled = this.strings.frustumCulled = false; // their corners move, their bounds don't
    this.hide();
    scene.add(this.cloth, this.strings);
  }

  hide() { this.cloth.visible = this.strings.visible = false; this.falling = false; }

  /** Over his head. `open`: 0 = a rag on strings .. 1 = the whole wing. */
  fly(feet: THREE.Vector3, right: THREE.Vector3, back: THREE.Vector3, open: number, clock: number) {
    this.feet.copy(feet); this.right.copy(right); this.back.copy(back);
    this.falling = false;
    this.cloth.visible = this.strings.visible = true;
    this.shape((u, v, out) => this.inAir(u, v, open, clock, out));
    const pos = this.strings.geometry.attributes.position as THREE.BufferAttribute, p = new THREE.Vector3();
    let n = 0;
    for (const side of [-1, 1]) for (let i = 0; i < LINES; i++) {
      p.copy(feet).addScaledVector(right, side * 0.16).addScaledVector(UP, HAND);
      pos.setXYZ(n++, p.x, p.y, p.z);
      this.inAir(side * (0.04 + (0.94 * i) / (LINES - 1)), 0, open, clock, p);
      pos.setXYZ(n++, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
  }

  /** He has landed: from here it comes down on its own (settle). */
  drop(arena: ArenaRules) {
    this.falling = true; this.fallT = 0;
    this.strings.visible = false;
    this.layOut(arena);
  }

  settle(simDt: number) {
    if (!this.falling) return;
    this.fallT += simDt;
    const k = this.fallT / FALL;
    let i = 0;
    this.shape((u, v, out) => {
      this.inAir(u * (1 - 0.15 * k), v, 1, this.fallT, out);
      out.lerp(this.floor[i++], smooth(k * 1.5 - 0.5 * v)); // the lower edge first
    });
    if (k >= 1) this.falling = false;
  }

  /** `place` puts each corner: u = -1 (left) .. 1, v = 0 (lower edge) .. 1. */
  private shape(place: (u: number, v: number, out: THREE.Vector3) => void) {
    const pos = this.cloth.geometry.attributes.position as THREE.BufferAttribute, p = new THREE.Vector3();
    for (let j = 0, n = 0; j <= ALONG; j++) for (let i = 0; i <= ACROSS; i++, n++) {
      place((i / ACROSS) * 2 - 1, 1 - j / ALONG, p);
      pos.setXYZ(n, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
  }

  private inAir(u: number, v: number, open: number, clock: number, out: THREE.Vector3) {
    const a = u * OPEN * (0.15 + 0.85 * open), r = RADIUS + v * HEIGHT * (0.4 + 0.6 * open);
    const flap = Math.sin(clock * 9 + u * 7) * 0.05 * (0.4 + v) * (2 - open);
    out.copy(this.feet)
      .addScaledVector(this.right, Math.sin(a) * r)
      .addScaledVector(UP, ABOVE + Math.cos(a) * r - RADIUS)
      .addScaledVector(this.back, 0.2 + v * 0.7 + flap);
  }

  /** Draped over the floor behind him: over low furniture, up against walls, never past the edge of a platform. */
  private layOut(arena: ArenaRules) {
    const { half, edge } = arena.def, open = edge !== 'walls';
    const mid = this.feet.clone().addScaledVector(this.back, 1.35);
    if (open) for (const axis of ['x', 'z'] as const) mid[axis] = THREE.MathUtils.clamp(mid[axis], -(half - 1.9), half - 1.9);
    const from = mid.clone(); from.y += 1.2;
    const p = new THREE.Vector3();
    this.floor = [];
    this.shape((u, v, out) => {
      const wavy = Math.sin(u * 5 + v * 4) * 0.1;
      p.copy(mid).addScaledVector(this.right, (u * FLAT_W) / 2 + Math.sin(v * 7) * 0.05).addScaledVector(this.back, (v - 0.5) * FLAT_D + wavy);
      p.y = from.y;
      const k = arena.reach(from, p);
      if (k < 1) { p.lerpVectors(from, p, k * 0.96); p.y = from.y; }
      if (open) { p.x = THREE.MathUtils.clamp(p.x, -half, half); p.z = THREE.MathUtils.clamp(p.z, -half, half); }
      p.y = arena.floorAt(p) + 0.02 + 0.03 * Math.max(0, Math.sin(u * 9 + v * 5));
      this.floor.push(p.clone());
      out.copy(p);
    });
  }
}

/** Red and white cloth in panels, with the motto across it. */
function clothTexture(motto: string) {
  const W = 2048, H = 768, panels = 12;
  return canvasTex(W, H, (c) => {
    const w = W / panels;
    // both edges scalloped, panel by panel
    c.beginPath(); c.moveTo(8, 60);
    for (let i = 0; i < panels; i++) c.quadraticCurveTo((i + 0.5) * w, -30, i === panels - 1 ? W - 8 : (i + 1) * w, 60);
    c.lineTo(W - 8, H - 24);
    for (let i = panels - 1; i >= 0; i--) c.quadraticCurveTo((i + 0.5) * w, H - 90, i ? i * w : 8, H - 24);
    c.closePath();
    c.save(); c.clip();
    c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#d3202c'; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 165, W, 165);
    c.fillStyle = '#1f8f55'; c.fillRect(0, 150, W, 26); c.fillRect(0, H - 191, W, 26);
    for (let i = 0; i < panels; i++) { // each panel is puffed up
      const g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      g.addColorStop(0, 'rgba(20,16,50,0.26)'); g.addColorStop(0.3, 'rgba(20,16,50,0)'); g.addColorStop(0.75, 'rgba(20,16,50,0)'); g.addColorStop(1, 'rgba(20,16,50,0.2)');
      c.fillStyle = g; c.fillRect(i * w, 0, w, H);
    }
    c.restore();
    c.lineWidth = 14; c.strokeStyle = '#0b0b12'; c.lineJoin = 'round'; c.stroke();
    c.font = `900 150px 'Arial Black', Impact, 'DejaVu Sans', sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const max = W - 130, lines = c.measureText(motto).width > max * 1.4 ? inTwo(motto) : [motto];
    lines.forEach((line, i) => {
      const y = lines.length > 1 ? 292 + i * 178 : 382;
      c.lineWidth = 26; c.strokeStyle = '#f7f4ec'; c.strokeText(line, W / 2, y, max);
      c.fillStyle = '#14162a'; c.fillText(line, W / 2, y, max);
    });
  });
}

/** Split at the space nearest to the middle. */
function inTwo(text: string) {
  const mid = text.length / 2, before = text.lastIndexOf(' ', mid), after = text.indexOf(' ', mid);
  const at = before < 0 || (after >= 0 && after - mid < mid - before) ? after : before;
  return at < 0 ? [text] : [text.slice(0, at), text.slice(at + 1)];
}
