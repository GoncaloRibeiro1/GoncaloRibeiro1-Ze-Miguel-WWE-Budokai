import * as THREE from 'three';
import { RING } from '../../data/config';
import type { Look } from '../../data/characters';
import type { FighterModel } from '../../model/FighterModel';
import type { ToastSpecial } from '../../model/specials/ToastSpecial';
import { unit } from '../bodyShapes';
import type { Shot } from '../FightCamera';
import type { Limb, Pose } from '../rig';
import { add, mul, OUTLINE, v, type Joints } from '../rigMath';
import { setAxes } from './axes';
import { Bar } from './bar';
import { drawBarScene } from './barScene';
import { CUP_H, drawCup, drawShot, SHOT_H, type Drink } from './drinks';
import { FrontStage } from './FrontStage';
import { RaceBoard, type Racer } from './raceBoard';
import type { Guest, SpecialView } from './SpecialView';

const SHOULDER = 1.45;                // metres up on a full-size fighter: the short ones get a crate to reach it
const CUP = 0.4, SHOT = 0.44;         // size in their hands (rig units per drawing unit)
const SHOT_DOWN = 0.86;               // part of the toast after which they swap the shot for the cup

const clamp = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const deg = THREE.MathUtils.radToDeg, rad = THREE.MathUtils.degToRad;

/** Near arm with the hand at (x, y) from the shoulder (rig units, x forward, y down), elbow low. */
function reach(lean: number, x: number, y: number): Limb {
  const U = 31, F = 29, px = x + 5.6 * Math.cos(rad(lean)), py = y + 8.6 * Math.sin(rad(lean)); // the detailed bodies draw this arm a little further back
  const d = THREE.MathUtils.clamp(Math.hypot(px, py), 6, U + F - 0.5);
  const upper = deg(Math.atan2(px, py)) - deg(Math.acos(THREE.MathUtils.clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1)));
  const elbow = deg(Math.acos(THREE.MathUtils.clamp((U * U + F * F - d * d) / (2 * U * F), -1, 1)));
  return [upper - lean, 180 - elbow];
}

/** What one of them is doing: the body, and the glass in the near hand (`tilt` in degrees, towards the face). */
interface Act { pose: Pose; glass: 'shot' | 'cup'; level: number; tilt: number }

const act = (glass: Act['glass'], level: number, tilt: number, lean: number, head: number, hand: [number, number]): Act => ({
  glass, level, tilt, pose: { lean, head, armF: reach(lean, ...hand), armB: [30, 62], legF: [12, -14], legB: [-12, -8], rot: 0 },
});

/** Glass at the mouth: `k` 0 = first sip .. 1 = head right back, glass empty. */
function drinking(glass: Act['glass'], k: number, level: number, wobble = 0): Act {
  const lean = -4 - 12 * k + wobble, head = -4 - 20 * k, tilt = 38 + 74 * k, a = rad(lean + head), half = glass === 'cup' ? (CUP_H * CUP) / 2 : (SHOT_H * SHOT) / 2;
  const mouth = [21 * Math.cos(a) + 18 * Math.sin(a), 21 * Math.sin(a) - 18 * Math.cos(a)];
  return act(glass, level, tilt, lean, head, [mouth[0] + half * Math.sin(rad(tilt)), mouth[1] + half * Math.cos(rad(tilt))]);
}

/** Leo's bar: he pours (front cutscene), then both of them drink at it, seen from the side. */
export class ToastSpecialView implements SpecialView {
  private front: FrontStage;
  private bar: Bar;
  private board: RaceBoard;
  private drinks: [Drink, Drink] = ['vodka', 'beer'];
  private toOpp = new THREE.Vector3(1, 0, 0);
  private toHim = new THREE.Vector3(-1, 0, 0);
  private side = new THREE.Vector3(0, 0, 1);
  private filming = false;
  private shown = [0, 0];       // how much each has drunk, catching up smoothly with the presses
  private pressT = 0;
  private clock = 0;

  constructor(private model: FighterModel, private special: ToastSpecial, scene: THREE.Scene) {
    this.front = new FrontStage(model, scene);
    this.bar = new Bar(scene);
    this.board = new RaceBoard(scene);
  }

  private get together() { return this.model.cinematic && this.special.t >= this.special.toastAt; }
  /** Children (and the dog) drink juice, and then so does the other one. */
  private pick() { this.drinks = this.model.def.juice || this.model.opponent.def.juice ? ['juice', 'juice'] : ['vodka', 'beer']; }

  // ---------------- what they do ----------------

  private act(i: number): Act {
    const { special: s, clock } = this, { t } = s, u = (t - s.toastAt) / s.def.toastTime;
    const hold = (glass: Act['glass'], shake = 0) => act(glass, 1, 0, 4, 0, [33, 6 + Math.sin(clock * 34 + i) * shake]);
    if (u < 0.2) return hold('shot');
    if (u < 0.45) return act('shot', 1, -10, 14, -8, [55, -16]);                   // cheers
    if (u < SHOT_DOWN) { const k = smooth((u - 0.48) / 0.2); return drinking('shot', k, 1 - k); }
    if (t < s.raceAt) return hold('cup', t > s.readyAt ? 0.9 : 0);
    if (t < s.raceEnd) { const k = this.shown[i]; return drinking('cup', k * 0.9 + 0.05 * Math.sin(clock * 30 + i * 2), 1 - k, Math.sin(clock * 9 + i) * 1.5); }
    if (!s.winner) return hold('cup');
    if ((s.winner === this.model) === (i === 0)) return act('cup', 0, 180, -6, -8, [12, -58 + Math.sin(clock * 11) * 2]); // upside down over the head: not a drop left
    const sway = Math.sin(clock * 5);
    return act('cup', 1 - this.shown[i], -12, 6 + sway * 12, 18 + sway * 8, [26, 34]);
  }

