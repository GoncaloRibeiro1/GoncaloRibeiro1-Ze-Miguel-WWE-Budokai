import * as THREE from 'three';
import { ROSTER, resolveVersion, type CharacterDef } from '../../data/characters';
import { dressFace } from '../faces';
import { OUTLINE, shade } from '../rigMath';
import { canvasTex, toon, repainted } from '../toon';
import { blob, drawFrontBody, fingers, FLOOR, HEAD, HEIGHT, mix, NECK, UNIT, WIDTH, type P } from './frontBody';

// ============================================================
//  Dinner at the family's: a long table (3D) and everyone behind
//  it, from the front (one flat drawing, frontBody.ts), under
//  coloured lights. They grow old with `age`.
// ============================================================

type Ctx = CanvasRenderingContext2D;
const PX = 230;                       // pixels per metre of the drawing
const WIDE = 5.2, HIGH = 2.9;         // metres it covers
const SEAT = 0.52;                    // metres from one to the next
const DOWN = 0.27;                    // how much lower than standing they are
const TOP = 0.8;                      // the table's height
const EVERY = 1 / 60;                 // seconds between drawings. Only one of them is redrawn each time, in turns: five at once are a lot of work
const WINE = '#8e1530', BULBS = ['#ff4d4d', '#ffd23c', '#4dd06a', '#4da3ff', '#ff8adf'];

/** Who may be there, in order of preference (the two fighters aren't), and where their mouth is: height in the picture 0..1. */
const FAMILY: [id: string, mouth: number][] = [
  ['avomargarida', 0.7], ['zeaugusto', 0.74], ['rita', 0.62], ['pedro', 0.56], ['natalia', 0.67], ['joao', 0.65], ['sara', 0.6],
];
/** The best places are in the middle. */
const SEATING = [2, 1, 3, 0, 4];

export interface Mood {
  age: number;     // 0..1
  snow: number;    // 0..1: on their heads
  toast: number;   // 0..1: glasses up
  party: number;   // 0..1: how lively they are
  clock: number;
}

/** A glass of wine: (0, 0) = where it is held, `s` = scale. */
export function drawWine(c: Ctx, s: number, juice = false) {
  c.save(); c.scale(s, s); c.lineJoin = c.lineCap = 'round';
  const bowl = new Path2D(); bowl.moveTo(-17, -58); bowl.bezierCurveTo(-23, -22, -12, -14, 0, -13); bowl.bezierCurveTo(12, -14, 23, -22, 17, -58); bowl.closePath();
  const stem = new Path2D(); stem.moveTo(0, -13); stem.lineTo(0, 20); stem.moveTo(-13, 21); stem.lineTo(13, 21);
  c.strokeStyle = OUTLINE; c.lineWidth = 12; c.stroke(stem); c.lineWidth = 8; c.stroke(bowl);
  c.strokeStyle = '#dbe9f3'; c.lineWidth = 5; c.stroke(stem);
  c.fillStyle = '#dbe9f3'; c.fill(bowl);
  c.save(); c.clip(bowl); c.fillStyle = juice ? '#ff9a1f' : WINE; c.fillRect(-30, -44, 60, 40); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(-12, -54, 4, 26); c.restore();
  c.restore();
}

function whiskers(c: Ctx, mouth: number, age: number, sway: number) {
  if (age <= 0.03) return;
  const y = NECK - HEAD + mouth * HEAD, w = 0.27 * HEAD, long = 26 + 150 * age, p = new Path2D();
  p.moveTo(-w, y - 26);
  p.bezierCurveTo(-w - 3, y + 30, -w * 0.75, y + 34 + long * 0.4, sway, y + 26 + long);
  p.bezierCurveTo(w * 0.75, y + 34 + long * 0.4, w + 3, y + 30, w, y - 26);
  p.bezierCurveTo(w * 0.8, y - 4, w * 0.5, y - 13, 0, y - 15);
  p.bezierCurveTo(-w * 0.5, y - 13, -w * 0.8, y - 4, -w, y - 26);
  p.closePath();
  const lips = new Path2D(); lips.ellipse(0, y + 3, 17, 6, 0, 0, Math.PI * 2);
  c.save(); c.globalAlpha = Math.min(1, age * 6);
  c.lineWidth = 8; c.strokeStyle = OUTLINE; c.stroke(p); c.fillStyle = '#f1f2f6'; c.fill(p);
  c.save(); c.clip(p); c.strokeStyle = '#c3c7d3'; c.lineWidth = 3;
  for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) { c.beginPath(); c.moveTo(k * w, y + 18); c.quadraticCurveTo(k * w * 0.9, y + long * 0.5, k * w * 0.3 + sway, y + 14 + long * 0.85); c.stroke(); }
  c.restore();
  c.fillStyle = '#8f3f3c'; c.fill(lips); c.lineWidth = 3; c.stroke(lips);
  c.restore();
}

