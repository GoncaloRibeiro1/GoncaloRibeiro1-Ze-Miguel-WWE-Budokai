import * as THREE from 'three';
import type { Look } from '../data/characters';
import { TRANSFORM } from '../data/config';
import type { EventBus } from '../core/EventBus';
import type { MatchEvent } from '../model/events';
import { chest, type FighterModel } from '../model/FighterModel';
import { TEX, type EffectsView } from './EffectsView';
import type { FighterView } from './FighterView';
import type { Shot } from './FightCamera';
import { drawFighter, RIG_GROUND, RIG_SIZE, TRANSFORM_POSES } from './rig';
import { lerpV, type Joints, type V } from './rigMath';
import { bodyContext, canvasTex, repainted } from './toon';

// ============================================================
//  A fighter transforming: lightning round the body, the old
//  clothes torn to pieces that fly off and are gone before they
//  settle, and the camera of the cutscene. The pieces are cut out of
//  a drawing of the old clothes, so they match whatever was worn.
//  Rules: FighterModel (state 'transform'), numbers: TRANSFORM.
//  The flash, the shake and the smoke are in ImpactView.
// ============================================================

const SPRITE_H = 2.7;                 // the same as FighterView
const UNIT = SPRITE_H / RIG_SIZE;     // metres per rig unit
const CANVAS = 512;
const EARLY = [[0.5, 3], [0.68, 4], [0.84, 6]]; // part of the wind-up → pieces that give way already
const WHOLE = 0.55, FADE = 0.55;       // seconds the pieces fly before they start to fade, and take to be gone (none is left on the floor)
const BOLTS = 9, BOLT_EVERY = 0.055;  // at most, and seconds between one flicker and the next

