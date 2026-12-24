import * as THREE from 'three';
import type { FighterModel } from '../../model/FighterModel';
import type { LateSpecial } from '../../model/specials/LateSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { CHAIR_POSES, LATE_POSES, lerpPose, POSES, RIG_GROUND, type Pose } from '../rig';
import { add, mul, v, type Joints } from '../rigMath';
import type { Look } from '../../data/characters';
import { setAxes } from './axes';
import { drawWine, FamilyDinner } from './familyDinner';
import { drawBeard, drawCane, drawSnowCap } from './oldAge';
import { drawWeather, litter, ScreenLayer } from './seasons';
import type { Guest, SpecialView } from './SpecialView';

const WALK_IN = 3.1;       // metres away the opponent comes from, and so does he: out of the picture
const ROOM = 0.7;          // metres from each of them to their end of the table
const CHANGE = 0.35;       // seconds one season takes to turn into the next

const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const wave = (x: number) => (Math.sin(x) + 1) / 2;

/** Everybody growing old round the dinner table until Zé Miguel deigns to turn up. No words: the picture says it. */
export class LateSpecialView implements SpecialView {
  private readonly dinner: FamilyDinner;
  private readonly screen: ScreenLayer;
  private readonly floors: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  private readonly toOpp = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3(0, 0, 1);
  private readonly mid = new THREE.Vector3();
  private filming = false;
  private clinked = false;
  private clock = 0;