function snowCap(c: Ctx, k: number) {
  if (k <= 0.05) return;
  const y = NECK - HEAD + 26, w = 62, h = 40 * k, p = new Path2D();
  p.moveTo(-w, y + 14); p.bezierCurveTo(-w, y - h, w, y - h, w, y + 14);
  p.quadraticCurveTo(w * 0.7, y + 30, w * 0.4, y + 12); p.quadraticCurveTo(0, y + 32, -w * 0.4, y + 12); p.quadraticCurveTo(-w * 0.7, y + 30, -w, y + 14);
  c.lineWidth = 7; c.strokeStyle = OUTLINE; c.stroke(p); c.fillStyle = '#fff'; c.fill(p);
}

function partyHat(c: Ctx, color: string) {
  const y = NECK - HEAD + 20, p = new Path2D();
  p.moveTo(-34, y); p.quadraticCurveTo(0, y + 12, 34, y); p.lineTo(4, y - 78); p.closePath();
  c.lineWidth = 8; c.strokeStyle = OUTLINE; c.stroke(p); c.fillStyle = color; c.fill(p);
  c.save(); c.clip(p); c.strokeStyle = '#fff'; c.lineWidth = 8; for (const d of [-16, -44]) { c.beginPath(); c.moveTo(-40, y + d); c.lineTo(40, y + d - 14); c.stroke(); } c.restore();
  c.beginPath(); c.arc(4, y - 80, 11, 0, Math.PI * 2); c.lineWidth = 7; c.stroke(); c.fillStyle = '#fff'; c.fill();
}

export class FamilyDinner {
  private readonly group = new THREE.Group();
  private readonly people: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ctx: Ctx;
  private readonly seats: Ctx[];         // a drawing of each of them
  private turn = 0;
  private readonly table = new THREE.Group();
  private readonly flames: THREE.Mesh[] = [];
  private family: { def: CharacterDef; mouth: number }[] = [];
  private length = 0;
  private drawnAt = -Infinity;

