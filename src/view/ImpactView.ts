import { FEEL } from '../data/config';
import type { EventBus } from '../core/EventBus';
import type { HitEvent, MatchEvent } from '../model/events';
import type { FighterModel } from '../model/FighterModel';
import type { EffectsView } from './EffectsView';
import type { FightCamera } from './FightCamera';
import type { HudView } from './HudView';

// ============================================================
//  "Make this moment feel big": turns model events into
//  freeze-frames (hit-stop), KO slow-motion, camera shake and
//  zoom-punch, sparks/dust/shockwaves and the white screen flash.
//  All the per-event feel numbers live here (sound: AudioView).
//
//  The loop asks simTime(dt) how much simulation time to run, so
//  a freeze-frame stops the fight but not the camera or effects.
// ============================================================

export class ImpactView {
  // TODO(online): hit-stop and slow-mo run on real time here; for online play they
  // must be counted in simulation frames so both machines step identically.
  private hitStop = 0;
  private timeScale = 1;
  private slowMoT = 0;

  constructor(
    events: EventBus<MatchEvent>,
    private fx: EffectsView,
    private camera: FightCamera,
    private hud: HudView,
  ) {
    events.on('hit', (e) => {
      this.onHit(e.attacker, e.victim, e.kind);
      if (e.combo >= 2) hud.showCombo(e.attacker.index, e.combo, e.comboDamage);
      if (e.counter) {
        // a little extra on top of the normal hit: longer freeze, red burst, label
        this.freeze(0.09);
        fx.shock(this.hitPoint(e.attacker, e.victim), 0xff4030, 1);
        camera.shake(0.15);
        hud.showCallout(e.attacker.index, 'COUNTER!!');
      }
    });
    events.on('clash', (e) => {
      // fists meet: big white spark between them, nobody hurt
      const at = e.a.pos.clone().lerp(e.b.pos, 0.5);
      at.y = (e.a.pos.y + e.b.pos.y) / 2 + 1.3;
      at.addScaledVector(camera.fwd, -0.3);
      this.freeze(0.1);
      fx.spark(at, 0xffffff, 2.2);
      fx.spark(at, 0x9fd8ff, 1.4);
      fx.shock(at, 0xffffff, 1.3);
      camera.shake(0.4); camera.punch(0.35);
      hud.flash(0.3);
    });
    events.on('reversal', (e) => {
      const f = e.fighter, color = f.def.aura;
      this.freeze(0.12);
      fx.shock(this.waist(f), color, 1.6);
      fx.spark(this.hitPoint(e.attacker, f), color, 1.6);
      camera.shake(0.3); camera.punch(0.3);
      hud.flash(0.2);
      hud.showCallout(f.index, 'REVERSAL!!');
    });
    events.on('teleport', (e) => {
      // a blink: a burst where they were, another where they are, and a beat to react
      const f = e.fighter, color = f.def.aura;
      const from = e.from.clone(); from.y += 0.9;
      this.freeze(0.06);
      fx.shock(from, color, 0.9);
      fx.spark(from, 0xffffff, 0.8);
      fx.shock(this.waist(f), color, 0.6);
    });
    events.on('rope', () => {
      camera.shake(0.3); camera.punch(0.25);
      this.freeze(0.05);
    });
    events.on('land', (e) => {
      fx.dust(e.fighter.pos, e.hard ? 10 : 6, e.hard ? 1.3 : 0.9);
      if (e.hard) camera.shake(0.35);
    });
    events.on('jumpLand', (e) => this.dust(e.fighter, 0.4));
    events.on('quickRise', (e) => this.dust(e.fighter, 0.9)); // a kick-up off the mat
    events.on('dash', (e) => {
      const f = e.fighter;
      if (f.grounded) this.dust(f, e.homing ? 0.8 : 0.5);
      if (e.homing) fx.shock(this.waist(f), f.def.aura, 0.55); // ki burst at launch
    });
    events.on('takeoff', (e) => {
      fx.shock(this.waist(e.fighter), e.fighter.def.aura, 0.7);
      fx.spark(this.waist(e.fighter), e.fighter.def.aura, 0.6);
    });
    events.on('blastSpawn', (e) => {
      fx.spark(e.blast.pos, e.blast.owner.def.aura, 0.8);
      camera.shake(0.12);
    });
    events.on('blastHit', (e) => {
      const color = e.blast.owner.def.aura;
      fx.spark(e.blast.pos, color, 1.8);
      fx.shock(e.blast.pos, color, 1.2);
    });
    events.on('blastFizzle', (e) => fx.spark(e.blast.pos, e.blast.owner.def.aura, 1));
  }

  /** New round: back to normal speed. */
  reset() { this.timeScale = 1; this.slowMoT = 0; }

  /** Real seconds → simulation seconds to run this frame (0 during a freeze-frame). */
  simTime(dt: number): number {
    if (this.slowMoT > 0) { this.slowMoT -= dt; if (this.slowMoT <= 0) this.timeScale = 1; }
    if (this.hitStop > 0) { this.hitStop -= dt; return 0; }
    return dt * this.timeScale;
  }

  /** Speed for particles: slowed (not frozen) in a freeze-frame, slowed in KO slow-mo. */
  get effectsScale() { return this.hitStop > 0 ? 0.3 : this.timeScale; }

  private freeze(t: number) { this.hitStop = Math.max(this.hitStop, t); }

  private dust(f: FighterModel, amount: number) { this.fx.dust(f.pos, Math.round(4 * amount + 2), amount); }

  private waist(f: FighterModel) { const p = f.pos.clone(); p.y += 0.9; return p; }

  private hitPoint(a: FighterModel, v: FighterModel) {
    const p = a.pos.clone().lerp(v.pos, 0.7);
    p.y = v.pos.y + 1.25;
    // nudge toward the camera so the spark draws in front of the body
    p.addScaledVector(this.camera.fwd, -0.3);
    return p;
  }

  private onHit(a: FighterModel, v: FighterModel, kind: HitEvent) {
    const { fx, camera, hud } = this;
    const at = this.hitPoint(a, v);
    switch (kind) {
      case 'block':
        this.freeze(0.04);
        fx.spark(at, 0x6fb8ff, 0.7);
        break;
      case 'light':
        this.freeze(FEEL.hitStopLight);
        camera.shake(FEEL.shakeLight); camera.punch(FEEL.zoomKickLight);
        fx.spark(at, 0xffe27a, 0.9);
        break;
      case 'heavy':
      case 'launch':
        this.freeze(FEEL.hitStopHeavy);
        camera.shake(FEEL.shakeHeavy); camera.punch(FEEL.zoomKickHeavy);
        fx.spark(at, 0xffa020, 1.5);
        fx.shock(at, 0xffffff, 0.8);
        hud.flash(0.25);
        break;
      case 'ko':
        this.hitStop = 0.22;
        camera.shake(0.8); camera.punch(1);
        fx.spark(at, 0xff5020, 2.2);
        fx.shock(at, 0xffffff, 1.4);
        hud.flash(0.7);
        this.timeScale = FEEL.koSlowMo; this.slowMoT = FEEL.koSlowMoTime;
        break;
    }
  }
}