const smooth = (x: number) => { const k = THREE.MathUtils.clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const between = (a: number, b: number) => a + Math.random() * (b - a);

interface Scrap { mesh: THREE.Mesh; at: V; vel: THREE.Vector3; spin: THREE.Vector3; loose: boolean }

export class TransformView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tex: THREE.CanvasTexture;
  private readonly cloth: THREE.MeshBasicMaterial;
  private readonly bolts: THREE.Sprite[];
  private scraps: Scrap[] = [];
  private readonly model: FighterModel;
  private readonly side = new THREE.Vector3(0, 0, 1); // from the fighter to the camera, as the cutscene starts
  private filming = false;
  private burst = false;
  private age = 0;      // seconds since the clothes flew off
  private boltIn = 0;

  constructor(private body: FighterView, private scene: THREE.Scene, events: EventBus<MatchEvent>) {
    this.model = body.model;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CANVAS;
    this.ctx = bodyContext(canvas);
    this.tex = new THREE.CanvasTexture(canvas);
    this.cloth = repainted(new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.35, transparent: true, side: THREE.DoubleSide }));
    this.bolts = Array.from({ length: BOLTS }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: boltTextures()[i % 4], blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.center.set(0.5, 0); // it comes out of the body
      s.renderOrder = 11; s.visible = false;
      scene.add(s);
      return s;
    });
    events.on('transformStart', (e) => { if (e.fighter === this.model) this.cutOut(); });
    events.on('transform', (e) => { if (e.fighter === this.model) { this.burst = true; this.age = 0; } });
  }

  /** New round. */
  reset() {
    this.clear();
    this.filming = this.burst = false;
    for (const b of this.bolts) b.visible = false;
  }

  private clear() {
    for (const s of this.scraps) { this.scene.remove(s.mesh); s.mesh.geometry.dispose(); }
    this.scraps = [];
  }

  // ---------------- the camera ----------------

  /** Low and closing in while it builds up, thrown back when the clothes go. */
  shot(cam: THREE.Camera): Shot | null {
    const m = this.model;
    if (!m.transforming) { this.filming = false; return null; }
    if (!this.filming) {
      this.filming = true;
      this.side.subVectors(cam.position, m.pos).setY(0).normalize();
    }
    const up = smooth(m.t / TRANSFORM.burstAt), after = (m.t - TRANSFORM.burstAt) / (TRANSFORM.time - TRANSFORM.burstAt), out = 1 - (1 - THREE.MathUtils.clamp(after * 2.2, 0, 1)) ** 3;
    const dist = 5 - 1.9 * up + 1.7 * out, turn = -0.4 + 0.4 * up + 0.25 * smooth(after);
    const dir = this.side.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), m.arena.def.edge === 'walls' ? turn * 0.4 : turn);
    const from = chest(m), room = m.arena.reach(from, from.clone().addScaledVector(dir, dist)); // indoors: on this side of the wall
    const pos = m.pos.clone().addScaledVector(dir, room < 1 ? Math.max(2.6, dist * room - 0.25) : dist);
    pos.y = m.pos.y + 0.75 + 0.35 * out;
    return { pos, look: m.pos.clone().setY(m.pos.y + 1.2), fov: 40, hide: [m.opponent] };
  }

  // ---------------- the clothes ----------------

  /** Draws the clothes as they are now and cuts them up, ready to fly. Arms open, so the hands aren't in front of them. */
  private cutOut() {
    this.clear();
    const { look } = this.model.def, spots: V[] = [];
    drawFighter(this.ctx, TRANSFORM_POSES.cut, look, 1, 0, (_, j) => spots.push(...clothSpots(j, look)));
    this.tex.needsUpdate = true;
    this.burst = false;
    this.cloth.opacity = 1;
    const h = look.height ?? 1;
    for (const p of spots) {
      // rig units on the canvas: shorter people are drawn smaller, down to their feet
      const at = { x: 128 + (p.x - 128) * h, y: RIG_GROUND + (p.y - RIG_GROUND) * h };
      const px = CANVAS / RIG_SIZE, [, , , alpha] = this.ctx.getImageData(Math.round(at.x * px), Math.round(at.y * px), 1, 1).data;
      if (alpha < 200) continue;
      const mesh = new THREE.Mesh(rag(at, between(8, 14) * h), this.cloth);
      mesh.visible = false;
      this.scene.add(mesh);
      this.scraps.push({ mesh, at, vel: new THREE.Vector3(), spin: new THREE.Vector3(), loose: false });
    }
    const sleeve = (s: Scrap) => (Math.abs(s.at.x - 128) > 22 ? 1 : 0); // the first to give way are not from the arms, which aren't open yet
    this.scraps.sort((a, b) => sleeve(a) - sleeve(b) + (Math.random() - 0.5) * 0.9);
  }

  /** One piece comes off, `force` 1 = with everything he's got. */
  private tear(s: Scrap, force: number, cam: THREE.Camera) {
    const { mesh: body } = this.body, facing = this.body.facing;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(body.quaternion), front = cam.position.clone().sub(body.position).setY(0).normalize();
    s.loose = s.mesh.visible = true;
    s.mesh.scale.x = facing;
    s.mesh.position.copy(body.position).addScaledVector(right, (s.at.x - 128) * UNIT * facing).addScaledVector(front, 0.06);
    s.mesh.position.y += (RIG_GROUND - s.at.y) * UNIT;
    s.mesh.rotation.copy(body.rotation);
    const out = ((s.at.x - 128) / 24) * facing + between(-0.8, 0.8);
    s.vel.copy(right).multiplyScalar(out * between(2.5, 5) * force).addScaledVector(front, between(-2.4, 3.2) * force);
    s.vel.y = between(1.5, 6) * (0.5 + 0.5 * force);
    s.spin.set(between(-9, 9), between(-9, 9), between(-9, 9));
  }

  private fly(dt: number, cam: THREE.Camera) {
    if (!this.scraps.length) return;
    const m = this.model;
    if (m.transforming && !this.burst) {
      const k = m.t / TRANSFORM.burstAt, due = EARLY.reduce((n, [at, count]) => n + (k >= at ? count : 0), 0);
      this.scraps.slice(0, due).filter((s) => !s.loose).forEach((s) => this.tear(s, 0.35, cam));
    }
    if (this.burst) {
      for (const s of this.scraps) if (!s.loose) this.tear(s, 1, cam);
      this.age += dt;
      this.cloth.opacity = 1 - THREE.MathUtils.clamp((this.age - WHOLE) / FADE, 0, 1);
      if (this.age > WHOLE + FADE) { this.clear(); return; }
    }
    this.scraps.forEach((s) => {
      if (!s.mesh.visible) return;
      const p = s.mesh.position, drag = Math.exp(-1.5 * dt); // cloth: the air soon stops it, then it flutters down
      s.vel.multiplyScalar(drag); s.vel.y -= 6.5 * dt;
      p.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.spin.x * dt; s.mesh.rotation.y += s.spin.y * dt; s.mesh.rotation.z += s.spin.z * dt;
      if (p.y < m.arena.floorAt(p) + 0.05) s.mesh.visible = false;
    });
  }

  // ---------------- lightning ----------------

  private flicker(dt: number, cam: THREE.Camera) {
    const m = this.model, on = !this.body.hidden && (m.transforming || (m.transformed && CALM.has(m.state)));
    if (!on) { for (const b of this.bolts) b.visible = false; return; }
    this.boltIn -= dt;
    if (this.boltIn > 0 || dt === 0) return;
    this.boltIn = BOLT_EVERY;
    const k = m.transforming ? smooth(m.t / TRANSFORM.burstAt) : 0;
    const count = !m.transforming ? (Math.random() < 0.09 ? 2 : 0) : m.t > TRANSFORM.burstAt ? 5 : Math.round(1 + k * (BOLTS - 1) * between(0.5, 1));
    const toCam = cam.position.clone().sub(m.pos).setY(0).normalize(), right = new THREE.Vector3(toCam.z, 0, -toCam.x), size = this.model.def.look.height ?? 1;
    this.bolts.forEach((b, i) => {
      b.visible = i < count;
      if (!b.visible) return;
      const a = between(0, Math.PI * 2), long = m.transforming ? between(0.6, 0.9 + k * 1.1) : between(0.35, 0.6);
      b.position.copy(m.pos).addScaledVector(toCam, i % 3 ? 0.2 : -0.2).addScaledVector(right, -Math.sin(a) * 0.18);
      b.position.y += (0.95 + Math.cos(a) * 0.45) * size;
      b.scale.set(long * 0.42, long, 1);
      b.material.rotation = a + between(-0.3, 0.3);
      b.material.color.set(i % 2 ? 0xffffff : m.def.aura).lerp(WHITE, 0.35);
    });
  }

  /** Once per rendered frame, after the bodies. */
  update(simDt: number, cam: THREE.Camera, fx: EffectsView) {
    this.fly(simDt, cam);
    this.flicker(simDt, cam);
    const m = this.model;
    if (!m.transforming || simDt === 0 || Math.random() > 0.6) return;
    // sparks of ki rising all round, off the floor
    const a = between(0, Math.PI * 2), r = between(0.5, 1.5), at = m.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.1, Math.sin(a) * r));
    fx.add(TEX.glow, at, m.def.aura, 0.22, 0.06, 0.7, true, new THREE.Vector3(0, between(2.5, 6), 0));
  }
}

