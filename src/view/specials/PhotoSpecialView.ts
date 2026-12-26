import * as THREE from 'three';
import type { Look } from '../../data/characters';
import type { FighterModel } from '../../model/FighterModel';
import type { PhotoSpecial } from '../../model/specials/PhotoSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import { dressFace } from '../faces';
import type { Shot } from '../FightCamera';
import { DUNK_POSES, LATE_POSES, lerpPose, PHOTO_POSES, POSES, type Pose } from '../rig';
import type { Joints } from '../rigMath';
import { canvasTex, repainted } from '../toon';
import { setAxes } from './axes';
import { FLOOR, HEIGHT, UNIT, WIDTH } from './frontBody';
import { canPose, drawFlash, drawPhoneFinder, drawPhoneInHands, drawPosing, drawSidePhone, drawSoot, drawStars, PHOTO_H, PHOTO_W, takePicture } from './phonePhoto';
import { ScreenLayer } from './seasons';
import type { Guest, SpecialView } from './SpecialView';

const WHITE = 0.7;           // seconds the white of the explosion takes to clear
const AWAY = 1.3;            // metres the opponent has walked off when she calls them back
const TURNS = 0.55;          // seconds they go on walking before they hear her
const LOOKS_IN = [0.35, 0.3]; // how far into each wait we see what is on her screen

const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const wave = (x: number) => (Math.sin(x) + 1) / 2;

/** Márcia taking a picture of the opponent with her phone, and trying again, which ends badly. */
export class PhotoSpecialView implements SpecialView {
  private readonly screen: ScreenLayer;
  private readonly board: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; // the opponent, from the front
  private readonly boardCtx: CanvasRenderingContext2D;
  private readonly photo = document.createElement('canvas');
  private readonly toOpp = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3(0, 0, 1);
  private theirLook: Look;
  private away = 0;
  private filming = false;
  private smokeT = 0;
  private clock = 0;