  constructor(scene: THREE.Scene) {
    const map = canvasTex(WIDE * PX, HIGH * PX, () => {});
    this.ctx = (map.image as HTMLCanvasElement).getContext('2d')!;
    this.seats = Array.from({ length: SEATING.length }, () => {
      const cv = document.createElement('canvas');
      cv.width = (WIDTH * PX) / UNIT; cv.height = (HEIGHT * PX) / UNIT;
      return cv.getContext('2d')!;
    });
    const g = new THREE.PlaneGeometry(WIDE, HIGH); g.translate(0, HIGH / 2, 0);
    this.people = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })));
    this.table.position.z = 0.44;        // between them and the camera
    this.group.add(this.people, this.table);
    this.group.visible = false;
    scene.add(this.group);
  }

  get visible() { return this.group.visible; }
  hide() { this.group.visible = false; }

  /** Lays the table: `length` metres, for those of the family who aren't fighting (`out`: their roster ids). */
  lay(length: number, out: readonly string[]) {
    const seats = Math.min(SEATING.length, Math.max(2, Math.floor(length / SEAT)));
    const invited = FAMILY.filter(([id]) => !out.some((o) => o === id || o.startsWith(`${id}-`))).slice(0, seats).map(([id, mouth]) => {
      const entry = ROSTER.find((c) => c.id === id)!;
      const def = resolveVersion(entry, Math.max(0, entry.versions?.findIndex((v) => v.main) ?? 0)), face = def.look.face!, front = `${face.front}#dinner`;
      dressFace(face.front!, front, () => {}); // a plain bitmap of the head: much quicker to draw than the SVG
      return { def: { ...def, look: { ...def.look, face: { ...face, front } } }, mouth };
    });
    this.family = [];
    this.drawnAt = -Infinity;
    SEATING.filter((s) => s < seats).forEach((s, i) => { this.family[s] = invited[i]; });
    if (this.length !== length) { this.length = length; this.build(length); }
  }

  /** Under the middle of the table, facing the way `yaw` does. */
  show(at: THREE.Vector3, yaw: number, mood: Mood) {
    this.group.visible = true;
    this.group.position.copy(at);
    this.group.rotation.y = yaw;
    this.flames.forEach((f, i) => f.scale.set(1, 1 + 0.25 * Math.sin(mood.clock * 17 + i * 2), 1));
    if (mood.clock - this.drawnAt < EVERY * 0.9) return;
    if (this.drawnAt < 0) this.family.forEach((_, i) => this.person(i, mood)); // the first time, everybody
    else this.person(this.turn = (this.turn + 1) % this.family.length, mood);
    this.drawnAt = mood.clock;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    this.lights(mood);
    this.family.forEach((_, i) => this.sit(i));
    this.people.material.map!.needsUpdate = true;
  }

  private person(i: number, m: Mood) {
    const { def, mouth } = this.family[i], L = def.look, c = this.seats[i];
    const beat = m.clock * (2 + 5 * m.party) + i * 1.9, lively = Math.sin(beat);
    const holding = i % 2 ? 1 : 0; // which hand has the glass
    const rest: P = [80, NECK + 158], sip: P = [96, NECK + 78 + 16 * lively * m.party], up: P = [106, NECK - 186]; // straight up, between two heads
    const hands = [0, 1].map((h): P => (h === holding ? mix(mix(rest, sip, 0.35 + 0.65 * m.party), up, m.toast) : [86, NECK + 160 - 10 * m.party * Math.max(0, lively)])) as [P, P];
    const nod = (1 - m.toast) * (14 * m.age * (1 + Math.sin(m.clock * 1.6 + i)) + 3 * m.party * (1 + lively));
    const arms = drawFrontBody(c, L, { hands, nod }, () => {
      c.save(); c.translate(0, nod * 0.6);
      whiskers(c, mouth, m.age, Math.sin(m.clock * 1.8 + i) * 8);
      if (m.snow > 0.05) snowCap(c, m.snow); else if (i % 2 === 0) partyHat(c, BULBS[(i + 3) % BULBS.length]);
      c.restore();
    });
    arms.forEach(({ side, ha }, h) => {
      c.save(); c.translate(...ha);
      if (h === holding) {
        c.save(); c.rotate(side * -0.18 * m.toast); drawWine(c, 1.15, def.juice); c.restore();
        fingers(c, L.skin, [-9, 4].map((y): [P, P] => [[side * 16, y], [side * -11, y + 1]]), 11);
      } else { const p = blob(25, 18); c.lineWidth = 16; c.strokeStyle = OUTLINE; c.stroke(p); c.fillStyle = L.skin; c.fill(p); }
      c.restore();
    });
  }

  /** Puts one of them at the table. */
  private sit(i: number) {
    const L = this.family[i].def.look, c = this.seats[i], n = this.family.length;
    const size = 0.72 + 0.2 * (L.height ?? 1), w = c.canvas.width * size, h = c.canvas.height * size;
    const x = (WIDE / 2 + (i - (n - 1) / 2) * SEAT * Math.min(1.1, this.length / (n * SEAT))) * PX;
    // feet well below the floor: they are sitting, and the table hides the rest
    const to = this.ctx, floor = HIGH * PX;
    to.save(); to.beginPath(); to.rect(0, 0, to.canvas.width, floor - 0.42 * PX); to.clip();
    to.drawImage(c.canvas, x - w / 2, floor + DOWN * PX - (FLOOR / HEIGHT) * h, w, h);
    to.restore();
  }

  /** A string of coloured lights and flags over their heads. */
  private lights(m: Mood) {
    const c = this.ctx, W = c.canvas.width, a = (WIDE - this.length) * 0.5 * PX - 60, b = W - a, sag = 62, y0 = 84;
    const at = (k: number) => { const u = (k * 2) % 1; return { x: a + (b - a) * k, y: y0 + sag * 4 * u * (1 - u) }; };
    c.lineCap = 'round'; c.beginPath();
    for (let k = 0; k < 1; k += 0.02) { const p = at(k); c.lineTo(p.x, p.y); }
    c.lineTo(b, y0); c.strokeStyle = OUTLINE; c.lineWidth = 6; c.stroke();
    for (let i = 0; i < 18; i++) {
      const p = at((i + 0.5) / 18), color = BULBS[i % BULBS.length], lit = Math.sin(m.clock * 5 + i * 2.4) > -0.2 && m.age < 0.95;
      c.beginPath();
      if (i % 2) { c.moveTo(p.x - 17, p.y); c.lineTo(p.x + 17, p.y); c.lineTo(p.x, p.y + 38); c.closePath(); }
      else c.ellipse(p.x, p.y + 15, 10, 14, 0, 0, Math.PI * 2);
      c.lineWidth = 6; c.stroke(); c.fillStyle = i % 2 || lit ? color : shade(color, 0.45); c.fill();
    }
  }

  private build(length: number) {
    this.table.traverse((o) => { const { geometry, material } = o as THREE.Mesh; geometry?.dispose(); (material as THREE.Material | undefined)?.dispose(); });
    this.table.clear();
    this.flames.length = 0;
    const add = (g: THREE.BufferGeometry, color: number, x: number, y: number, z = 0, line = 0.02) => {
      const m = new THREE.Mesh(g, toon(color)); m.position.set(x, y, z);
      if (line) { // cartoon outline: the same shape a little bigger, seen from inside
        g.computeBoundingBox();
        const s = g.boundingBox!.getSize(new THREE.Vector3()), o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide }));
        o.scale.set(1 + (2 * line) / s.x, 1 + (2 * line) / s.y, 1 + (2 * line) / s.z);
        m.add(o);
      }
      this.table.add(m);
      return m;
    };
    add(new THREE.BoxGeometry(length, 0.62, 0.72), 0xfaf6ee, 0, TOP - 0.31);                 // the cloth
    add(new THREE.BoxGeometry(length + 0.012, 0.09, 0.732), 0xc4202f, 0, TOP - 0.56, 0, 0);  // its red border
    for (const s of [-1, 1]) for (const z of [-0.28, 0.28]) add(new THREE.CylinderGeometry(0.035, 0.03, 0.2, 8), 0x6b4128, s * (length / 2 - 0.1), 0.1, z, 0.012);
    add(new THREE.BoxGeometry(length * 0.99, 0.008, 0.2), 0xc4202f, 0, TOP + 0.005, 0.04, 0); // runner
    const n = Math.max(2, Math.floor(length / SEAT));
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (length / n);
      add(new THREE.CylinderGeometry(0.13, 0.09, 0.025, 20), 0xffffff, x, TOP + 0.015, -0.22, 0.01);
      add(new THREE.SphereGeometry(0.06, 10, 8), i % 2 ? 0xc77a36 : 0x5fa344, x, TOP + 0.05, -0.22, 0.008).scale.y = 0.6;
    }
    // the roast in the middle, a cake, and candles
    add(new THREE.CylinderGeometry(0.27, 0.2, 0.035, 24), 0xe8c65a, 0, TOP + 0.02, 0.1, 0.012);
    add(new THREE.SphereGeometry(0.17, 16, 12), 0xb5642a, 0, TOP + 0.13, 0.1, 0.014).scale.set(1.2, 0.8, 0.9);
    for (const s of [-1, 1]) {
      const leg = add(new THREE.CylinderGeometry(0.055, 0.03, 0.17, 10), 0xc9763a, s * 0.2, TOP + 0.2, 0.16, 0.012); leg.rotation.z = s * -0.7;
      const x = s * length * 0.22;
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), 0xf6e7c8, x, TOP + 0.1, 0.1, 0.01);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 8), new THREE.MeshBasicMaterial({ color: 0xffc233 }));
      f.position.set(x, TOP + 0.25, 0.1); this.table.add(f); this.flames.push(f);
    }
    const cake = length * 0.38;
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.11, 20), 0xf3a6c0, cake, TOP + 0.06, 0.08, 0.012);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 20), 0xfff3f6, cake, TOP + 0.15, 0.08, 0.012);
    add(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 12), 0x23502f, -cake, TOP + 0.1, 0.06, 0.012);
    add(new THREE.CylinderGeometry(0.017, 0.03, 0.1, 10), 0x23502f, -cake, TOP + 0.25, 0.06, 0.012);
  }
}
