import * as THREE from 'three';
import type { FighterModel } from '../../model/FighterModel';
import type { PenaltySpecial } from '../../model/specials/PenaltySpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { FOOT_POSES } from '../football/footPoses';
import { lerpPose, PENALTY_POSES, POSES, RIG_GROUND, RIG_SIZE, type Pose } from '../rig';
import { add, lerpV, mul, v, type Joints } from '../rigMath';
import { setAxes } from './axes';
import { BALL_R, createFootball, drawGlove, drawHeldBall, PenaltyGoal } from './penaltyGoal';
import type { Guest, SpecialView } from './SpecialView';

const UNIT = 2.7 / RIG_SIZE;  // metres per rig unit (FighterView's billboard)
const GOAL_FROM = 9;          // metres it falls
const GOAL_LEAVES = 0.4;      // seconds: back up where it came from, at the very end
const BULGE = 0.55;           // metres the net gives before it rips
const STRIDES = 5;            // of the run-up
const KICK_REACH = 0.42;      // metres from his feet to the ball when he hits it
const CATCH_Y = 1.15;         // metres up, where they catch it
const BALL_OUT = 0.9;         // seconds the ball rolls away after they hit the floor
const CUT_BACK = 0.7;         // the last seconds: the camera drifts to where the fight goes on

const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const mix = THREE.MathUtils.lerp;

/** Dinis's penalty: him, the ball, the goal and whoever is in it. */
export class PenaltySpecialView implements SpecialView {
  private readonly ball: THREE.Mesh;
  private readonly goal: PenaltyGoal;
  private readonly spot: THREE.Mesh;
  private readonly skids: THREE.Mesh[];
  private filming = false;
  private clock = 0;
  private puffT = 0;
  /** Towards the camera; and the camera's own right (what the drawings are flat against). */
  private readonly side = new THREE.Vector3(0, 0, 1);
  private readonly right = new THREE.Vector3(1, 0, 0);
  /** Between his hands, and between the keeper's: metres in front of the feet, and up. */
  private readonly hands = new THREE.Vector2(0.4, 1);
  private readonly held = new THREE.Vector2(0.5, 1.1);

  constructor(private model: FighterModel, private special: PenaltySpecial, scene: THREE.Scene) {
    this.ball = createFootball(scene);
    this.goal = new PenaltyGoal(scene, special.def.goalWidth, special.def.goalDepth);
    const paint = (g: THREE.BufferGeometry, color: number, opacity: number) => {
      const m = new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      m.renderOrder = 1; // on the floor, under the shadows
      m.visible = false;
      scene.add(m);
      return m;
    };
    this.spot = paint(new THREE.CircleGeometry(0.15, 24), 0xffffff, 0.95);
    this.skids = [0, 1].map(() => paint(new THREE.PlaneGeometry(1, 0.11), 0x15121a, 0.5));
  }

  reset() { this.filming = false; this.hideAll(); }

  private hideAll() {
    this.goal.hide();
    for (const m of [this.ball, this.spot, ...this.skids]) m.visible = false;
  }

  private get indoors() { return this.model.arena.def.edge === 'walls'; }
  private get way() { return this.special.way; }
  private along(from: THREE.Vector3, d: number) {
    const at = from.clone().addScaledVector(this.way, d);
    at.y = this.model.arena.floorAt(at);
    return at;
  }

  // ---------------- Dinis ----------------

  pose(): Pose {
    const { special: s } = this, { t } = s, P = PENALTY_POSES, F = FOOT_POSES;
    if (t < s.def.placeTime) {
      const k = t / s.def.placeTime;
      return k < 0.55 ? lerpPose(P.hold, P.put, smooth((k - 0.15) / 0.35)) : lerpPose(P.put, P.breathe, smooth((k - 0.65) / 0.25));
    }
    const breath = (Math.sin(this.clock * 5) + 1) / 2;
    if (t < s.runAt) return lerpPose(P.breathe, P.breathe2, breath);
    if (t < s.kickAt - 0.14) return this.stride((t - s.runAt) / s.def.runTime);
    if (t < s.kickAt) return F.back;
    if (t < s.kickAt + 0.5) return F.kick;
    if (t < s.netAt) return lerpPose(P.watch, P.breathe2, breath * 0.3);
    if (t < s.hitAt) return this.stride((t - s.netAt) / (s.hitAt - s.netAt));
    return lerpPose(lerpPose(P.cheer, P.cheer2, (Math.sin(this.clock * 11) + 1) / 2), POSES.idle, smooth((t - s.duration + 0.15) / 0.15));
  }

