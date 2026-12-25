import * as THREE from 'three';
import type { FighterModel } from '../../model/FighterModel';
import type { DunkSpecial } from '../../model/specials/DunkSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { DUNK_POSES, lerpPose, POSES, RAID_POSES, RIG_GROUND, RIG_SIZE, type Pose } from '../rig';
import type { Joints } from '../rigMath';
import { setAxes } from './axes';
import { BALL_R, createBall, Hoop, RIM } from './basketball';
import type { Guest, SpecialView } from './SpecialView';

const UNIT = 2.7 / RIG_SIZE;  // metres per rig unit (FighterView's billboard)
const FALL_FROM = 5;          // metres: the ball at the start
const TO_HAND = 0.28;         // seconds from the bounce to his hand
const HOOP_FROM = 9;
const APEX = 1.95;            // metres under his feet at the top of the jump: well over their head
const APEX_INDOORS = 1.6;     // …and under a ceiling
const HOP_STEPS = 2;          // strides per dribble
const BALL_OUT = 0.95;        // seconds the ball bounces away after it hit them
const HOOP_LEAVES = 0.35;     // seconds: back up where it came from, once he has landed
const CUT_BACK = 0.6;         // the last seconds: the camera drifts to where the fight goes on

const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const mix = THREE.MathUtils.lerp;

/** Tiago, the ball and the hoop. */
export class DunkSpecialView implements SpecialView {
  private readonly ball: THREE.Mesh;
  private readonly hoop: Hoop;
  private filming = false;
  private clock = 0;
  private puffT = 0;
  private slammed = false;
  /** From him to the opponent; towards the camera; and the camera's own right (what the drawings are flat against). */
  private readonly dir = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3(0, 0, 1);
  private readonly right = new THREE.Vector3(1, 0, 0);
  /** His front hand, from his feet: metres forward and up. */
  private readonly hand = new THREE.Vector2(0.3, 1.6);

  constructor(private model: FighterModel, private special: DunkSpecial, scene: THREE.Scene) {
    this.ball = createBall(scene);
    this.hoop = new Hoop(scene, special.def.hoopBehind);
  }

  reset() { this.filming = false; this.ball.visible = this.hoop.group.visible = false; }

  private get indoors() { return this.model.arena.def.edge === 'walls'; }
  private get them() { return this.model.opponent.pos; }

  // ---------------- Tiago ----------------

  pose(): Pose {
    const { special: s } = this, { t } = s, P = DUNK_POSES;
    if (t < s.runAt) return t < s.def.bounceAt + TO_HAND * 0.6 ? P.catch : P.spin;
    if (t < s.leapAt) return lerpPose(P.runA, P.runB, (Math.sin(this.dribble * HOP_STEPS * Math.PI) + 1) / 2);
    if (t < s.dunkAt) return s.dunkAt - t < 0.14 ? P.slam : P.soar;
    if (t < s.letGoAt) return lerpPose(P.hang, P.hang2, (1 - Math.cos((t - s.dunkAt) * 7)) / 2);
    if (t < s.landAt) return POSES.jump;
    return t < s.landAt + 0.22 ? RAID_POSES.landed : lerpPose(POSES.victory, POSES.idle, smooth((t - s.duration + 0.15) / 0.15));
  }

  /** Nothing drawn: only where his hand is, for the ball. */
  prop(_ctx: CanvasRenderingContext2D, { handF }: Joints) {
    const k = UNIT * (this.model.def.look.height ?? 1);
    this.hand.set((handF.x - RIG_SIZE / 2) * k, (RIG_GROUND - handF.y) * k);
  }

  aura() { return 0; } // it would stay on the floor: the ball is what burns

  /** How many bounces of the run are behind him. */
  private get dribble() { const { special: s } = this; return clamp01((s.t - s.runAt) / s.def.runTime) * s.def.dribbles; }

  /** Where he takes off. */
  private get takeOff() { return this.them.clone().addScaledVector(this.dir, -1.9); }

  /** His feet. */
  private bodyAt(): THREE.Vector3 {
    const { special: s, them } = this, { t } = s;
    if (t < s.leapAt) {
      const k = clamp01((t - s.runAt) / s.def.runTime), at = s.runFrom.clone().lerp(this.takeOff, k * k * 0.35 + k * 0.65);
      at.y = this.model.arena.floorAt(at) + (k > 0 ? Math.abs(Math.sin(this.dribble * HOP_STEPS * Math.PI)) * 0.08 : 0);
      return at;
    }
    // hanging from the ring by his hand: the body goes wherever that leaves it
    const hung = this.ring().addScaledVector(this.dir, -RIM.r * 0.6 - this.hand.x).addScaledVector(this.side, RIM.r * 0.95); // on the camera's side of it: the net mustn't hide him
    hung.y -= this.hand.y;
    if (t < s.dunkAt) {
      const k = (t - s.leapAt) / s.def.flyTime, at = this.takeOff.lerp(them.clone().addScaledVector(this.dir, -0.55), 1 - (1 - k) ** 1.7);
      const rise = 1 - (1 - clamp01(k / 0.62)) ** 2.4; // up fast, and there he stays for a while
      at.y = mix(this.takeOff.y, them.y + (this.indoors ? APEX_INDOORS : APEX), rise) + Math.sin(clamp01((k - 0.55) / 0.35) * Math.PI) * 0.1;
      return at.lerp(hung, clamp01((t - s.dunkAt + 0.14) / 0.14) ** 2);
    }
    if (t < s.letGoAt) return hung;
    const k = clamp01((t - s.letGoAt) / s.def.dropTime), at = hung.lerp(this.model.pos, k);
    at.y = mix(them.y + RIM.y - this.hand.y, this.model.pos.y, k * k);
    return at;
  }

