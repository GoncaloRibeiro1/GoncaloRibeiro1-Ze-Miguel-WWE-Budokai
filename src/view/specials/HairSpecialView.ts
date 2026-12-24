import * as THREE from 'three';
import type { FighterModel } from '../../model/FighterModel';
import type { HairSpecial } from '../../model/specials/HairSpecial';
import type { EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { lerpPose, POSES, SWOON_POSES, type Pose } from '../rig';
import { setAxes } from './axes';
import { FrontStage } from './FrontStage';
import { drawHairScene } from './hairCloseup';
import type { Guest, SpecialView } from './SpecialView';

const FALLS_AT = 0.2;      // when his hair falls over his eyes, and how long that takes
const FALLS_IN = 0.3;
const REACH = 0.32;        // seconds his hand takes to get up there

const smooth = (x: number) => { const k = THREE.MathUtils.clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** Zé Miguel from the front doing his hair, then the opponent, who can't take it. */
export class HairSpecialView implements SpecialView {
  private readonly front: FrontStage;
  private readonly toOpp = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3(0, 0, 1);
  private filming = false;
  private clock = 0;

  constructor(private model: FighterModel, private special: HairSpecial, scene: THREE.Scene) {
    this.front = new FrontStage(model, scene);
  }

  private get onHim() { return this.model.cinematic && this.special.t < this.special.cutAt; }
  private get onThem() { return this.model.cinematic && this.special.t >= this.special.cutAt; }

  pose() { return POSES.idle; } // never seen: he is either drawn from the front or out of the shot

  aura() { return 0; }

  /** Hands to the heart, then the back of a hand to the forehead, and over backwards. */
  guest(): Guest | null {
    if (!this.onThem || !this.filming) return null;
    const { special: s, model: m } = this, P = SWOON_POSES;
    const melt = smooth((s.t - s.cutAt - s.def.swoonTime * 0.5) / 0.25), fall = THREE.MathUtils.clamp((s.t - s.faintAt) / s.def.fallTime, 0, 1);
    let pose: Pose = lerpPose(P.heart, P.heart2, (Math.sin(this.clock * 6) + 1) / 2);
    pose = lerpPose(pose, lerpPose(P.dizzy, P.dizzy2, (Math.sin(this.clock * 9) + 1) / 2), melt);
    return { pose: lerpPose(pose, POSES.down, fall * fall), stage: { pos: m.opponent.pos, facing: this.toOpp.clone().negate() } };
  }

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m } = this, opp = m.opponent;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) { this.filming = true; setAxes(this.toOpp, this.side, m.pos, opp.pos, cam); }
    const front = this.front.shot(cam, s.t / s.cutAt, this.onHim);
    if (front) { // a little further off and higher than usual: his hand goes over his head
      const up = 0.16 * (m.def.look.height ?? 1);
      front.pos.addScaledVector(this.toOpp, 0.3).y += up; front.look.y += up;
      return front;
    }
    // the opponent: closing in on the look on their face, then back and down with them
    const near = smooth((s.t - s.cutAt) / s.def.swoonTime), down = smooth((s.t - s.faintAt) / s.def.fallTime);
    return {
      pos: opp.pos.clone().addScaledVector(this.side, 4.9 - 0.4 * near + 0.3 * down).addScaledVector(this.toOpp, -0.7).setY(opp.pos.y + 1.45 - 0.2 * down),
      look: opp.pos.clone().setY(opp.pos.y + 1.2 - 0.35 * down), fov: 40, hide: [m],
    };
  }

  update(_dt: number, simDt: number, cam: THREE.Camera, _fx: EffectsView) {
    const { special: s, model: m } = this;
    this.clock += simDt;
    if (this.front.update(cam, this.onHim)) {
      const { t } = s;
      drawHairScene(this.front.ctx, m.def.look, {
        down: smooth((t - FALLS_AT) / FALLS_IN),
        reach: smooth((t - s.sweepAt + REACH) / REACH),
        sweep: THREE.MathUtils.clamp((t - s.sweepAt) / s.def.sweepTime, 0, 1),
        charm: THREE.MathUtils.clamp((t - s.sweepAt - s.def.sweepTime * 0.9) / (s.cutAt - s.sweepAt - s.def.sweepTime * 0.9), 0, 1),
        clock: this.clock,
      });
    }
  }
}