  private stride(k: number) { return lerpPose(FOOT_POSES.runA, FOOT_POSES.runB, (Math.sin(k * STRIDES * Math.PI) + 1) / 2); }

  /** Nothing drawn: only where his hands are, for the ball. */
  prop(_ctx: CanvasRenderingContext2D, j: Joints) { this.measure(j, this.model, this.hands); }

  private measure({ handF, handB }: Joints, f: FighterModel, out: THREE.Vector2) {
    const k = UNIT * (f.def.look.height ?? 1);
    out.set(((handF.x + handB.x) / 2 - RIG_SIZE / 2) * k, (RIG_GROUND - (handF.y + handB.y) / 2) * k);
  }

  aura() { return 0; } // it would stay where the model is: the ball is what burns

  /** His feet. */
  private bodyAt(): THREE.Vector3 {
    const { special: s } = this, { t } = s;
    if (t < s.def.placeTime) return this.along(s.spot, -0.5);
    const kick = this.along(s.spot, -KICK_REACH);
    if (t < s.kickAt) {
      const k = clamp01((t - s.runAt) / s.def.runTime), at = s.runFrom.clone().lerp(kick, k * k * 0.4 + k * 0.6);
      at.y = this.model.arena.floorAt(at) + (k > 0 ? Math.abs(Math.sin(k * STRIDES * Math.PI)) * 0.07 : 0);
      return at;
    }
    // the shot carries him a step further; then he runs after it to see
    const at = this.along(s.spot, -KICK_REACH + 0.4 * smooth((t - s.kickAt) / 0.3));
    at.lerp(this.model.pos, smooth((t - s.netAt) / (s.hitAt - s.netAt)));
    at.y = this.model.arena.floorAt(at);
    if (t >= s.hitAt) at.y += Math.abs(Math.sin((t - s.hitAt) * 8)) * 0.28 * (1 - smooth((t - s.duration + 0.3) / 0.2)); // jumping for joy
    return at;
  }

  stage() { return this.filming ? { pos: this.bodyAt(), facing: this.way } : null; }

  // ---------------- the opponent, in goal ----------------

  /** Their feet. */
  private keeperAt(): THREE.Vector3 {
    const { special: s } = this, { t } = s, net = s.def.goalDepth;
    if (t < s.saveAt) return this.along(s.keeper, 0);
    const line = s.keeper.distanceTo(s.goal);
    if (t < s.netAt) { // the ball pushes and pushes: fast, slower as they dig their heels in, never stopping
      const k = (t - s.saveAt) / s.def.slideTime;
      return this.along(s.keeper, (line + net - 0.15) * (0.65 * k + 0.35 * (1 - (1 - k) ** 2)));
    }
    if (t < s.ripAt) return this.along(s.goal, net - 0.15 + this.push * BULGE);
    const k = clamp01((t - s.ripAt) / s.def.fallTime), at = this.along(s.goal, net - 0.15 + BULGE).lerp(s.landing, k);
    at.y += Math.sin(k * Math.PI) * 0.35 + (1 - k) * 0.3 * smooth(k / 0.3);
    return at;
  }

  /** How far they have pushed the net out: 0..1. */
  private get push() { const { special: s } = this; return 1 - (1 - clamp01((s.t - s.netAt) / s.def.netTime)) ** 2; }

  private get holding() { const { special: s } = this; return s.t >= s.saveAt && s.t < s.hitAt; }