  stage() { return this.filming ? { pos: this.bodyAt(), facing: this.dir } : null; }

  // ---------------- the opponent ----------------

  guest(): Guest | null {
    const { special: s, model: m } = this, { t } = s, P = DUNK_POSES;
    if (!m.cinematic || !this.filming || t >= s.hitAt) return null; // flat on the floor: drawn as usual
    const behind = t > s.hoopAt + 0.12 && t < s.runAt - 0.05; // round to see what fell
    let pose = lerpPose(POSES.idle, POSES.idle2, (Math.sin(this.clock * 3.2) + 1) / 2);
    if (t >= s.hoopAt) pose = t < s.hoopAt + 0.4 ? P.startle : P.lookUp;
    if (t >= s.runAt) pose = P.startle;
    if (t >= s.leapAt) pose = lerpPose(P.lookUp, P.cower, smooth((t - s.leapAt - s.def.flyTime * 0.6) / 0.25));
    return { pose, stage: { pos: this.them, facing: behind ? this.dir : this.dir.clone().negate() } };
  }

  // ---------------- the ball ----------------

  private ring() { return this.them.clone().addScaledVector(this.dir, RIM.x).addScaledVector(UP, RIM.y); }

  private handAt(body: THREE.Vector3) {
    const facing = this.right.dot(this.dir) >= 0 ? 1 : -1;
    return body.clone().addScaledVector(this.right, this.hand.x * facing).addScaledVector(UP, this.hand.y).addScaledVector(this.side, 0.1);
  }