  private glassIn(i: number, L: Look) {
    return (ctx: CanvasRenderingContext2D, j: Joints) => {
      const a = this.act(i), up = unit(j.hip, j.shoulder), cup = a.glass === 'cup', k = cup ? CUP : SHOT, h = cup ? CUP_H : SHOT_H;
      const hand = add(j.handF, mul(v(-up.y, up.x), L.outfit || L.gear || L.fur ? -10 * L.bulk * 0.86 : 0)); // where the detailed bodies draw it
      ctx.save();
      ctx.translate(hand.x, hand.y); ctx.rotate(rad(-a.tilt)); ctx.scale(k, k);
      ctx.save(); ctx.translate(0, h / 2);
      if (cup) drawCup(ctx, a.level, this.drinks[1]); else drawShot(ctx, a.level, this.drinks[0]);
      ctx.restore();
      ctx.lineCap = 'round';
      for (const [w, color] of [[16, OUTLINE], [10, L.skin]] as const) { // fingers round it
        ctx.lineWidth = w; ctx.strokeStyle = color;
        for (const y of cup ? [-4, 7, 18] : [-2, 9]) { ctx.beginPath(); ctx.moveTo(-15, y); ctx.lineTo(4, y); ctx.stroke(); }
      }
      ctx.restore();
    };
  }

  /** Where each stands at the bar. Children stand closer, and on a crate if the other one is much taller. */
  private feet(i: number) {
    const { model: m } = this, sizes = [m, m.opponent].map((f) => f.def.look.height ?? 1), size = sizes[i];
    const lift = (Math.max(...sizes) - size) * SHOULDER;
    return m.pos.clone().lerp(m.opponent.pos, 0.5).addScaledVector(this.toOpp, (i ? 1 : -1) * (0.3 + 0.45 * size)).setY(RING.matY + (lift > 0.1 ? lift : 0));
  }

  pose() { return this.act(0).pose; }
  aura() { return 0; }
  stage() { return this.together ? { pos: this.feet(0), facing: this.toOpp } : null; }
  prop(ctx: CanvasRenderingContext2D, j: Joints) { if (this.together) this.glassIn(0, this.model.def.look)(ctx, j); }
  guest(): Guest | null {
    return this.together ? { pose: this.act(1).pose, prop: this.glassIn(1, this.model.opponent.def.look), stage: { pos: this.feet(1), facing: this.toHim } } : null;
  }

  // ---------------- cutscene camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this, alone = m.cinematic && !this.together;
    const front = this.front.shot(cam, s.t / s.toastAt, alone);
    if (front) { // the whole bar first, then closer to see him pour
      const k = smooth((s.t - s.def.fetchTime * 0.8) / 0.7), y = m.pos.y + (1.2 + 0.13 * k) * this.front.size;
      front.pos.setY(y); front.look.setY(y);
      return { ...front, fov: 46 - 7 * k };
    }
    if (!this.together) { this.filming = false; return null; }
    if (!this.filming) {
      this.filming = true;
      setAxes(this.toOpp, this.side, m.pos, m.opponent.pos, cam);
      this.toHim.copy(this.toOpp).negate();
    }
    const mid = m.pos.clone().lerp(m.opponent.pos, 0.5), near = s.t < s.readyAt ? 0.9 * smooth((s.t - s.toastAt) / 0.5) : 0.35 * clamp((s.t - s.raceAt) / 5);
    const y = RING.matY + (s.t < s.readyAt ? 1.4 : 1.74);
    return { pos: mid.clone().addScaledVector(this.side, (s.t < s.readyAt ? 4.5 : 4.8) - near).setY(y + 0.12), look: mid.setY(y), fov: 40, hide: [] };
  }

  // ---------------- every frame ----------------

  update(dt: number, simDt: number, cam: THREE.Camera) {
    const { special: s, model: m, bar, board } = this, opp = m.opponent;
    this.clock += simDt;
    if (this.front.update(cam, m.cinematic && !this.together)) { this.pick(); drawBarScene(this.front.ctx, m.def.look, s, this.drinks); }
    if (!this.together) { bar.hide(); board.hide(); this.shown.fill(0); return; }

    const mid = m.pos.clone().lerp(opp.pos, 0.5).setY(RING.matY);
    bar.show(mid, this.side, [this.feet(0), this.feet(1)], s.t < s.toastAt + SHOT_DOWN * s.def.toastTime, this.drinks);
    this.shown.forEach((x, i) => { this.shown[i] += (Math.min(1, s.gulps[i] / s.def.presses) - x) * (1 - Math.exp(-16 * dt)); });
    if (s.t < s.readyAt) { board.hide(); return; }

    const leftIsHim = this.toOpp.dot(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion)) > 0;
    const racers = [m, opp].map((f, i): Racer => ({ name: f.def.name, done: this.shown[i], color: this.drinks[1] === 'beer' ? '#f0a81e' : '#ff8a1f' })) as [Racer, Racer];
    if (!leftIsHim) racers.reverse();
    this.pressT += dt;
    const title = s.t < s.raceAt ? 'PENÁLTI! PREPARAR...' : s.racing ? 'BEBE! BEBE! BEBE!' : s.winner ? `${s.winner.def.name} GANHOU!` : 'EMPATE!';
    board.show(cam, title, s.raceEnd < Infinity ? null : racers, s.t < s.raceAt ? 0 : s.racing ? (Math.sin(this.pressT * 38) + 1) / 2 : null);
  }
}