  constructor(private model: FighterModel, private special: LateSpecial, scene: THREE.Scene) {
    this.dinner = new FamilyDinner(scene);
    this.screen = new ScreenLayer(scene);
    this.floors = special.def.seasons.map((id) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), new THREE.MeshBasicMaterial({ map: litter(id), transparent: true, depthWrite: false }));
      m.renderOrder = 1; m.visible = false;
      scene.add(m);
      return m;
    });
  }

  reset() { this.dinner.hide(); this.filming = false; }

  private get on() { return this.model.cinematic && this.filming; }
  /** 0 = as young as ever, 1 = ancient. */
  private get age() { const { special: s } = this; return clamp01(((s.t - s.waitAt) / (s.strollAt - s.waitAt) - 0.3) / 0.62); }
  /** Glasses up. */
  private get toast() { const { special: s } = this; return smooth((s.t - s.toastAt) / s.def.raiseTime); }
  private get snow() { const { special: s } = this; return s.t < s.goneAt ? clamp01((s.t - s.waitAt) / s.def.seasonTime - (s.def.seasons.length - 1)) : 0; }

  // ---------------- Zé Miguel ----------------

  /** He knows perfectly well what time it is. */
  pose(clock: number): Pose {
    const { special: s, toast } = this, P = LATE_POSES;
    const walk = lerpPose(CHAIR_POSES.strollA, CHAIR_POSES.strollB, wave(clock * 5));
    const stand = lerpPose(P.host, P.host2, wave(clock * 2.4));
    return lerpPose(lerpPose(walk, stand, smooth((s.t - s.toastAt + 0.35) / 0.35)), P.cheers, s.t < s.goneAt + 0.5 ? toast : 0);
  }

  prop(ctx: CanvasRenderingContext2D, joints: Joints) {
    const { special: s, model: m } = this;
    if (s.t > s.toastAt - 0.2 && s.t < s.goneAt) glass(ctx, joints, m.def.look, m.def.juice);
  }

  aura() { return 0; }

  stage() {
    if (!this.on) return null;
    const { special: s, model: m } = this, k = clamp01((s.t - s.strollAt) / (s.toastAt - 0.2 - s.strollAt));
    return { pos: m.pos.clone().addScaledVector(this.toOpp, -WALK_IN * (1 - k)), facing: this.toOpp };
  }

  // ---------------- the opponent ----------------

  guest(): Guest | null {
    if (!this.on) return null;
    const { special: s, model: m, clock, age, toast, snow } = this, opp = m.opponent, P = LATE_POSES;
    const come = clamp01(s.t / (s.waitAt - 0.1)), fall = clamp01((s.t - s.goneAt) / s.def.fallTime), old = s.season === s.def.seasons.length - 1;
    let pose: Pose;
    if (come < 1) pose = lerpPose(P.walkA, P.walkB, wave(clock * 9));
    else if (old) pose = lerpPose(P.old, P.old2, wave(clock * 2.4));
    else pose = s.season === 1 ? lerpPose(P.tired, P.tired2, wave(clock * 3)) : lerpPose(P.host, P.wait, wave(clock * 4));
    pose = lerpPose(pose, P.oldCheers, toast);
    return {
      pose: lerpPose(pose, POSES.down, fall * fall),
      stage: { pos: opp.pos.clone().addScaledVector(this.toOpp, WALK_IN * (1 - come)), facing: this.toOpp.clone().negate() },
      prop: (ctx, joints) => {
        const L = opp.def.look;
        drawBeard(ctx, joints, L, age, Math.sin(clock * 2.2) * 3 * age);
        drawSnowCap(ctx, joints, L, snow);
        if (s.t >= s.goneAt || come < 1) return;
        if (old && toast < 0.1) drawCane(ctx, hands(joints, L), RIG_GROUND);
        else glass(ctx, joints, L, opp.def.juice);
      },
    };
  }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this, opp = m.opponent;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) {
      this.filming = true;
      this.clinked = false;
      setAxes(this.toOpp, this.side, m.pos, opp.pos, cam);
      this.mid.copy(m.pos).lerp(opp.pos, 0.5).setY(opp.pos.y);
      this.dinner.lay(Math.max(1.2, m.pos.distanceTo(opp.pos) - ROOM * 2), [m.def.id, opp.def.id]);
    }
    const near = smooth(s.t / s.strollAt), { mid } = this;
    return {
      pos: mid.clone().addScaledVector(this.side, 5.4 - 0.7 * near).setY(mid.y + 1.75), look: mid.clone().setY(mid.y + 1.2), fov: 48,
      hide: s.t < s.strollAt ? [m] : [],
    };
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, on, mid } = this, { seasons, seasonTime } = s.def, laid = on && s.t < s.goneAt;
    this.clock += simDt;
    if (this.dinner.visible && !laid) { // gone in a puff
      this.dinner.hide();
      for (const k of on ? [-1.2, -0.6, 0, 0.6, 1.2] : []) {
        const at = mid.clone().addScaledVector(this.toOpp, k).addScaledVector(this.side, 0.5);
        fx.dust(at, 5, 1);
        for (const y of [0.5, 1.2]) fx.add(TEX.dust, at.clone().setY(at.y + y), 0xffffff, 1.1, 2.2, 0.55, false);
      }
    }
    if (laid) {
      this.dinner.show(mid, Math.atan2(this.side.x, this.side.z), {
        age: this.age, snow: this.snow, toast: this.toast, party: Math.max(1 - this.age * 1.15, this.toast * 0.5, 0), clock: this.clock,
      });
      if (!this.clinked && s.t >= s.clinkAt) { // a sparkle on every glass
        this.clinked = true;
        for (const k of [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5]) fx.spark(mid.clone().addScaledVector(this.toOpp, k).addScaledVector(this.side, 0.15).setY(mid.y + 1.55), 0xffe9a0, 0.4);
      }
    }

    /** How much of season `i` there is now: they fade into each other, and the last one stays until dinner is gone. */
    const from = (i: number) => s.t - s.waitAt - i * seasonTime;
    const share = (i: number) => (laid ? clamp01(from(i) / CHANGE) * (i < seasons.length - 1 ? 1 - clamp01(from(i + 1) / CHANGE) : 1) : 0);
    this.floors.forEach((f, i) => {
      f.visible = share(i) > 0;
      if (!f.visible) return;
      f.rotation.set(-Math.PI / 2, 0, Math.atan2(this.side.x, this.side.z));
      f.position.copy(mid).y = m.arena.floorAt(mid) + 0.008 + i * 0.001;
      f.material.opacity = share(i) * clamp01((from(i) / seasonTime) * 1.3);
    });
    if (this.screen.update(cam, laid)) seasons.forEach((id, i) => drawWeather(this.screen.ctx, id, share(i), this.clock));
  }
}

/** The near hand where the detailed bodies draw it. */
function hands(j: Joints, L: Look): Joints {
  if (!L.outfit && !L.gear && !L.fur) return j;
  const dx = j.shoulder.x - j.hip.x, dy = j.shoulder.y - j.hip.y, n = Math.hypot(dx, dy) || 1;
  return { ...j, handF: add(j.handF, mul(v(-dy / n, dx / n), -10 * L.bulk * 0.86)) };
}
function glass(ctx: CanvasRenderingContext2D, j: Joints, L: Look, juice?: boolean) {
  const { handF } = hands(j, L);
  ctx.save(); ctx.translate(handF.x + 4, handF.y - 2); drawWine(ctx, 0.42, juice); ctx.restore();
}
