import * as THREE from 'three';
import { FEEL } from '../data/config';
import type { EventBus } from '../core/EventBus';
import type { SpecialClashModel } from '../model/SpecialClashModel';
import type { BlastClashModel } from '../model/BlastClashModel';
import type { HitEvent, MatchEvent } from '../model/events';
import type { FighterModel } from '../model/FighterModel';
import { TEX, type EffectsView } from './EffectsView';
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
      if (e.rapid && e.kind !== 'ko') this.onRapidHit(e.attacker, e.victim);
      else this.onHit(e.attacker, e.victim, e.kind);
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
    events.on('ringOut', (e) => {
      // on the grass: as big as a KO, with bits of turf flying
      const at = e.fighter.pos.clone(); at.y += 0.2;
      this.hitStop = 0.2;
      camera.shake(0.8); camera.punch(0.8);
      fx.dust(at, 16, 1.6);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 3;
        fx.add(TEX.dust, at, 0x4f9a35, 0.22, 0.1, 0.6 + Math.random() * 0.4, false, new THREE.Vector3(Math.cos(a) * v, 2 + Math.random() * 3, Math.sin(a) * v));
      }
      fx.shock(at, 0xffffff, 1.6);
      hud.flash(0.6);
      this.timeScale = FEEL.koSlowMo; this.slowMoT = FEEL.koSlowMoTime;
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
    events.on('specialStart', (e) => {
      // a beat to see it coming: its name on screen, the camera leans in (the model itself stands still: SPECIAL_CLASH.window)
      const f = e.fighter;
      fx.shock(this.waist(f), f.def.aura, 1.8);
      camera.shake(0.2); camera.punch(0.6);
      hud.showCallout(f.index, `${f.special.name}!!`);
    });
    events.on('specialClash', () => {
      const at = this.between();
      fx.spark(at, 0xffffff, 2.4); fx.shock(at, 0xffffff, 2);
      camera.shake(0.6); camera.punch(0.6);
      hud.flash(0.5);
    });
    events.on('specialRound', (e) => {
      const { aura } = e.winner.def, last = !!e.clash.winner;
      this.freeze(0.1);
      fx.shock(this.waist(e.winner), aura, 1.8);
      fx.spark(this.waist(e.winner.opponent), aura, last ? 2.4 : 1.6);
      camera.shake(last ? 0.7 : 0.4);
      hud.flash(last ? 0.5 : 0.25);
      if (last) hud.showCallout(e.winner.index, `${e.winner.special.name}!!`);
    });
    events.on('specialClashDraw', () => {
      const at = this.between();
      fx.spark(at, 0xffffff, 2.4); fx.shock(at, 0xffffff, 2);
      camera.shake(0.6); hud.flash(0.5);
    });
    events.on('crater', (e) => {
      this.freeze(0.12);
      fx.dust(e.pos, 26, 2.4); fx.dust(e.pos, 14, 1.2);
      for (let i = 0; i < 7; i++) { // a cloud that hangs around
        const at = e.pos.clone(); at.x += (Math.random() - 0.5) * 1.8; at.z += (Math.random() - 0.5) * 1.8; at.y += 0.3;
        fx.add(TEX.dust, at, 0xe8dfd0, 0.8, 3, 1.3 + Math.random() * 0.7, false, new THREE.Vector3(0, 0.9, 0));
      }
      fx.shock(e.pos, 0xffffff, 1.6);
      camera.shake(0.9); camera.punch(0.5);
    });
    events.on('arenaBlast', () => {
      // the explosions themselves are drawn by the special's own view
      this.freeze(0.2);
      camera.shake(1); camera.punch(0.5);
      hud.flash(1);
    });
    events.on('clink', (e) => {
      const at = e.fighter.pos.clone().lerp(e.fighter.opponent.pos, 0.5); at.y += 1.62;
      this.freeze(0.1);
      fx.spark(at, 0xffffff, 0.9);
      camera.shake(0.15);
    });
    events.on('raceGo', () => { camera.shake(0.25); hud.flash(0.3); });
    events.on('raceEnd', () => { this.freeze(0.15); camera.shake(0.5); hud.flash(0.5); });
    events.on('drunk', (e) => hud.showCallout(e.fighter.index, 'BÊBADO!!'));
    events.on('fieldLit', () => { camera.shake(0.8); camera.punch(0.4); hud.flash(0.5); });
    events.on('fieldHit', (e) => { // several a second: no freeze-frames
      fx.spark(this.waist(e.fighter), 0xffc46b, 1.2);
      camera.shake(0.18);
    });
    events.on('beamFire', (e) => {
      fx.shock(this.waist(e.fighter), 0xffffff, 1.5);
      camera.shake(0.6);
      hud.flash(0.4);
    });
    events.on('blastSpawn', (e) => {
      fx.spark(e.blast.pos, e.blast.owner.def.aura, 0.8);
      camera.shake(0.12);
    });
    events.on('blastHit', (e) => {
      const color = e.blast.owner.def.aura;
      fx.spark(e.blast.pos, color, 1.8 * e.blast.size);
      fx.shock(e.blast.pos, color, 1.2 * e.blast.size);
    });
    events.on('blastClash', (e) => {
      const at = this.clashPoint(e.clash);
      this.freeze(0.12);
      fx.spark(at, 0xffffff, 2.2); fx.shock(at, 0xffffff, 1.6);
      camera.shake(0.5); camera.punch(0.6);
      hud.flash(0.4);
    });
    events.on('clashWon', (e) => {
      const at = this.clashPoint(e.clash);
      this.freeze(0.12);
      fx.spark(at, e.winner.def.aura, 2.6); fx.shock(at, e.winner.def.aura, 2.2);
      camera.shake(0.6);
      hud.flash(0.4);
      hud.showCallout(e.winner.index, 'CLASH WIN!!');
    });
    events.on('clashDraw', (e) => {
      const at = this.clashPoint(e.clash);
      fx.spark(at, 0xffffff, 2.4); fx.shock(at, 0xffffff, 2);
      camera.shake(0.5);
    });
    events.on('blastFizzle', (e) => fx.spark(e.blast.pos, e.blast.owner.def.aura, 1));
  }

  /** Every frame while two blasts push against each other: rumble, and sparks thrown off where they meet. */
  struggle(clash: BlastClashModel, simDt: number) {
    if (simDt <= 0 || clash.winner) return;
    const { fx, camera } = this, at = this.clashPoint(clash);
    camera.trauma = Math.max(camera.trauma, 0.3);
    camera.punch(0.4);
    for (let i = 0; i < 2; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize().multiplyScalar(4 + Math.random() * 4);
      fx.add(TEX.glow, at, clash.blasts[i].owner.def.aura, 0.3, 0.05, 0.35, true, v);
    }
    if (Math.random() < 0.25) fx.spark(at, 0xffffff, 0.8);
  }

  /** Every frame of a special clash: both pour their ki at each other, and it meets nearer whoever is losing. */
  showdown(clash: SpecialClashModel, simDt: number) {
    if (simDt <= 0) return;
    const { fx, camera, hud: { fighters } } = this, at = this.between((clash.wins[0] - clash.wins[1]) * 0.15);
    camera.trauma = Math.max(camera.trauma, 0.3);
    for (const f of fighters) {
      if (clash.winner && f !== clash.winner) continue;
      const from = this.waist(f); from.y += 0.3;
      from.addScaledVector(this.camera.fwd, -0.3);
      const k = Math.random(), jitter = () => (Math.random() - 0.5) * 0.25;
      const p = from.lerp(at, 0.15 + k * 0.85); p.x += jitter(); p.y += jitter(); p.z += jitter();
      for (let i = 0; i < 2; i++) fx.add(TEX.glow, p, f.def.aura, 0.55, 0.1, 0.3, true, at.clone().sub(p).multiplyScalar(3));
    }
    fx.add(TEX.glow, at, 0xffffff, 0.9, 0.3, 0.12);
    if (Math.random() < 0.25) fx.spark(at, 0xffffff, 0.8);
  }

  /** Chest height between the two; `lean` > 0 = nearer P2. */
  private between(lean = 0) {
    const [a, b] = this.hud.fighters, p = a.pos.clone().lerp(b.pos, 0.5 + lean);
    p.y += 1.2;
    return p.addScaledVector(this.camera.fwd, -0.3);
  }

  private clashPoint(clash: BlastClashModel) {
    return clash.blasts[0].pos.clone().lerp(clash.blasts[1].pos, 0.5).addScaledVector(this.camera.fwd, -0.3);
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

  /** One of a beam's many hits: they come too fast for freeze-frames, so just rattle. */
  private onRapidHit(a: FighterModel, v: FighterModel) {
    this.fx.spark(this.hitPoint(a, v), a.def.aura, 1.1);
    this.camera.shake(0.2);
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