  guest(): Guest | null {
    const { special: s, model: m } = this, { t } = s, P = PENALTY_POSES;
    if (!m.cinematic || !this.filming) return null;
    const shake = (Math.sin(this.clock * 55) + 1) / 2;
    let pose = lerpPose(POSES.idle, POSES.idle2, (Math.sin(this.clock * 3.2) + 1) / 2);
    if (t >= s.goalAt) pose = lerpPose(P.keeper, P.keeper2, (Math.sin(this.clock * 9) + 1) / 2);
    if (t >= s.goalAt && t < s.goalAt + 0.45) pose = P.startle;
    if (t >= s.kickAt + s.def.flyTime * 0.3) pose = P.save;
    if (t >= s.saveAt) pose = lerpPose(P.save, P.save2, shake);
    if (t >= s.netAt) pose = lerpPose(P.net, P.net2, shake);
    if (t >= s.ripAt) pose = P.through;
    if (t >= s.hitAt) pose = POSES.down;
    const behind = t > s.goalAt + 0.1 && t < s.goalAt + 0.6; // round to see what fell
    return {
      pose,
      prop: (ctx, j) => {
        this.measure(j, m.opponent, this.held);
        if (t < s.goalAt + 0.6) return;
        const small = m.opponent.def.look.height ?? 1;
        drawGlove(ctx, j.elbowB, j.handB, false);
        if (this.holding) { // just past the hands, or the gloves would cover it
          const mid = lerpV(j.handF, j.handB, 0.5), reach = v(mid.x - j.shoulder.x, mid.y - j.shoulder.y);
          drawHeldBall(ctx, add(mid, mul(reach, 20 / Math.hypot(reach.x, reach.y))), (BALL_R * 1.15) / UNIT / small, -this.clock * 26);
        }
        drawGlove(ctx, j.elbowF, j.handF, true);
      },
      stage: { pos: this.keeperAt(), facing: behind ? this.way : this.way.clone().negate() },
    };
  }

  // ---------------- the ball ----------------

