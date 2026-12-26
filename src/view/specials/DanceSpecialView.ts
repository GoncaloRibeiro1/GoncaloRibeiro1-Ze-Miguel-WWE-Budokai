import * as THREE from 'three';
import type { Look } from '../../data/characters';
import type { FighterModel } from '../../model/FighterModel';
import type { DanceSpecial } from '../../model/specials/DanceSpecial';
import type { EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { BUMPED, lerpPose, PENALTY_POSES, PHOTO_POSES, POSES, type Pose } from '../rig';
import type { Joints } from '../rigMath';
import { toon } from '../toon';
import { setAxes } from './axes';
import { dancePose, drawBump, drawDancer, drawRecording, lap, PHONE } from './danceMoves';
import { FrontBoard, quickFront } from './FrontBoard';
import { canPose, drawSidePhone } from './phonePhoto';
import { SCREEN_H, SCREEN_W, ScreenLayer } from './seasons';
import type { Guest, SpecialView } from './SpecialView';

const ROOM = [3.4, 3, 2.6, 2.2, 1.8]; // metres from the dancers to the phone: the first one there's room for
const LATE = 0.17;           // seconds the opponent is behind
const EVERY = 1 / 40;        // seconds between one drawing of the dancers and the next
const DEPTH = 0.42;          // metres: how far in front of or behind the other they pass, going round
const STRIKE = 0.13;         // seconds her hip takes to get there
const SPAN = 3.6, SPAN_FALL = 5.1; // metres from the top to the bottom of the phone's screen, dancing and after the fall

const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const wave = (x: number) => (Math.sin(x) + 1) / 2;

/** Rita and the opponent dancing for her phone, which stands on the floor: from then on all is seen on its upright screen. */
export class DanceSpecialView implements SpecialView {
  private readonly screen: ScreenLayer;
  private readonly hers: FrontBoard;
  private readonly theirs: FrontBoard;
  private readonly phone: THREE.Mesh;
  private readonly phoneAt = new THREE.Vector3();
  private readonly toOpp = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3(0, 0, 1); // from the dancers to the phone
  private readonly mid = new THREE.Vector3();
  private myLook: Look;
  private theirLook: Look;
  private filming = false;
  private drawT = 0;
  private clock = 0;

  constructor(private model: FighterModel, private special: DanceSpecial, scene: THREE.Scene) {
    this.screen = new ScreenLayer(scene);
    this.hers = new FrontBoard(scene);
    this.theirs = new FrontBoard(scene);
    this.myLook = this.theirLook = model.def.look;
    this.phone = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.025).translate(0, 0.15, 0), toon(0xe8743a));
    this.phone.visible = false;
    scene.add(this.phone);
  }

  reset() { this.filming = false; }

  private get on() { return this.model.cinematic && this.filming; }
  /** We are looking at the phone's screen. */
  private get recording() { return this.special.t >= this.special.countAt; }
  /** 0..1 through the dance, `late` seconds behind. */
  private through(late = 0) { const { t, danceAt, def } = this.special; return (t - late - danceAt) / def.danceTime; }

  // ---------------- Rita ----------------

  pose(): Pose { // down it goes, a little push, and back up; once it records she is drawn from the front
    const { t, def } = this.special;
    return lerpPose(PHOTO_POSES.look, PENALTY_POSES.put, smooth(t / (def.placeTime * 0.5)) * (1 - smooth((t - def.placeTime * 0.72) / (def.placeTime * 0.28))));
  }

  prop(ctx: CanvasRenderingContext2D, joints: Joints) {
    if (this.special.t < this.special.def.placeTime * 0.55) drawSidePhone(ctx, joints, this.model.def.look, 0.6);
  }

  aura() { return 0; }

  stage() {
    if (!this.on) return null;
    return { pos: this.recording ? this.dancer(-1) : this.phoneAt.clone().addScaledVector(this.toOpp, -0.62), facing: this.toOpp };
  }

  /** 1 = the opponent is on the right of the picture, -1 = on the left. */
  private get dir() { return Math.sign(this.toOpp.x * this.side.z - this.toOpp.z * this.side.x) || 1; }

  /** Her hip in the last step: 0..1 pulled away, and 0..1 into them. */
  private get wind() { const { t, bumpAt, def } = this.special; return smooth((t - bumpAt) / (def.bumpTime - STRIKE)); }
  private get strike() { return clamp01((this.special.t - this.special.hitAt + STRIKE) / STRIKE) ** 2; }

  /** Where Rita (-1) or the opponent (1) is: going round, whoever passes in front goes to the left of the picture. */
  private dancer(who: number) {
    const { special: s, model: m, toOpp } = this, a = lap(this.through()) * Math.PI * 2, r = m.pos.distanceTo(s.spot) / 2;
    const pos = this.mid.clone().addScaledVector(toOpp, who * r * Math.cos(a)).addScaledVector(this.side, who * (this.dir * DEPTH * Math.sin(a) - 0.03));
    if (who < 0) pos.addScaledVector(toOpp, 0.16 * this.strike * (1 - smooth((s.t - s.hitAt - 0.35) / 0.4)) - 0.08 * this.wind * (1 - this.strike));
    return pos;
  }

  // ---------------- the opponent ----------------

  guest(): Guest | null {
    if (!this.on) return null;
    const { special: s, model: m, clock, toOpp } = this, { t } = s, facing = toOpp.clone().negate();
    if (t < s.hitAt) {
      const pose = this.recording && t >= s.danceAt ? dancePose(this.through(LATE)) : lerpPose(PHOTO_POSES.huh, PHOTO_POSES.huh2, wave(clock * 3));
      const pos = this.recording ? this.dancer(1) : s.spot;
      return { pose, stage: { pos, facing: this.recording ? this.dancer(-1).sub(pos) : facing } };
    }
    const k = clamp01((t - s.hitAt) / s.def.fallTime), pos = s.spot.clone().lerp(m.opponent.pos, 1 - (1 - k) ** 2);
    pos.y += Math.sin(k * Math.PI) * 0.45;
    return { pose: lerpPose(lerpPose(BUMPED, POSES.launched, smooth(k * 2)), POSES.down, smooth(k * 2 - 1)), stage: { pos, facing } };
  }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this, opp = m.opponent;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) this.begin(cam);
    const { mid, side, phoneAt, toOpp } = this;
    if (s.t < s.countAt) { // her with the phone, and the opponent back there wondering
      const k = smooth(s.t / s.countAt);
      return { pos: phoneAt.clone().addScaledVector(side, 3.1 - 0.3 * k).addScaledVector(toOpp, 0.25).setY(phoneAt.y + 1.25), look: phoneAt.clone().addScaledVector(toOpp, 0.15).setY(phoneAt.y + 0.85), fov: 46, hide: [] };
    }
    // what the phone sees; when they fall it backs off a little and turns after them
    const after = smooth((s.t - s.hitAt + 0.05) / 0.25), far = phoneAt.distanceTo(mid), tall = Math.max(1, m.def.look.height ?? 1, opp.def.look.height ?? 1);
    const span = THREE.MathUtils.lerp(SPAN * tall, Math.max(SPAN * tall, SPAN_FALL), after), picture = (span * SCREEN_H) / PHONE.h;
    const low = ((PHONE.y + PHONE.h / 2) / SCREEN_H - 0.5) * picture; // the phone isn't quite in the middle of the picture
    return {
      pos: phoneAt.clone().setY(phoneAt.y + 0.7), look: mid.clone().addScaledVector(toOpp, 0.5 * after).setY(mid.y + span * 0.27 + low),
      fov: THREE.MathUtils.radToDeg(2 * Math.atan(picture / 2 / far)), hide: canPose(opp.def.look) && s.t < s.hitAt ? [m, opp] : [m], bars: false,
    };
  }

  private begin(cam: THREE.Camera) {
    const { model: m, special: s, mid } = this, { arena } = m;
    this.filming = true;
    this.drawT = 0;
    setAxes(this.toOpp, this.side, m.pos, m.opponent.pos, cam);
    mid.copy(m.pos).lerp(s.spot, 0.5); mid.y = arena.floorAt(mid);
    // on the fight camera's side of them, or on the other one if there's a wall in the way
    const room = (dir: number) => ROOM.find((d) => { const p = mid.clone().addScaledVector(this.side, d * dir); return arena.standable(p.x, p.z) && arena.canWalk(mid, p); }) ?? 0;
    const here = room(1), there = room(-1);
    if (there > here + 0.5) this.side.negate();
    this.phoneAt.copy(mid).addScaledVector(this.side, Math.max(here, there > here + 0.5 ? there : 0) || ROOM[2]);
    this.phoneAt.y = arena.floorAt(this.phoneAt);
    this.phone.position.copy(this.phoneAt);
    this.phone.rotation.set(0.22, Math.atan2(this.side.x, this.side.z), 0, 'YXZ');
    this.myLook = quickFront(m.def.look);
    this.theirLook = quickFront(m.opponent.def.look);
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, _fx: EffectsView) {
    const { special: s, model: m, on } = this, { t } = s, opp = m.opponent, front = on && this.recording;
    this.clock += simDt;
    this.phone.visible = on && t >= s.def.placeTime * 0.55 && !front; // from then on we look through it
    if (front) {
      this.hers.place(this.dancer(-1), m.def.look.height ?? 1, cam);
      if (canPose(this.theirLook) && t < s.hitAt) this.theirs.place(this.dancer(1), opp.def.look.height ?? 1, cam); else this.theirs.hide();
      if ((this.drawT -= simDt) <= 0) {
        this.drawT = EVERY;
        if (t < s.bumpAt) drawDancer(this.hers.ctx, this.myLook, this.through(), 0, this.clock);
        else drawBump(this.hers.ctx, this.myLook, this.dir, this.wind, this.strike, smooth((t - s.hitAt - 0.4) / 0.35), this.clock);
        this.hers.drawn();
        if (this.theirs.mesh.visible) { drawDancer(this.theirs.ctx, this.theirLook, this.through(LATE), 0.75, this.clock); this.theirs.drawn(); }
      }
    } else { this.hers.hide(); this.theirs.hide(); }

    if (!this.screen.update(cam, on && t >= s.countAt)) return;
    const part = ((t - s.countAt) / s.def.countTime) * 3, count = Math.max(0, 3 - Math.floor(part));
    // on very wide windows the layer spills over the top and bottom: smaller, so that the phone still fits
    const c = this.screen.ctx, fit = Math.min(1, SCREEN_W / SCREEN_H / (cam as THREE.PerspectiveCamera).aspect);
    c.save(); c.translate(SCREEN_W / 2, SCREEN_H / 2); c.scale(fit, fit); c.translate(-SCREEN_W / 2, -SCREEN_H / 2);
    drawRecording(c, count, 1 - (part % 1), clamp01((t - s.danceAt) / (s.duration - s.danceAt)), this.clock, `#${m.def.aura.toString(16).padStart(6, '0')}`);
    c.restore();
  }
}
