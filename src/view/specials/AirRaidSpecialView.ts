import * as THREE from 'three';
import { RING } from '../../data/config';
import type { FighterModel } from '../../model/FighterModel';
import type { AirRaidSpecial } from '../../model/specials/AirRaidSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { lerpPose, RAID_POSES, type Pose } from '../rig';
import { OUTLINE, type Joints } from '../rigMath';
import { setAxes } from './axes';
import { Glider } from './glider';
import { createMissile, DOOR_STEP, Plane } from './plane';
import type { SpecialView } from './SpecialView';

const HEIGHT = 5.6;        // the plane, above the mat: under the lights of the wrestling arena…
const BEHIND = 8;          // …and on the far side of them
const WIND_UP = 0.32;      // seconds he aims before the first throw
const THROW = 0.12;        // …and how long his arm stays out after each one
const DROP = 0.5;          // seconds a missile is seen falling in the shot of the arena
const FREE_FALL = 0.55;    // seconds from the jump until the glider opens
const CUT_BACK = 0.7;      // the last seconds: the camera drifts to where the fight goes on

const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const mix = THREE.MathUtils.lerp;

/** The whole raid: plane, missiles, jump, and the glider that stays on the floor for the rest of the round. */
export class AirRaidSpecialView implements SpecialView {
  private readonly plane: Plane;
  private readonly missiles: THREE.Group[];
  private readonly glider: Glider;
  private filming = false;
  private flying = false;
  private clock = 0;
  private puffT = 0;
  /** Set when the cutscene starts. `right`: screen right, the way the plane flies. `side`: towards the camera. */
  private readonly toOpp = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3(0, 0, 1);
  private readonly right = new THREE.Vector3(1, 0, 0);
  /** Between the two fighters, and the point the plane flies past. */
  private readonly mid = new THREE.Vector3();
  private readonly sky = new THREE.Vector3();

  constructor(private model: FighterModel, private special: AirRaidSpecial, scene: THREE.Scene) {
    this.plane = new Plane(scene);
    this.missiles = special.targets.map(() => createMissile(scene));
    this.glider = new Glider(scene, special.def.motto);
  }

  reset() { this.glider.hide(); this.filming = this.flying = false; }

  // ---------------- where everything is, at any moment ----------------

  /** Indoors the camera stays above the ceilings. */
  private get indoors() { return this.model.arena.def.edge === 'walls'; }

  /** `along` metres to the right of where the plane passes the arena. */
  private skyAt(along: number, out = new THREE.Vector3()) { return out.copy(this.sky).addScaledVector(this.right, along); }

  /** Each shot has a flight of its own: nobody sees the joins. */
  private planeAt(t: number) {
    const { doorAt, wideAt, jumpAt } = this.special.def;
    const at = t < doorAt ? this.skyAt(mix(-46, 9, t / doorAt))
      : t < wideAt ? this.skyAt(-7 + (t - doorAt) * 2.4)
      : this.skyAt(t < jumpAt ? mix(-5, 0, (t - wideAt) / (jumpAt - wideAt)) : (t - jumpAt) * 4 + (t - jumpAt) ** 2 * 7);
    at.y += Math.sin(t * 2.1) * 0.12;
    return at;
  }

  private doorOf(plane: THREE.Vector3) {
    return plane.clone().addScaledVector(this.right, DOOR_STEP.x).addScaledVector(UP, DOOR_STEP.y).addScaledVector(this.side, DOOR_STEP.z);
  }

  /** His feet. */
  private bodyAt(t: number) {
    const { jumpAt, landAt } = this.special.def;
    if (t < jumpAt) return this.doorOf(this.planeAt(t));
    const from = this.doorOf(this.planeAt(jumpAt)), to = this.model.pos, k = clamp01((t - jumpAt) / (landAt - jumpAt));
    const at = from.clone().lerp(to, k);
    // outdoors he stays far off for a while: the wing must fit under the lights. Indoors he stays high until he's past the walls
    const depth = to.clone().sub(from).dot(this.side);
    at.addScaledVector(this.side, depth * (k ** (this.indoors ? 0.7 : 1.8) - k));
    const fall = clamp01((t - jumpAt) / FREE_FALL), glide = clamp01((t - jumpAt - FREE_FALL) / (landAt - jumpAt - FREE_FALL));
    at.y = mix(from.y - 1.3 * fall * fall + 0.35 * Math.sin(Math.min(1, glide * 4) * Math.PI), to.y, glide ** (this.indoors ? 2.6 : 1.15));
    return at;
  }

