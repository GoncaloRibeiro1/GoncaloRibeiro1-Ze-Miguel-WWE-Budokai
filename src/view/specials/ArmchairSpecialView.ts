import * as THREE from 'three';
import { RING } from '../../data/config';
import type { FighterModel } from '../../model/FighterModel';
import type { ArmchairSpecial } from '../../model/specials/ArmchairSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { CHAIR_POSES, lerpPose, type Pose } from '../rig';
import { Armchair } from './armchair';
import { setAxes } from './axes';
import type { SpecialView } from './SpecialView';

const SKY = 12;            // metres up, where the chair appears
const FALL = 0.75;         // seconds of the drop in which it can be seen
const LIE_Y = 0.33;        // how high he lies, above the mat
const LIE_BACK = 0.12;     // …and how far back in the seat
const Z_COUNT = 4, Z_LIFE = 2.6;

const smooth = (x: number) => { const k = THREE.MathUtils.clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const camRight = new THREE.Vector3();

/** The armchair, its shadow, Zé's nap in it (seen by a cutscene camera) and the Zs. */
export class ArmchairSpecialView implements SpecialView {
  private chair: Armchair;
  private shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private zs: THREE.Sprite[];
  private clock = 0;
  private filming = false;
  private toOpp = new THREE.Vector3(1, 0, 0);
  private side = new THREE.Vector3(0, 0, 1);
  private front = new THREE.Vector3(-1, 0, 0);

  constructor(private model: FighterModel, private special: ArmchairSpecial, scene: THREE.Scene) {
    this.chair = new Armchair(scene);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.visible = false;
    scene.add(this.shadow);
    this.zs = Array.from({ length: Z_COUNT }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Z_TEX, transparent: true, depthWrite: false, depthTest: false, fog: false }));
      s.renderOrder = 20; s.visible = false;
      scene.add(s);
      return s;
    });
  }

  /** 0 = standing in front of the chair, 1 = lying in it. */
  private get lying() {
    const { special: s } = this;
    if (!s.caught) return 0;
    return smooth((s.t - s.lieAt) / (s.sleepAt - s.lieAt)) * (1 - smooth((s.t - s.wakeAt - 0.25) / (s.endAt - s.wakeAt - 0.25)));
  }
  private get asleep() { const { special: s } = this; return s.cinematic && s.t >= s.sleepAt - 0.15 && s.t < s.wakeAt; }

  // ---------------- Zé ----------------

  pose(clock: number): Pose {
    const { special: s } = this, P = CHAIR_POSES;
    if (!s.landed) return P.call;
    if (!s.caught) return P.oops;
    if (s.over || s.t < s.walkAt) return P.wait;
    if (s.t < s.lieAt) return lerpPose(P.strollA, P.strollB, (Math.sin((s.t - s.walkAt) * 7) + 1) / 2);
    if (s.t >= s.wakeAt) return s.t < s.wakeAt + 0.4 ? P.stretch : P.wait;
    return this.lying > 0.25 ? lerpPose(P.lie, P.lieIn, (Math.sin(clock * 2.4) + 1) / 2) : P.wait;
  }

  look() {
    const look = this.model.def.look, asleep = look.face?.asleep;
    return asleep && this.asleep ? { ...look, face: { ...look.face!, side: asleep } } : look;
  }

  aura() { return this.special.landed ? 0 : 1; } // nothing calmer than a man with an armchair

  stage() {
    const { special: s, model: m } = this;
    if (!s.cinematic || s.t < s.lieAt) return null;
    const k = this.lying, seat = s.chair.clone().addScaledVector(this.front, -LIE_BACK).setY(RING.matY + LIE_Y);
    const pos = m.pos.clone().lerp(seat, k);
    pos.y += Math.sin(k * Math.PI) * 0.25; // hops in
    return { pos, facing: this.front }; // his back to the chair
  }

  // ---------------- cutscene camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) { this.filming = true; setAxes(this.toOpp, this.side, m.pos, s.chair, cam); }
    const from = (at: THREE.Vector3, back: number, along: number, y: number) =>
      at.clone().addScaledVector(this.side, back).addScaledVector(this.toOpp, along).setY(RING.matY + y);
    const show = (pos: THREE.Vector3, look: THREE.Vector3, fov = 36): Shot => ({ pos, look, fov, hide: [] });
    const { t, chair } = s;

    if (t < s.walkAt) { // the wreck, from low down
      const k = 1 - (s.walkAt - t) / s.def.impactHold;
      return show(from(chair, 4 - 0.3 * k, -1.2, 0.75), from(chair, 0, 0, 0.75));
    }
    if (t < s.lieAt) return show(from(m.pos, 5, 0.9, 1.35), from(m.pos, 0, 0.6, 1.2)); // strolling along with him
    const asleep = t - s.sleepAt, third = s.def.sleepTime / 3;
    if (asleep > third && asleep < third * 2) { // his face
      const k = asleep / third - 1, head = from(chair, 0, 0.85, 1.15);
      return show(head.clone().addScaledVector(this.side, 2.6 - 0.3 * k).setY(RING.matY + 1.5), head.clone().setY(RING.matY + 1.62), 36);
    }
    if (asleep >= third * 2 && t < s.wakeAt) { // a whole arena, waiting
      const k = asleep / third - 2;
      return show(from(chair, 8.4 + 0.8 * k, -1.5, 3.1), from(chair, 0, 0, 0.9), 40);
    }
    const k = smooth(asleep / third) * (t < s.wakeAt ? 1 : 0); // wider while he is on his feet
    return show(from(chair, 5.3 - 1 * k, -0.4, 1.5), from(chair, 0, -0.2, 1.2));
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, chair } = this;
    const active = m.state === 'special' && !s.over;
    this.clock += simDt;
    camRight.set(1, 0, 0).applyQuaternion(cam.quaternion);

    const left = s.def.dropTime - s.t;
    this.shadow.visible = active && !s.landed;
    if (this.shadow.visible) {
      const k = THREE.MathUtils.clamp(s.t / s.def.dropTime, 0, 1);
      this.shadow.position.copy(s.chair); this.shadow.position.y += 0.016;
      this.shadow.scale.setScalar(0.45 + 0.55 * k);
      this.shadow.material.opacity = 0.35 + 0.65 * k;
    }

    const visible = active && (s.landed || left < FALL);
    if (chair.group.visible && !visible) { // called off, or done with: gone in a cloud of dust
      const at = chair.group.position.clone(); at.y = Math.max(at.y, RING.matY);
      fx.dust(at, 16, 1.6);
    }
    chair.group.visible = visible;
    if (visible) {
      if (!s.landed) this.front.subVectors(m.pos, s.chair).setY(0).normalize(); // it faces him
      else if (s.caught) this.front.copy(s.dir).negate();
      const k = s.landed ? 1 : 1 - left / FALL;
      chair.place(s.chair, this.front, s.landed ? 0 : Math.max(0.01, SKY * (1 - k * k)), (1 - k) * 1.6, this.lying);
    }
    this.drawZs();
  }

  /** Zs drift up from his head, one after the other. */
  private drawZs() {
    const { special: s } = this, t = s.t - s.sleepAt, head = s.chair.clone().addScaledVector(this.front, -0.95).setY(RING.matY + 1.45);
    this.zs.forEach((z, i) => {
      const age = t - (i * Z_LIFE) / Z_COUNT, k = (age % Z_LIFE) / Z_LIFE;
      z.visible = this.asleep && age >= 0;
      if (!z.visible) return;
      z.position.copy(head).addScaledVector(camRight, Math.sin(k * 7 + i) * 0.12 + k * 0.25);
      z.position.y += k * 0.7;
      z.scale.setScalar(0.16 + 0.34 * k);
      z.material.rotation = Math.sin(k * 6 + i) * 0.25;
      z.material.opacity = Math.min(1, k * 8) * Math.min(1, (1 - k) * 3);
    });
  }
}

const Z_TEX = (() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  c.font = `italic 900 112px 'Arial Black', Impact, 'DejaVu Sans', sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = 16; c.strokeStyle = '#0b0b12'; c.strokeText('Z', 62, 68);
  c.fillStyle = '#fff'; c.fillText('Z', 62, 68);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
