import * as THREE from 'three';
import type { FighterModel } from '../../model/FighterModel';
import type { WarmupSpecial } from '../../model/specials/WarmupSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { BeamSpecialView } from './BeamSpecialView';
import { UNIT } from './frontBody';
import { FrontStage } from './FrontStage';
import type { SpecialView } from './SpecialView';
import { CHEST, drawWarmup } from './warmupCloseup';

const STEP = 1 / 60;
const BLEND = 0.12;        // seconds his hands take from one thing to the next
const CLICK = 0.17;         // seconds a finger snap shows
const RUB_BALL = 34, OPEN_BALL = 118; // radius of the ball between his hands, and with his arms open

const smooth = (x: number) => { const k = THREE.MathUtils.clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const centre = new THREE.Vector3(), spot = new THREE.Vector3(), camRight = new THREE.Vector3();

/** The cutscene (Pedro from the front, warming up); from there on it's the default beam's looks. */
export class WarmupSpecialView implements SpecialView {
  private readonly beam: BeamSpecialView;
  private readonly front: FrontStage;
  private opened = false;
  private clock = 0;

  constructor(private model: FighterModel, private special: WarmupSpecial, scene: THREE.Scene) {
    this.beam = new BeamSpecialView(model, special.beam, scene, true);
    this.front = new FrontStage(model, scene);
  }

  pose(clock: number) { return this.beam.pose(clock); }

  shot(cam: THREE.Camera): Shot | null { return this.front.shot(cam, this.special.t / this.special.cutsceneEnd); }

  update(dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { model: m, special: s } = this;
    this.clock += simDt;
    if (!this.front.update(cam)) { this.opened = false; this.beam.update(dt, simDt, cam, fx); return; }

    const { t, def } = s, phase = t / def.hopTime;
    const sinceLanding = t % def.hopTime, landed = Math.floor(phase);
    const clicking = landed > def.looseHops && landed <= def.looseHops + def.snapHops;
    const rub = smooth((t - s.rubAt) / BLEND), open = smooth((t - s.openAt) / BLEND);
    drawWarmup(this.front.ctx, m.def.look, {
      hop: t < s.openAt ? Math.sin((phase % 1) * Math.PI) : 0,
      snap: smooth((t - s.snapAt) / BLEND),
      click: clicking ? Math.max(0, 1 - sinceLanding / CLICK) : 0,
      rub, open, slide: Math.sin((t - s.rubAt) * 32),
      ball: smooth((t - s.rubAt - 0.3) / (s.openAt - s.rubAt - 0.3)) * RUB_BALL + smooth((t - s.openAt) / (def.openTime * 0.7)) * (OPEN_BALL - RUB_BALL),
      color: m.def.aura, clock: this.clock,
    });
    centre.copy(m.pos).addScaledVector(this.front.toOpp, 0.25); centre.y += (-CHEST / UNIT) * this.front.size;
    if (t >= s.openAt && !this.opened) { this.opened = true; fx.shock(centre, m.def.aura, 1.6); fx.spark(centre, 0xffffff, 1.4); }
    if (t < s.rubAt + 0.3) return;
    // ki drawn in to the ball from all around
    camRight.set(1, 0, 0).applyQuaternion(cam.quaternion);
    for (let n = Math.round(simDt / STEP); n > 0; n--) {
      const a = Math.random() * Math.PI * 2, r = (0.8 + Math.random() * 0.6) * this.front.size;
      spot.copy(centre).addScaledVector(camRight, Math.cos(a) * r); spot.y += Math.sin(a) * r;
      fx.add(TEX.glow, spot, m.def.aura, 0.22, 0.05, 0.25, true, centre.clone().sub(spot).multiplyScalar(4));
    }
  }
}