  // ---------------- João ----------------

  pose(clock: number): Pose {
    const { special: s } = this, { missiles, jumpAt, landAt } = s.def, P = RAID_POSES;
    if (s.t >= landAt) return P.landed;
    if (s.t >= jumpAt + FREE_FALL * 0.7) return lerpPose(P.hang, P.hang2, (Math.sin(clock * 3) + 1) / 2);
    if (s.t >= jumpAt) return P.leap;
    const last = missiles[s.thrown - 1];
    return last && s.t < last.throwAt + THROW ? P.throw : P.aim;
  }

  /** The missile he is about to throw (he picks up the next one just before). */
  prop(ctx: CanvasRenderingContext2D, joints: Joints) {
    const { special: s } = this, next = s.def.missiles[s.thrown], last = s.def.missiles[s.thrown - 1];
    if (!next || next.throwAt - s.t > WIND_UP || (last && s.t < last.throwAt + THROW)) return;
    ctx.save();
    ctx.translate(joints.handF.x + 4, joints.handF.y - 3);
    ctx.rotate(0.25);
    drawMissile(ctx);
    ctx.restore();
  }

  aura() { return 0; }

  stage() { return this.model.cinematic && this.filming ? { pos: this.bodyAt(this.special.t), facing: this.special.jumped ? this.toOpp : this.right } : null; }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this, opp = m.opponent, { t } = s, { doorAt, arenaAt, wideAt, jumpAt, landAt } = s.def;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) {
      this.filming = true;
      setAxes(this.toOpp, this.side, m.pos, opp.pos, cam);
      this.right.crossVectors(UP, this.side);
      this.mid.copy(m.pos).lerp(opp.pos, 0.5).setY(RING.matY);
      this.sky.copy(this.indoors ? this.mid : new THREE.Vector3()).setY(RING.matY + HEIGHT).addScaledVector(this.side, -BEHIND);
    }
    const from = (at: THREE.Vector3, side: number, along: number, y: number) =>
      at.clone().addScaledVector(this.side, side).addScaledVector(this.right, along).setY(RING.matY + y);

    if (t < doorAt) { // it comes in over the arena
      const k = smooth(t / doorAt), eye = this.indoors ? 6.5 : 1.3;
      return { pos: from(this.mid, 8.5, 1.5, eye), look: from(this.mid, -BEHIND, mix(-7, 2, k), this.indoors ? 3.6 : 4.4), fov: 50, hide: [] };
    }
    if (t < arenaAt) { // at the door, flying along with him
      const door = this.doorOf(this.planeAt(t)), k = (t - doorAt) / (arenaAt - doorAt);
      return {
        pos: door.clone().addScaledVector(this.side, 4.6 - 0.5 * k).addScaledVector(this.right, 1.5).addScaledVector(UP, 1.15),
        look: door.clone().addScaledVector(this.right, 0.45).addScaledVector(UP, 1.1), fov: 42, hide: [opp],
      };
    }
    if (t < wideAt) { // under the bombs
      const k = (t - arenaAt) / (wideAt - arenaAt);
      return { pos: from(opp.pos, 6.6 - 0.5 * k, -1.2, 2.1), look: from(opp.pos, 0, 0, 1.35), fov: 44, hide: [m] };
    }
    // the plane over what is left of the arena. Then down with him
    const wide = { pos: from(this.mid, 11, 0.5, this.indoors ? 7.5 : 2.4), look: from(this.mid, 0, -0.5, this.indoors ? 4.7 : 3), fov: this.indoors ? 52 : 46 };
    if (t < jumpAt) return { ...wide, hide: [] };
    const body = this.bodyAt(t), a = smooth((t - jumpAt) / 0.7), b = smooth((t - landAt + CUT_BACK) / CUT_BACK);
    const eye = body.clone().addScaledVector(this.side, this.indoors ? 10.5 : 9).addScaledVector(this.right, 0.4);
    eye.y = Math.max(body.y + 1.6, RING.matY + (this.indoors ? 4.6 * (1 - b) : 1.6));
    const look = body.clone(); look.y += this.indoors ? 1.3 : 2.1; // indoors, walls in front of this point fade (HouseArenaView): so aim at him, not at the wing
    wide.pos.lerp(eye, a); wide.look.lerp(look, a);
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(8).add(cam.position);
    return { pos: wide.pos.lerp(cam.position, b), look: wide.look.lerp(ahead, b), fov: mix(mix(wide.fov, 44, a), (cam as THREE.PerspectiveCamera).fov, b), hide: [] };
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, _cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, plane } = this, on = m.cinematic && this.filming;
    this.clock += simDt;
    this.puffT += simDt;
    const puff = this.puffT > 0.03;
    if (puff) this.puffT = 0;

    plane.group.visible = on && s.t < s.def.jumpAt + 2.4 && !(s.t >= s.def.arenaAt && s.t < s.def.wideAt);
    if (plane.group.visible) {
      const at = this.planeAt(s.t);
      plane.group.position.copy(at);
      plane.group.rotation.set(0, Math.atan2(this.side.x, this.side.z), Math.sin(this.clock * 1.7) * 0.02);
      plane.spin(this.clock * 31);
      if (puff && s.t >= s.def.doorAt && s.t < s.def.arenaAt) this.cloud(at, fx);
    }
    this.missiles.forEach((missile, i) => this.placeMissile(missile, i, on, puff, fx));
    this.placeGlider(on, simDt);
  }

  /** Wisps rushing past the door: that is how fast they are going. */
  private cloud(plane: THREE.Vector3, fx: EffectsView) {
    const at = plane.clone().addScaledVector(this.right, 7).addScaledVector(this.side, (Math.random() - 0.7) * 9);
    at.y += (Math.random() - 0.5) * 5;
    if (Math.abs(at.y - plane.y) < 1.8) at.addScaledVector(this.side, -4 - Math.max(0, at.clone().sub(plane).dot(this.side))); // never through the plane
    fx.add(TEX.dust, at, 0xffffff, 0.5, 1.6, 0.7, false, this.right.clone().multiplyScalar(-60));
  }

  private placeMissile(missile: THREE.Group, i: number, on: boolean, puff: boolean, fx: EffectsView) {
    const { special: s } = this, { throwAt, hitAt } = s.def.missiles[i], { arenaAt } = s.def, { t } = s;
    missile.visible = false;
    if (!on || i >= s.thrown || i < s.landed) return;
    const hand = (time: number) => this.doorOf(this.planeAt(time)).addScaledVector(this.right, 0.75).addScaledVector(UP, 1.5).addScaledVector(this.side, 0.15);
    const target = s.targets[i];
    const path = (time: number) => {
      const age = time - throwAt;
      if (time < arenaAt) return hand(time).addScaledVector(this.right, age * 7).addScaledVector(this.side, age * 3).addScaledVector(UP, -age * 3 - age * age * 14);
      const k = 1 - (hitAt - time) / DROP;
      return target.clone().addScaledVector(UP, 7.5 * (1 - k)).addScaledVector(this.right, -3.5 * (1 - k)).addScaledVector(this.side, -2.5 * (1 - k));
    };
    if (t >= arenaAt && hitAt - t > DROP) return; // still up there
    missile.visible = true;
    missile.position.copy(path(t));
    const ahead = path(t + 0.02);
    missile.lookAt(ahead);
    if (!puff) return;
    const tail = missile.position.clone().addScaledVector(ahead.sub(missile.position).normalize(), -0.65);
    fx.add(TEX.glow, tail, 0xffa020, 0.55, 0.1, 0.16);
    fx.add(TEX.dust, tail, 0xd8d4de, 0.3, 0.9, 0.5, false);
  }

  private placeGlider(on: boolean, simDt: number) {
    const { special: s, model: m, glider } = this, opened = s.def.jumpAt + FREE_FALL * 0.6;
    if (on && s.t < opened) { glider.hide(); this.flying = false; return; } // he has packed the last one
    if (on) {
      this.flying = true;
      glider.fly(this.bodyAt(s.t), this.right, this.side.clone().negate(), smooth((s.t - opened) / 0.45), this.clock);
      return;
    }
    if (this.flying) { this.flying = false; glider.drop(m.arena); }
    glider.settle(simDt);
  }
}

/** In his hand (rig units), nose to the right. */
function drawMissile(ctx: CanvasRenderingContext2D) {
  const shape = (color: string, points: [number, number][]) => {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    ctx.closePath();
    ctx.lineWidth = 5; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.fillStyle = color; ctx.fill();
  };
  ctx.lineJoin = 'round';
  shape('#d3202c', [[-46, -21], [-32, -21], [-20, 0], [-32, 21], [-46, 21], [-38, 0]]);
  shape('#f2f3f8', [[-40, -10], [32, -10], [32, 10], [-40, 10]]);
  shape('#d3202c', [[32, -10], [46, -6], [58, 0], [46, 6], [32, 10]]);
}