const WHITE = new THREE.Color(0xffffff);
/** States in which someone transformed gives off a spark now and then. */
const CALM = new Set(['idle', 'walk', 'fly', 'charge', 'block', 'turn', 'victory']);

/** Places on the body with clothes on them, far enough from skin and shoes for a piece not to have any on it. */
function clothSpots(j: Joints, L: Look): V[] {
  const o = L.outfit, out: V[] = [], long = o?.sleeves === 'long' || !!o?.jacket;
  const along = (a: V, b: V, from: number, to: number, n: number, wide: number) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    for (let i = 0; i < n; i++) {
      const p = lerpV(a, b, from + ((to - from) * (i + 0.5)) / n), w = i % 2 ? wide : -wide;
      out.push({ x: p.x - (dy / len) * w, y: p.y + (dx / len) * w });
    }
  };
  if (!L.shirtless) for (const wide of [3, 11]) along(j.shoulder, j.hip, 0.3, 1, 9, wide * L.bulk);
  for (const [elbow, hand] of [[j.elbowF, j.handF], [j.elbowB, j.handB]]) {
    if (!L.shirtless && o?.sleeves !== 'none') along(j.shoulder, elbow, 0.1, long ? 1 : 0.2, long ? 4 : 2, 3);
    if (long) along(elbow, hand, 0, 0.4, 3, 3);
  }
  for (const [knee, foot] of [[j.kneeF, j.footF], [j.kneeB, j.footB]]) {
    along(j.hip, knee, 0.1, 1, 5, 4);
    if (!o?.shorts && L.legs === 'pants') along(knee, foot, 0, 0.6, 4, 3);
  }
  return out;
}

