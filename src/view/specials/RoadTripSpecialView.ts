import * as THREE from 'three';
import { repainted } from '../toon';
import { mainVersion, resolveVersion, ROSTER, type Look } from '../../data/characters';
import type { FighterModel } from '../../model/FighterModel';
import type { RoadTripSpecial } from '../../model/specials/RoadTripSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { clonePose, drawFighter, DUNK_POSES, LATE_POSES, LIFT_POSES, lerpPose, POSES, RAID_POSES, RIG_GROUND, RIG_SIZE, type Pose } from '../rig';
import { OUTLINE } from '../rigMath';
import { setAxes } from './axes';
import { Car } from './car';
import type { Guest, SpecialView } from './SpecialView';

const SPRITE_H = 2.7;      // the friend's drawing, as big as the fighters'
const FLY_FROM = 13;       // metres behind its spot the car comes from
const FLY_HIGH = 3.4;
const SKID = 1.6;          // metres it slides on its brakes
const WALK_FROM = 2.3;     // metres ahead of the door the friend is waiting
const HOP_HIGH = 1.5;      // metres above the roof he gets when he leaves through it
const LOOK_OUT = 0.4;      // seconds before they set off: cut to the opponent seeing them
const TURNS = 2;           // somersaults of the opponent
const CLIMB_AFTER = 3.6;   // metres past the opponent, the car takes off again…
const CLIMB = 0.62;        // …and how steeply
const CUT_BACK = 0.6;      // the last seconds: the camera drifts to where the fight goes on

const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const mix = THREE.MathUtils.lerp;

/** The car, whoever is in it, and the friend who gets in. */
export class RoadTripSpecialView implements SpecialView {
  private readonly car: Car;
  private readonly friend: THREE.Mesh;
  private readonly friendCtx: CanvasRenderingContext2D;
  private mate: Look | null = null;
  private seated = '';
  private filming = false;
  private clock = 0;
  private puffT = 0;
  /** From the car to the opponent; the car's own right; and the side of the fight camera. */
  private readonly dir = new THREE.Vector3(1, 0, 0);
  private readonly right = new THREE.Vector3(0, 0, 1);
  private readonly side = new THREE.Vector3(0, 0, 1);