  /** Null = in their arms (drawn with them), or gone. */
  private ballAt(): THREE.Vector3 | null {
    const { special: s } = this, { t } = s;
    const onSpot = this.along(s.spot, 0).addScaledVector(UP, BALL_R);
    if (t < s.def.placeTime * 0.55) {
      const body = this.bodyAt();
      const inHands = body.addScaledVector(this.right, (this.hands.x + 0.08) * (this.right.dot(this.way) >= 0 ? 1 : -1)).addScaledVector(UP, this.hands.y).addScaledVector(this.side, 0.12);
      return inHands.lerp(onSpot, smooth((t / s.def.placeTime - 0.33) / 0.2));
    }
    if (t < s.kickAt) return onSpot;
    if (t < s.saveAt) {
      const k = (t - s.kickAt) / s.def.flyTime, at = onSpot.clone().lerp(this.along(s.keeper, -0.55), k);
      at.y = mix(onSpot.y, s.keeper.y + CATCH_Y, 1 - (1 - k) ** 1.6);
      return at;
    }
    const k = (t - s.hitAt) / BALL_OUT;
    if (k < 0 || k >= 1) return null;
    const at = s.landing.clone().addScaledVector(this.way, -0.4 + k * 0.5).addScaledVector(this.side, 0.3 + k * 1.9);
    at.y = this.model.arena.floorAt(at) + BALL_R + Math.abs(Math.cos(k * Math.PI * 1.5)) * 0.7 * (1 - k);
    return at;
  }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m, indoors } = this, { t } = s;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) {
      this.filming = true;
      setAxes(new THREE.Vector3(), this.side, s.spot, s.landing, cam);
    }
    const from = (at: THREE.Vector3, side: number, along: number, y: number) =>
      at.clone().addScaledVector(this.side, side).addScaledVector(this.way, along).setY(at.y + y);

    if (t < s.goalFallAt) { // the ball goes on the spot
      const k = smooth(t / s.goalFallAt);
      return { pos: from(s.spot, 4 - 0.6 * k, 1.2, indoors ? 2.3 : 0.8), look: from(s.spot, 0, -0.25, 0.9), fov: 42, hide: [m.opponent] };
    }
    if (t < s.readyAt) { // the opponent, and what lands behind them
      const k = smooth((t - s.goalFallAt) / (s.readyAt - s.goalFallAt)), mid = s.keeper.clone().lerp(s.goal, 0.55);
      return { pos: from(mid, 6 - 0.6 * k, -4.2, indoors ? 2.5 : 1.3), look: from(mid, 0, 0, 1.35), fov: 48, hide: [m] };
    }
    if (t < s.kickAt) { // from beside the ball: he comes at it
      const k = smooth((t - s.readyAt) / (s.kickAt - s.readyAt));
      return { pos: from(s.spot, 3.9 - 0.7 * k, 1.5, indoors ? 2 : 0.55), look: from(s.spot, 0, mix(-0.9, -0.3, k), 1), fov: 46, hide: [] };
    }
    // along with the ball and the keeper, and round to the back of the net before it rips
    const at = t < s.saveAt ? this.along(s.spot, 0).lerp(s.keeper, (t - s.kickAt) / s.def.flyTime) : this.keeperAt();
    if (t >= s.ripAt) at.y = mix(s.goal.y, s.landing.y, clamp01((t - s.ripAt) / s.def.fallTime));
    const round = smooth((t - s.netAt + 0.35) / (s.ripAt - s.netAt + 0.35)), low = smooth((t - s.ripAt) / s.def.fallTime);
    const pos = from(at, 5.2 - 0.5 * round, mix(-2, 2.6, round), indoors ? 2.5 : mix(1.2, 1.5, round)), look = from(at, 0, mix(0.2, -0.3, round), mix(1.15, 0.85, low));
    const back = smooth((t - s.duration + CUT_BACK) / CUT_BACK);
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(8).add(cam.position);
    return { pos: pos.lerp(cam.position, back), look: look.lerp(ahead, back), fov: mix(50, (cam as THREE.PerspectiveCamera).fov, back), hide: [] };
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, ball } = this, { t } = s;
    this.clock += simDt;
    if (!m.cinematic || !this.filming) { this.hideAll(); return; }
    this.right.set(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize();

    this.placeGoal();
    this.spot.visible = true;
    this.spot.position.copy(s.spot).addScaledVector(UP, 0.012);
    const at = this.ballAt();
    ball.visible = !!at;
    if (at) {
      ball.position.copy(at);
      ball.rotation.set(0.4, 0.3, t < s.kickAt ? 0 : -this.clock * (t < s.saveAt ? 30 : 9));
    }
    this.placeSkids();

    this.puffT += simDt;
    if (this.puffT < 0.022 || t < s.kickAt || t >= s.hitAt) return;
    this.puffT = 0;
    // the ball burns, in their arms too
    const keeper = this.keeperAt(), facing = this.right.dot(this.way) >= 0 ? -1 : 1;
    const flame = at ?? keeper.clone().addScaledVector(this.right, (this.held.x + 0.1) * facing).addScaledVector(UP, this.held.y).addScaledVector(this.side, -0.15); // behind them, so the ball shows
    const drift = () => new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4).addScaledVector(this.way, -2.2);
    fx.add(TEX.glow, flame, 0xff3020, 0.85, 0.12, 0.34, true, drift());
    fx.add(TEX.glow, flame, 0xffc860, 0.5, 0.08, 0.24, true, drift());
    if (t >= s.saveAt && t < s.ripAt) { // heels in the floor
      const heels = keeper.clone().addScaledVector(this.side, 0.15).addScaledVector(UP, 0.1);
      fx.add(TEX.dust, heels, 0xf0e8da, 0.3, 1, 0.5, false, new THREE.Vector3(0, 0.9, 0).addScaledVector(this.way, -1.6 - Math.random()));
      if (Math.random() < 0.4) fx.add(TEX.glow, heels, 0xffd070, 0.14, 0.03, 0.3, true, new THREE.Vector3(0, 1.8 + Math.random() * 1.5, 0).addScaledVector(this.way, -3 - Math.random() * 2));
    }
  }

  /** Two dark lines from where they caught it to where their feet are. */
  private placeSkids() {
    const { special: s } = this, end = s.t < s.ripAt ? this.keeperAt() : this.along(s.goal, s.def.goalDepth - 0.15 + BULGE);
    const long = s.keeper.distanceTo(end.setY(s.keeper.y));
    this.skids.forEach((m, i) => {
      m.visible = s.t > s.saveAt && long > 0.05;
      m.position.copy(s.keeper).lerp(end, 0.5).addScaledVector(this.side, i ? 0.14 : -0.14).addScaledVector(UP, 0.013);
      m.rotation.y = Math.atan2(-this.way.z, this.way.x);
      m.scale.x = Math.max(0.01, long);
    });
  }

  private placeGoal() {
    const { special: s, goal } = this, { t } = s;
    if (t < s.goalFallAt) { goal.hide(); return; }
    const fall = clamp01((t - s.goalFallAt) / s.def.goalFallTime), leave = clamp01((t - s.duration + GOAL_LEAVES) / GOAL_LEAVES);
    const rattle = (since: number, size: number) => (since < 0 ? 0 : Math.sin(since * 26) * size * Math.exp(-since * 5));
    const lean = rattle(t - s.goalAt, 0.04) - 0.05 * (t < s.ripAt ? this.push : 0) + rattle(t - s.ripAt, 0.05); // the net drags it along
    const bulge = t < s.ripAt ? this.push * BULGE : Math.cos((t - s.ripAt) * 17) * BULGE * Math.exp(-(t - s.ripAt) * 4.5);
    goal.place(s.goal, this.way, this.side, GOAL_FROM * (1 - fall * fall + leave * leave), lean, bulge, t >= s.ripAt);
  }
}