  constructor(private model: FighterModel, private special: PhotoSpecial, scene: THREE.Scene) {
    this.screen = new ScreenLayer(scene);
    this.theirLook = model.def.look; // until the first picture: the opponent may not exist yet
    this.photo.width = PHOTO_W; this.photo.height = PHOTO_H;
    const map = canvasTex(WIDTH, HEIGHT, () => {});
    this.boardCtx = (map.image as HTMLCanvasElement).getContext('2d')!;
    const h = HEIGHT / UNIT, g = new THREE.PlaneGeometry(WIDTH / UNIT, h).translate(0, h / 2 - (HEIGHT - FLOOR) / UNIT, 0);
    this.board = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })));
    this.board.visible = false;
    scene.add(this.board);
  }

  reset() { this.filming = false; }

  private get on() { return this.model.cinematic && this.filming; }

  /** Which picture she is looking through the phone for: 0, 1, or null when we don't see what she sees. */
  private get through(): 0 | 1 | null {
    const { t, def: d, snapAt, againAt, flashAt } = this.special;
    if (t >= d.kneelTime + d.aimTime * LOOKS_IN[0] && t < snapAt + d.snapHold) return 0;
    if (t >= againAt + d.kneelTime + d.aimAgainTime * LOOKS_IN[1] && t < flashAt) return 1;
    return null;
  }
  /** 0 standing .. 1 on one knee. */
  private get knee() {
    const { t, def: d, snapAt, againAt, hitAt } = this.special;
    if (t < againAt) return smooth(t / d.kneelTime) * (1 - smooth((t - snapAt - d.snapHold) / d.riseTime));
    return smooth((t - againAt) / d.kneelTime) * (1 - smooth((t - hitAt - 0.8) / d.riseTime)); // she gets up once the light is gone
  }

  // ---------------- Márcia ----------------

  pose(): Pose {
    const { special: s, clock, knee } = this, P = PHOTO_POSES, { t } = s;
    let up: Pose = P.look;
    if (t >= s.callAt && t < s.hitAt) up = lerpPose(P.call2, P.call, wave((t - s.callAt) * 13));
    if (t < s.def.kneelTime || t >= s.hitAt) up = P.hold;
    return lerpPose(up, lerpPose(P.kneel, P.kneel2, wave(clock * 1.7)), knee);
  }

  prop(ctx: CanvasRenderingContext2D, joints: Joints) {
    drawSidePhone(ctx, joints, this.model.def.look, this.knee);
  }

  aura() { return 0; }

  // ---------------- the opponent ----------------

  guest(): Guest | null {
    if (!this.on) return null;
    if (this.special.t >= this.special.hitAt) return this.burnt();
    const { special: s, clock, away } = this, { t } = s, P = PHOTO_POSES;
    const off = smooth((t - s.viewAt) / (s.callAt + TURNS - s.viewAt)), backIn = clamp01((t - s.callAt - TURNS - 0.3) / (s.againAt - s.callAt - TURNS - 0.4));
    const leaving = t >= s.viewAt && t < s.callAt + TURNS + 0.3;
    let pose: Pose = lerpPose(P.huh, P.huh2, wave(clock * 3));
    if (t >= s.snapAt && t < s.viewAt) pose = DUNK_POSES.startle; // blinded
    else if (leaving && away) pose = t < s.callAt + TURNS ? lerpPose(LATE_POSES.walkA, LATE_POSES.walkB, wave(clock * 8)) : P.huh;
    else if (t >= s.callAt && backIn < 1 && away) pose = lerpPose(LATE_POSES.walkA, LATE_POSES.walkB, wave(clock * 11));
    else if (t >= s.againAt && t < s.flashAt) pose = this.step > 1.5 && this.step < 2.5 ? P.muscle : lerpPose(P.smile, P.smile2, wave(clock * 4));
    if (t >= s.flashAt) pose = lerpPose(lerpPose(P.smile, DUNK_POSES.startle, smooth((t - s.flashAt - 0.3) / 0.2)), DUNK_POSES.cower, smooth((t - s.flashAt - s.def.flashTime * 0.5) / 0.3)); // it's getting bright
    const facing = this.toOpp.clone().multiplyScalar(leaving && away ? 1 : -1);
    return { pose, stage: { pos: this.model.opponent.pos.clone().addScaledVector(this.toOpp, away * off * (1 - backIn)), facing } };
  }

  /** After the explosion: still on their feet, but not for long. */
  private burnt(): Guest {
    const { special: s, clock, model: m } = this, { t } = s, P = PHOTO_POSES, fall = clamp01((t - s.fallAt) / s.def.fallTime);
    const over = clamp01((s.duration - t) / 0.35); // the soot is gone by the time the fight goes on
    return {
      pose: lerpPose(lerpPose(P.dazed, P.dazed2, wave(clock * 4.4)), POSES.down, fall * fall),
      stage: { pos: m.opponent.pos, facing: this.toOpp.clone().negate() },
      prop: (ctx, joints) => { drawSoot(ctx, over); drawStars(ctx, joints, m.opponent.def.look, smooth((t - s.hitAt - 0.25) / 0.25) * over, clock); },
    };
  }

  /** Which pose they are trying for the second picture (phonePhoto.ts, Posing). */
  private get step() {
    const { t, def: d, againAt } = this.special, k = clamp01((t - againAt - d.kneelTime) / d.aimAgainTime);
    return 1 + smooth((k - 0.45) / 0.08) + smooth((k - 0.68) / 0.08);
  }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this, opp = m.opponent, { t } = s;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) this.begin(cam);
    const { through, toOpp, side } = this, apart = m.pos.distanceTo(opp.pos);
    if (through !== null) { // what she sees: all over the place the first time, steady the second
      const loose = through ? 0.25 : 1, sway = (f: number) => Math.sin(this.clock * f) * loose;
      const slip = through ? 0 : 0.8 * smooth((t - s.snapAt + 0.22) / 0.2); // just as she presses: there goes half of them
      const far = apart - 0.3, tall = 1.75 * (opp.def.look.height ?? 1) * (1 + 0.16 * sway(2.1)), at = opp.pos.y + 1.13 * (opp.def.look.height ?? 1);
      return {
        pos: m.pos.clone().addScaledVector(toOpp, 0.3).setY(m.pos.y + 0.95),
        look: opp.pos.clone().addScaledVector(side, 0.3 * sway(1.7) * (1 - slip)).add(new THREE.Vector3(toOpp.z, 0, -toOpp.x).multiplyScalar(slip * (opp.def.look.height ?? 1))).setY(at + 0.2 * sway(2.6)),
        fov: THREE.MathUtils.radToDeg(2 * Math.atan(tall / Math.max(1, far))), hide: canPose(opp.def.look) ? [m, opp] : [m],
      };
    }
    if (t >= s.viewAt && t < s.callAt) { // looking down at her hands, which are drawn over the floor
      const at = m.pos.clone().addScaledVector(toOpp, 0.55);
      return { pos: m.pos.clone().addScaledVector(toOpp, 0.15).setY(m.pos.y + 1.7), look: at, fov: 50, hide: [m, opp] };
    }
    if (t >= s.flashAt) { // both of them for the flash, then closer to whoever got it
      const k = smooth((t - s.hitAt - 0.25) / 0.6), mid = m.pos.clone().lerp(opp.pos, 0.5 + 0.14 * k), far = 3.2 + apart * 0.5 - 0.35 * smooth((t - s.flashAt) / s.def.flashTime) - 0.35 * k;
      return { pos: mid.clone().addScaledVector(side, far).setY(mid.y + 1.5), look: mid.clone().setY(mid.y + 1), fov: 48, hide: [] };
    }
    const mid = m.pos.clone().lerp(opp.pos, 0.5), near = smooth((t % 3) / 3);
    return { pos: mid.clone().addScaledVector(side, 3.2 + apart * 0.5 - 0.2 * near).setY(mid.y + 1.5), look: mid.clone().setY(mid.y + 1), fov: 48, hide: [] };
  }

  private begin(cam: THREE.Camera) {
    const { model: m } = this, opp = m.opponent, look = opp.def.look;
    this.filming = true;
    setAxes(this.toOpp, this.side, m.pos, opp.pos, cam);
    const off = opp.pos.clone().addScaledVector(this.toOpp, AWAY);
    this.away = m.arena.standable(off.x, off.z) && m.arena.canWalk(opp.pos, off) ? AWAY : 0;
    this.theirLook = look;
    if (canPose(look)) { // a bitmap: much quicker to draw than the SVG
      const head = look.face!.front!, plain = `${head}#photo`;
      dressFace(head, plain, () => {});
      this.theirLook = { ...look, face: { ...look.face!, front: plain } };
    }
    takePicture(this.photo, this.theirLook, opp.def.aura);
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, on, through } = this, { t } = s, opp = m.opponent;
    this.clock += simDt;

    this.board.visible = on && through !== null && canPose(this.theirLook);
    if (this.board.visible) {
      drawPosing(this.boardCtx, this.theirLook, {
        step: through ? this.step : 0, tired: through ? clamp01((t - s.flashAt + 0.7) / 0.6) : 0, clock: this.clock,
      });
      this.board.material.map!.needsUpdate = true;
      this.board.scale.setScalar(opp.def.look.height ?? 1);
      this.board.position.copy(opp.pos);
      this.board.rotation.y = Math.atan2(cam.position.x - opp.pos.x, cam.position.z - opp.pos.z);
    }

    if (on && t >= s.hitAt) this.smoke(simDt, fx);
    const viewing = t >= s.viewAt && t < s.callAt, flashing = t >= s.flashAt && t < s.hitAt + WHITE;
    if (!this.screen.update(cam, on && (through !== null || viewing || flashing))) return;
    const c = this.screen.ctx;
    if (through !== null) this.finder(c, through);
    else if (flashing) {
      const size = m.def.look.height ?? 1, at = this.onScreen(m.pos.clone().addScaledVector(this.toOpp, 0.82 * size).setY(m.pos.y + 1.46 * size), cam);
      drawFlash(c, at.x, at.y, clamp01((t - s.flashAt - 0.2) / (s.def.flashTime - 0.2)), clamp01((t - s.hitAt) / WHITE), this.clock);
    }
    else drawPhoneInHands(c, m.def.look, this.photo, smooth((t - s.viewAt) / 0.3), this.clock);
  }

  private finder(c: CanvasRenderingContext2D, which: 0 | 1) {
    const { special: s } = this, snap = which ? s.flashAt : s.snapAt, wait = which ? s.def.aimAgainTime : s.def.aimTime;
    drawPhoneFinder(c, s.t >= snap ? 1 : smooth((s.t - snap + wait * 0.22) / (wait * 0.12)), smooth((s.t - snap + 0.12) / 0.1), this.clock);
  }

  /** Coming off them, less and less. */
  private smoke(simDt: number, fx: EffectsView) {
    const { special: s, model: m } = this, opp = m.opponent, size = opp.def.look.height ?? 1;
    if ((this.smokeT -= simDt) > 0 || simDt <= 0) return;
    this.smokeT = 0.07 + 0.12 * clamp01((s.t - s.hitAt) / (s.duration - s.hitAt));
    const lying = s.t > s.thudAt, r = () => Math.random() - 0.5;
    const at = opp.pos.clone().addScaledVector(this.toOpp, r() * (lying ? 1.5 : 0.5)).addScaledVector(this.side, 0.1);
    at.y += lying ? 0.3 : (0.8 + Math.random()) * size;
    fx.add(TEX.dust, at, 0x3b3740, 0.25, 0.95, 0.9, false, new THREE.Vector3(r() * 0.4, 2.2, r() * 0.4));
  }

  /** A spot in the arena → the 1280 × 720 layer, which covers the picture whatever the window's shape. */
  private onScreen(at: THREE.Vector3, cam: THREE.Camera) {
    cam.updateMatrixWorld();
    const { aspect } = cam as THREE.PerspectiveCamera, p = at.project(cam), half = 360 * Math.min(1, 1280 / 720 / aspect);
    return { x: 640 + p.x * aspect * half, y: 360 - p.y * half };
  }
}