  constructor(private model: FighterModel, private special: RoadTripSpecial, scene: THREE.Scene) {
    this.car = new Car(scene, TEX.glow);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    this.friendCtx = canvas.getContext('2d')!;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    this.friend = new THREE.Mesh(new THREE.PlaneGeometry(SPRITE_H, SPRITE_H).translate(0, SPRITE_H / 2 - ((RIG_SIZE - RIG_GROUND) / RIG_SIZE) * SPRITE_H, 0),
      repainted(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })));
    this.friend.visible = false;
    scene.add(this.friend);
  }

  reset() { this.filming = false; this.car.hide(); this.friend.visible = false; }

  private get indoors() { return this.model.arena.def.edge === 'walls'; }
  private get them() { return this.special.carFrom.clone().addScaledVector(this.dir, this.run); }
  private get run() { const { carFrom } = this.special, { pos } = this.model.opponent; return Math.hypot(pos.x - carFrom.x, pos.z - carFrom.z); }

  // ---------------- the car ----------------

  /** How far it is from where it waited, how high, nose up (radians), and how low on its springs. */
  private carAt() {
    const { special: s } = this, { t } = s;
    const dive = (since: number, size: number) => (since < 0 ? 0 : Math.sin(since * 15) * size * Math.exp(-since * 5));
    if (t < s.touchAt) {
      const k = t / s.touchAt;
      return { along: mix(-FLY_FROM, -SKID, k), up: FLY_HIGH * 4 * k * (1 - k) * (1 - k * 0.3) + (1 - k) * 1, pitch: mix(0.3, -0.12, k), low: 0 };
    }
    const spring = dive(t - s.touchAt, 0.16) + dive(t - s.stopAt - s.def.sitAt + 0.1, 0.1) + dive(t - s.stopAt - s.def.doorShutAt, 0.04);
    if (t < s.goAt) {
      const k = clamp01((t - s.touchAt) / s.def.brakeTime), shiver = t > s.revAt ? Math.sin(this.clock * 70) * 0.008 : 0;
      return { along: -SKID * (1 - k) ** 2, up: 0, pitch: -0.05 * Math.sin(k * Math.PI), low: Math.max(-0.05, spring) + shiver };
    }
    const toHit = this.run - s.def.carLength / 2, { runTime } = s.def;
    if (t < s.hitAt) { const k = (t - s.goAt) / runTime; return { along: toHit * k * k, up: 0, pitch: 0.05 * (1 - k), low: 0 }; }
    // over the spot and out of the arena the way it came
    const speed = Math.max(11, (2 * toHit) / runTime), along = toHit + (t - s.hitAt) * speed, climb = Math.max(0, along - this.run - CLIMB_AFTER);
    return { along, up: climb * CLIMB, pitch: Math.min(1, climb / 1.5) * Math.atan(CLIMB) * 0.8, low: dive(t - s.hitAt, 0.08) };
  }

  private carSpot(along: number, up: number) {
    return this.special.carFrom.clone().addScaledVector(this.dir, along).addScaledVector(UP, up);
  }

  // ---------------- Guga ----------------

  private get out() { return this.special.t >= this.special.hitAt + 0.08; }

  pose(): Pose {
    const { special: s } = this, { t } = s;
    if (t < s.landAt) {
      const k = clamp01((t - s.hitAt - 0.08) / (s.def.hopTime - 0.08)), p = clonePose(POSES.jump);
      p.rot = 360 * smooth(k); // a somersault
      return p;
    }
    return t < s.landAt + 0.25 ? RAID_POSES.landed : lerpPose(POSES.victory, POSES.idle, smooth((t - s.duration + 0.15) / 0.15));
  }

  aura() { return 0; }

  stage() {
    const { special: s, model: m } = this;
    if (!this.filming || !this.out || s.t >= s.landAt) return this.filming ? { pos: m.pos, facing: this.dir } : null;
    const k = clamp01((s.t - s.hitAt - 0.08) / (s.def.hopTime - 0.08));
    const from = this.carSpot(this.run - s.def.carLength / 2, Car.ROOF_Y * 0.75), at = from.clone().lerp(m.pos, k);
    at.y += Math.sin(k * Math.PI) * (this.indoors ? HOP_HIGH * 0.4 : HOP_HIGH);
    return { pos: at, facing: this.dir };
  }

  // ---------------- the opponent ----------------

  guest(): Guest | null {
    const { special: s, model: m } = this, { t } = s, opp = m.opponent;
    if (!m.cinematic || !this.filming) return null;
    const facing = this.dir.clone().negate(), stage = { pos: opp.pos, facing };
    if (t < s.hitAt) return { pose: lerpPose(DUNK_POSES.startle, DUNK_POSES.cower, smooth((t - s.hitAt + 0.3) / 0.2)), stage };
    const air = (2 * s.def.toss) / 24;
    if (t - s.hitAt > air || (opp.state !== 'launched' && opp.state !== 'ko')) return null; // back on the floor: drawn as usual
    const pose = clonePose(POSES.launched);
    pose.rot = mix(0, -88 - 360 * TURNS, (t - s.hitAt) / air);
    return { pose, stage };
  }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this, { t } = s, opp = m.opponent;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) this.start(cam);
    const from = (at: THREE.Vector3, side: THREE.Vector3, off: number, along: number, y: number) =>
      at.clone().addScaledVector(side, off).addScaledVector(this.dir, along).setY(at.y + y);
    const { indoors } = this, wait = s.carFrom;

    if (t < s.revAt) { // from the passenger's side: it jumps in, and the friend gets on board
      const k = smooth((t - s.touchAt) / 0.8), near = smooth((t - s.stopAt - 0.1) / 1.1); // then right up to the door
      return {
        pos: from(wait, this.right, mix(indoors ? 5 : mix(7.4, 6.2, k), indoors ? 4.4 : 4.7, near), mix(mix(3.6, 2.9, k), 2.1, near), mix(indoors ? 2.3 : 1.5, indoors ? 2 : 1.55, near)),
        look: from(wait, this.right, 0.5 * near, mix(mix(0.2, 0.8, k), 0.45, near), mix(1.6, 1.12, k)), fov: mix(indoors ? 58 : 48, indoors ? 50 : 43, near), hide: [m, opp],
      };
    }
    if (t < s.goAt - LOOK_OUT) { // the two of them, through the windscreen
      const k = clamp01((t - s.revAt) / (s.goAt - LOOK_OUT - s.revAt));
      return { pos: from(wait, this.right, 0.25, 6.2 - 0.8 * k, 1.8), look: from(wait, this.right, 0, 0.8, 0.98), fov: 38, hide: [m, opp] };
    }
    const them = this.them, near = smooth((t - s.goAt) / s.def.runTime);
    const pos = from(them, this.side, indoors ? 4.8 : 6.8, indoors ? -0.4 : 1.9, indoors ? 2.4 : 1.15), look = from(them, this.side, 0, mix(-2.2, -0.6, near), 1.45 + 0.5 * smooth((t - s.hitAt) / 0.25) * (1 - smooth((t - s.landAt + 0.3) / 0.3)));
    const back = smooth((t - s.duration + CUT_BACK) / CUT_BACK), ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(8).add(cam.position);
    return { pos: pos.lerp(cam.position, back), look: look.lerp(ahead, back), fov: mix(indoors ? 66 : 54, (cam as THREE.PerspectiveCamera).fov, back), hide: this.out ? [] : [m] };
  }

  private start(cam: THREE.Camera) {
    const { special: s, model: m } = this;
    this.filming = true;
    this.dir.copy(s.way);
    this.right.set(-this.dir.z, 0, this.dir.x);
    setAxes(new THREE.Vector3(), this.side, s.carFrom, m.opponent.pos, cam);
    const entry = ROSTER.find((c) => c.id === s.mate)!;
    const kid = m.def.id.endsWith('-kid') ? entry.versions?.findIndex((v) => v.id === 'kid') ?? -1 : -1; // friends of the same age
    this.mate = resolveVersion(entry, kid >= 0 ? kid : mainVersion(entry)).look;
    this.seated = '';
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, car } = this, { t } = s;
    this.clock += simDt;
    if (!m.cinematic || !this.filming) { car.hide(); this.friend.visible = false; return; }

    const { along, up, pitch, low } = this.carAt(), at = this.carSpot(along, up);
    if (t > s.landAt + 0.35) car.hide(); // long gone
    else {
      this.fillSeats();
      const doors = s.def, k = smooth((t - s.stopAt - doors.doorOpenAt) / 0.22) * (1 - smooth((t - s.stopAt - doors.doorShutAt + 0.18) / 0.18));
      car.openDoor(k);
      const lights = t < s.revAt ? 0.25 : t < s.goAt ? 0.45 + 0.55 * Math.abs(Math.sin((t - s.revAt) * 7)) : 0.8;
      car.place(at, this.dir, pitch, low, along, lights, cam, this.clock * (t > s.revAt ? 2 : 1));
    }
    this.placeFriend(cam);

    // smoke off the tyres: braking, spinning, setting off
    this.puffT += simDt;
    const burning = (t > s.touchAt && t < s.stopAt) || (t > s.revAt + 0.25 && t < s.hitAt);
    if (burning && this.puffT > 0.035) {
      this.puffT = 0;
      for (const k of [-1, 1]) {
        const tyre = this.carSpot(along - 1.6, 0.15).addScaledVector(this.right, k * 0.95);
        fx.add(TEX.dust, tyre, 0xe6e8f0, 0.5, 1.7, 0.6, false, this.dir.clone().multiplyScalar(-2.4).addScaledVector(UP, 0.9).addScaledVector(this.right, k * 0.8));
      }
    }
  }

  /** Guga at the wheel, his friend next to him; once Guga is out, the friend takes the wheel. */
  private fillSeats() {
    const { special: s } = this, on = s.t >= s.stopAt + s.def.sitAt;
    const now = this.out ? 'friend' : on ? 'both' : 'guga';
    if (now === this.seated) return;
    this.seated = now;
    this.car.seat(0, this.out ? this.mate : this.model.def.look);
    this.car.seat(1, now === 'both' ? this.mate : null);
  }

  /** Thumb out until the car stops, up to the door, in; and gone once he's in his seat. */
  private placeFriend(cam: THREE.Camera) {
    const { special: s, friend } = this, { doorOpenAt, sitAt } = s.def, since = s.t - s.stopAt, { mate } = this;
    friend.visible = since < sitAt;
    if (!friend.visible || !mate) return;
    const walk = clamp01((since - 0.2) / (doorOpenAt - 0.3)), step = smooth((since - doorOpenAt - 0.4) / (sitAt - doorOpenAt - 0.4));
    const at = this.carSpot(Car.DOOR.along + WALK_FROM * (1 - walk) - 0.42 * step, 0).addScaledVector(this.right, Car.DOOR.right + 0.3 - 1.05 * step);
    at.y = s.carFrom.y + 0.14 * step;
    friend.position.copy(at);
    friend.rotation.y = Math.atan2(cam.position.x - at.x, cam.position.z - at.z);
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), P = LIFT_POSES;
    let pose = lerpPose(P.thumb, P.thumb2, (Math.sin(this.clock * 7) + 1) / 2);
    if (walk > 0) pose = lerpPose(pose, lerpPose(LATE_POSES.walkA, LATE_POSES.walkB, (Math.sin(since * 11) + 1) / 2), clamp01(walk * 6));
    if (walk >= 1) pose = lerpPose(P.handle, P.getIn, step);
    // back towards the car as he walks; at the door he turns to it
    drawFighter(this.friendCtx, pose, mate, (camRight.dot(this.dir) > 0) === (walk >= 1) ? 1 : -1, 0, (ctx, { elbowF, handF }) => {
      if (walk > 0) return;
      // the thumb: square to the forearm, upwards
      const dx = handF.x - elbowF.x, dy = handF.y - elbowF.y, len = Math.hypot(dx, dy) || 1;
      ctx.lineCap = 'round';
      for (const [color, width] of [[OUTLINE, 11], [mate.skin, 6.5]] as const) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(handF.x, handF.y - 3); ctx.lineTo(handF.x + (dy / len) * 14, handF.y - (dx / len) * 14); ctx.stroke();
      }
    });
    ((friend.material as THREE.MeshBasicMaterial).map as THREE.Texture).needsUpdate = true;
  }
}