/** A piece torn round `at` (rig units on the canvas), about `r` across, with that part of the drawing on it. */
function rag(at: V, r: number): THREE.BufferGeometry {
  const n = 7, pos = [0, 0, 0], uv = [at.x / RIG_SIZE, 1 - at.y / RIG_SIZE], index: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + between(-0.3, 0.3)) / n) * Math.PI * 2, d = r * (i % 2 ? between(0.45, 0.7) : between(0.85, 1.2)), x = Math.cos(a) * d, y = Math.sin(a) * d;
    pos.push(x * UNIT, -y * UNIT, 0);
    uv.push((at.x + x) / RIG_SIZE, 1 - (at.y + y) / RIG_SIZE);
    index.push(0, i + 1, ((i + 1) % n) + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

let boltMaps: THREE.Texture[] | null = null;
/** Four bolts of lightning, going up from the middle of the bottom edge. */
const boltTextures = () => boltMaps ??= [0, 1, 2, 3].map(() => canvasTex(108, 256, (c) => {
  const line = (x: number, y: number, dx: number, steps: number): V[] => {
    const pts = [{ x, y }], dy = (y - 10) / steps;
    for (let i = 1; i <= steps; i++) pts.push({ x: THREE.MathUtils.clamp(x + dx * i + between(-17, 17), 14, 94), y: y - dy * i });
    return pts;
  };
  const main = line(54, 254, 0, 8), fork = line(main[3].x, main[3].y, Math.random() < 0.5 ? 7 : -7, 5).slice(0, 4);
  c.lineCap = c.lineJoin = 'round';
  for (const [w, color] of [[15, '#ffffff22'], [8, '#ffffff66'], [3.5, '#ffffff']] as const) {
    c.strokeStyle = color;
    for (const [i, pts] of [main, fork].entries()) {
      c.lineWidth = w * (i ? 0.6 : 1);
      c.beginPath(); pts.forEach((p) => c.lineTo(p.x, p.y)); c.stroke();
    }
  }
}));

/** The clothes giving way: tears with light coming through them, over the body (rig units). `k` 0..1: how far it has got. */
export function drawTears(ctx: CanvasRenderingContext2D, j: Joints, k: number, aura: string) {
  if (k <= 0) return;
  const parts: [V, V, number][] = [[j.shoulder, j.hip, 13], [j.hip, j.kneeF, 9], [j.shoulder, j.elbowF, 7], [j.kneeF, j.footF, 7], [j.hip, j.kneeB, 9]];
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop'; // only on the body
  ctx.lineCap = ctx.lineJoin = 'round';
  parts.forEach(([a, b, wide], p) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, n = { x: -dy / len, y: dx / len };
    for (let i = 0; i < 4; i++) {
      const open = THREE.MathUtils.clamp(k * 2.2 - ((i * 7 + p * 3) % 10) / 8, 0, 1); // one after another
      if (open <= 0) continue;
      const c = lerpV(a, b, 0.24 + i * 0.2), half = wide * open;
      ctx.beginPath();
      for (let s = -2; s <= 2; s++) {
        const along = (s % 2 ? 3 : -2) + s * (i % 2 ? 2 : -2);
        ctx.lineTo(c.x + n.x * half * (s / 2) + (dx / len) * along, c.y + n.y * half * (s / 2) + (dy / len) * along);
      }
      ctx.lineWidth = 5 * open; ctx.strokeStyle = aura; ctx.stroke();
      ctx.lineWidth = 2.2 * open; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
  });
  ctx.restore();
}