  /** Null = not there. */
  private ballAt(): THREE.Vector3 | null {
    const { special: s, them } = this, { t } = s, { bounceAt } = s.def;
    if (t < s.dunkAt) {
      const body = this.bodyAt(), hand = this.handAt(body);
      if (t < s.runAt) {
        const top = hand.clone().addScaledVector(UP, BALL_R + 0.05);
        const floor = body.clone().addScaledVector(this.dir, 0.55).addScaledVector(this.side, 0.1).addScaledVector(UP, BALL_R);
        if (t < bounceAt) return floor.addScaledVector(UP, FALL_FROM * (1 - (t / bounceAt) ** 2));
        const k = clamp01((t - bounceAt) / TO_HAND);
        const at = floor.lerp(top, k); at.y += Math.sin(k * Math.PI) * 0.55;
        return at;
      }
      if (t < s.leapAt) { // from his hand to the floor and back
        const at = hand.clone().addScaledVector(this.dir, 0.12), low = this.model.arena.floorAt(at) + BALL_R;
        at.y = mix(low, hand.y - BALL_R * 0.6, Math.abs(Math.cos(this.dribble * Math.PI)));
        return at;
      }
      const at = hand.addScaledVector(UP, BALL_R * 0.7);
      return at.lerp(this.ring().addScaledVector(UP, 0.25), clamp01((t - s.dunkAt + 0.1) / 0.1) ** 2);
    }
    if (t < s.hitAt) return this.ring().lerp(them.clone().addScaledVector(UP, 1.7), (t - s.dunkAt) / s.def.ballDropTime);
    // off their head, over to the camera's side
    const k = (t - s.hitAt) / BALL_OUT;
    if (k >= 1) return null;
    const at = them.clone().addScaledVector(this.side, 0.3 + k * 1.7).addScaledVector(this.dir, -k * 1.5);
    const y = k < 0.6 ? mix(1.7, 0, k / 0.6) + Math.sin((k / 0.6) * Math.PI) * 1.1 : Math.sin(((k - 0.6) / 0.4) * Math.PI) * 0.6;
    at.y = this.model.arena.floorAt(at) + BALL_R + y;
    return at;
  }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m, them } = this, { t } = s;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) {
      this.filming = true;
      this.slammed = false;
      setAxes(this.dir, this.side, s.runFrom, them, cam);
    }
    const from = (at: THREE.Vector3, side: number, along: number, y: number) =>
      at.clone().addScaledVector(this.side, side).addScaledVector(this.dir, along).setY(at.y + y);

    if (t < s.def.ballTime) { // him and the ball
      const k = smooth(t / s.def.ballTime);
      return { pos: from(s.runFrom, 4.7 - 0.7 * k, 1.1, this.indoors ? 2.7 : 1.25), look: from(s.runFrom, 0, 0.2, 1.2), fov: 40, hide: [m.opponent] };
    }
    if (t < s.runAt) { // the opponent, and what lands behind them
      const k = smooth((t - s.def.ballTime) / (s.runAt - s.def.ballTime));
      return { pos: from(them, 6.6 - 0.5 * k, -3.4, 1.3), look: from(them, 0, 0.45, 1.95), fov: 46, hide: [m] };
    }
    // indoors from closer and higher: over the furniture, and with no wall in the way
    const wide = this.indoors ? { pos: from(them, 5, -1.9, 2.5), look: from(them, 0, -0.35, 1.8), fov: 58 }
      : { pos: from(them, 6.4, -3.3, 1), look: from(them, 0, -0.35, 2.05), fov: 48 };
    if (t < s.leapAt) { // running along with him, until the hoop comes into the picture
      const body = this.bodyAt(), k = smooth((t - s.runAt) / s.def.runTime);
      body.y = them.y;
      return { pos: from(body, 5, -0.6, this.indoors ? 2.5 : 0.85).lerp(wide.pos, k * k), look: from(body, 0, 0.8, 1.05).lerp(wide.look, k * k), fov: mix(44, wide.fov, k * k), hide: [] };
    }
    // the jump from below, closing in while he's up there; then back to where the fight goes on
    const near = smooth((t - s.leapAt) / s.def.flyTime) * (1 - smooth((t - s.dunkAt) / 0.25)), back = smooth((t - s.duration + CUT_BACK) / CUT_BACK);
    wide.pos.addScaledVector(this.side, -1.3 * near).addScaledVector(this.dir, 0.4 * near);
    wide.look.addScaledVector(UP, 0.25 * near);
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(8).add(cam.position);
    return { pos: wide.pos.lerp(cam.position, back), look: wide.look.lerp(ahead, back), fov: mix(wide.fov, (cam as THREE.PerspectiveCamera).fov, back), hide: [] };
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, ball } = this, { t } = s;
    this.clock += simDt;
    if (!m.cinematic || !this.filming) { ball.visible = this.hoop.group.visible = false; return; }
    this.right.set(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize();

    this.placeHoop();
    const at = t >= s.def.ballTime && t < s.runAt ? null : this.ballAt(); // he's out of the picture
    ball.visible = !!at;
    if (at) {
      ball.position.copy(at);
      const spin = t < s.runAt ? this.clock * 16 : t < s.leapAt ? 0 : t < s.dunkAt ? 0.6 : this.clock * 9;
      ball.rotation.set(t < s.runAt ? 0.35 : 0, spin, t >= s.runAt && t < s.leapAt ? -this.clock * 7 : 0);
    }

    // on fire from take-off to the floor
    this.puffT += simDt;
    if (at && t >= s.leapAt && t < s.hitAt && this.puffT > 0.022) {
      this.puffT = 0;
      const tail = at.clone().addScaledVector(this.side, -0.12);
      const drift = () => new THREE.Vector3((Math.random() - 0.5) * 1.2, 1 + Math.random() * 1.4, (Math.random() - 0.5) * 1.2).addScaledVector(this.dir, -1.2);
      fx.add(TEX.glow, tail, 0xff5a1a, 0.95, 0.15, 0.38, true, drift());
      fx.add(TEX.glow, tail, 0xffc040, 0.6, 0.1, 0.26, true, drift());
    }
    if (!this.slammed && t >= s.dunkAt) {
      this.slammed = true;
      const ring = this.ring();
      fx.spark(ring, 0xffa020, 2.6);
      fx.shock(ring, 0xffe27a, 1.5);
    }
  }

  private placeHoop() {
    const { special: s, hoop, them } = this, { t } = s;
    if (t < s.def.ballTime) { hoop.group.visible = false; return; }
    const fall = clamp01((t - s.def.ballTime) / s.def.hoopFallTime), leave = clamp01((t - s.landAt) / HOOP_LEAVES);
    const rattle = (since: number, size: number) => (since < 0 ? 0 : Math.sin(since * 26) * size * Math.exp(-since * 5));
    // his weight pulls it over while he hangs there
    const pull = smooth((t - s.dunkAt) / 0.06) * (1 - smooth((t - s.letGoAt) / 0.12));
    const bend = rattle(t - s.hoopAt, 0.05) + rattle(t - s.dunkAt, 0.05) + rattle(t - s.letGoAt, 0.04) + pull * 0.05;
    hoop.place(them, this.dir, HOOP_FROM * (1 - fall * fall) + HOOP_FROM * leave * leave, bend, Math.max(0, 1 - Math.abs(t - s.hitAt) / 0.16));
    if (leave >= 1) hoop.group.visible = false;
  }
}
