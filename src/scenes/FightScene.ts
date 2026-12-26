import * as THREE from 'three';
import type { CharacterDef } from '../data/characters';
import { EventBus } from '../core/EventBus';
import type { Scene } from '../core/Scene';
import { Match, type MatchRules } from '../model/Match';
import type { FighterModel } from '../model/FighterModel';
import type { KiBlastModel } from '../model/KiBlastModel';
import type { SpecialMove } from '../model/specials/SpecialMove';
import type { FighterInput } from '../model/FighterInput';
import type { MatchEvent } from '../model/events';
import type { ArenaDef } from '../data/arenas';
import { createArenaView } from '../view/arenas';
import type { ArenaView } from '../view/arenas/ArenaView';
import { disposeScene } from '../view/toon';
import { FightCamera } from '../view/FightCamera';
import { BystanderView, type Bystander } from '../view/BystanderView';
import { TransformView } from '../view/TransformView';
import { FighterView } from '../view/FighterView';
import { createSpecialView } from '../view/specials';
import type { SpecialView } from '../view/specials/SpecialView';
import { KiBlastView } from '../view/KiBlastView';
import { EffectsView } from '../view/EffectsView';
import { HudView } from '../view/HudView';
import { ImpactView } from '../view/ImpactView';
import { ShowdownView } from '../view/ShowdownView';
import { ClashPromptView } from '../view/ClashPromptView';
import { AudioView } from '../view/AudioView';
import { emptyIntent, type IController, type Intent } from '../controller/IController';

// ============================================================
//  FightScene: one fight. Owns the Match (model), its views and
//  the two controllers, and runs the fixed-step simulation.
//  Views react to the Match through its event bus; the loop only
//  reads ImpactView's time control. Which controllers and fighters
//  take part is decided by whoever creates the scene (main.ts).
// ============================================================

const STEP = 1 / 60;
const BANNER_AT = 1.3; // seconds after the knock-out until "K.O.!" shows
const FIGHT_END = BANNER_AT + 2; // ...and until what comes after the fight (FightSetup.onFinished)
const SCUFFLE_END = 2.4; // the same for a scuffle (MatchRules.firstPunch), which has no banner
const INTRO_TIME = 1; // seconds the intro text stays up; nobody moves until it's gone

/** Builds the controller for fighter `me`. Gets model objects only, never the camera. */
export type ControllerFactory = (me: FighterModel, opp: FighterModel) => IController;

export interface FightSetup {
  fighters: [CharacterDef, CharacterDef];
  arena: ArenaDef;
  p1: ControllerFactory;
  p2: ControllerFactory;
  /** No sound: the demo fight behind the title. */
  silent?: boolean;
  /** The fight is over and the winner has had a moment to celebrate: what comes next. Called once, by itself, with the winner (0 or 1). */
  onFinished: (winner: 0 | 1) => void;
  rules?: MatchRules;
  /** Shown big at the start of the fight. */
  intro?: string;
  /** People watching: only drawn. */
  bystanders?: readonly Bystander[];
  /** `player` (0 or 1) pressed Start / Esc during the fight. */
  onPause?: (player: number) => void;
}

export class FightScene implements Scene {
  scene = new THREE.Scene();
  events = new EventBus<MatchEvent>();
  camera: FightCamera;
  arena: ArenaView;
  fx: EffectsView;
  hud: HudView;
  impact: ImpactView;
  audio: AudioView | null;
  clashPrompt = new ClashPromptView();
  showdown: ShowdownView;
  match: Match;
  views: FighterView[];
  /** Every form of a fighter has its special, and each special its view: the ones in use are `specialViews`. */
  private readonly viewOf = new Map<SpecialMove, SpecialView>();
  private transforms: TransformView[];
  blastViews = new Map<KiBlastModel, KiBlastView>();
  p1: IController;
  p2: IController;

  private acc = 0;
  private bystanders: BystanderView[];
  private overT = 0;
  private finished = false; // onFinished was called
  private introT = 0;
  /** Presses made during a frame with no simulation step (freeze-frame), per player. */
  private carry: [FighterInput | null, FighterInput | null] = [null, null];

  constructor(private setup: FightSetup) {
    this.arena = createArenaView(this.scene, this.events, setup.arena);
    this.fx = new EffectsView(this.scene);
    this.camera = new FightCamera(innerWidth / innerHeight, setup.arena);

    this.match = new Match(setup.fighters[0], setup.fighters[1], setup.arena, this.events, Math.floor(Math.random() * 2 ** 32), setup.rules);
    for (const f of this.match.fighters) for (const s of f.specials) if (!this.viewOf.has(s.special)) this.viewOf.set(s.special, createSpecialView(f, this.scene, s));
    this.views = this.match.fighters.map((f, i) => new FighterView(f, this.specialViews[i], this.specialViews[1 - i], this.scene, this.events));
    this.transforms = this.views.filter((v) => v.model.hasForm).map((v) => new TransformView(v, this.scene, this.events));
    this.events.on('transform', () => this.useSpecials());
    this.bystanders = (setup.bystanders ?? []).map((b) => new BystanderView(b, this.scene, this.match.arena));
    this.hud = new HudView(this.match.fighters);
    this.showdown = new ShowdownView(this.match.fighters);
    this.impact = new ImpactView(this.events, this.fx, this.camera, this.hud);
    this.audio = setup.silent ? null : new AudioView(this.events, this.match.fighters);
    this.p1 = setup.p1(this.match.p1, this.match.p2);
    this.p2 = setup.p2(this.match.p2, this.match.p1);

    // ki blasts get a view for as long as they fly
    this.events.on('blastSpawn', (e) => this.blastViews.set(e.blast, new KiBlastView(e.blast, this.scene)));
    this.events.on('blastHit', (e) => this.removeBlastView(e.blast));
    this.events.on('blastFizzle', (e) => this.removeBlastView(e.blast));

    this.reset();
  }

  reset() {
    this.match.reset();
    this.arena.reset();
    for (const v of this.blastViews.values()) v.dispose();
    this.blastViews.clear();
    for (const v of this.views) v.reset();
    for (const v of this.viewOf.values()) { v.reset?.(); v.update(0, 0, this.camera.cam, this.fx); } // nothing left on screen of a form that's gone
    for (const v of this.transforms) v.reset();
    this.useSpecials();
    this.overT = 0;
    this.finished = false;
    this.carry = [null, null];
    this.impact.reset();
    this.hud.hideBanner();
    this.introT = this.setup.intro ? INTRO_TIME : 0;
    if (this.setup.intro) this.hud.showIntro(this.setup.intro);
    this.camera.snap(this.match.p1.pos, this.match.p2.pos);
  }

  private get specialViews() { return this.match.fighters.map((f) => this.viewOf.get(f.special)!); }

  private useSpecials() { const s = this.specialViews; this.views.forEach((v, i) => v.use(s[i], s[1 - i])); }

  resize(width: number, height: number) {
    this.camera.cam.aspect = width / height;
  }

  /** Release what this fight put on the GPU (its event bus and subscriptions just go with it).
   *  Textures shared between fights (effects) are uploaded again when next drawn. */
  exit() {
    this.hud.letterbox(false);
    this.clashPrompt.hide();
    this.showdown.hide();
    disposeScene(this.scene);
  }

  private removeBlastView(b: KiBlastModel) {
    this.blastViews.get(b)?.dispose();
    this.blastViews.delete(b);
  }

  // ---------------- input ----------------
  /** Intent → world-space FighterInput. Only camera-space Intents are rotated
   *  (the model never sees the camera); world-space ones (CPU) pass through. */
  private toWorld(it: Intent, from: IController): FighterInput {
    let moveX = it.x, moveZ = it.y;
    if (it.space === 'camera') {
      const r = this.camera.right, f = this.camera.fwd;
      moveX = r.x * it.x + f.x * it.y;
      moveZ = r.z * it.x + f.z * it.y;
    }
    return {
      moveX, moveZ,
      punch: it.punch, kick: it.kick, ki: it.ki, jump: it.jump, dash: it.dash,
      block: it.block, charge: it.charge, ascend: it.ascend, descend: it.descend, transform: it.transform,
      tapped: it.tapped, onPad: from.device === 'pad',
    };
  }

  // ---------------- loop ----------------
  update(dt: number) {
    const match = this.match;

    const pIn = this.p1.read(dt);
    const p2Raw = this.p2.read(dt);
    const scuffle = this.setup.rules?.firstPunch;
    if (!this.finished && this.overT > (scuffle ? SCUFFLE_END : FIGHT_END)) {
      this.finished = true;
      this.setup.onFinished(match.winner === match.p2 ? 1 : 0);
      return; // this scene may be gone by now
    }
    const waiting = this.introT > 0;
    const cIn = !match.over ? p2Raw : emptyIntent();
    if (!match.over && (pIn.start || cIn.start) && this.setup.onPause) {
      this.setup.onPause(pIn.start ? 0 : 1);
      return; // frozen from this very frame
    }
    const p1In = withCarried(this.toWorld(match.over || waiting ? emptyIntent() : pIn, this.p1), this.carry[0]);
    const p2In = withCarried(this.toWorld(waiting ? emptyIntent() : cIn, this.p2), this.carry[1]);

    if (waiting && (this.introT -= dt) <= 0) this.hud.hideBanner();

    // freeze-frames (hit-stop) and KO slow-mo come from ImpactView
    const sim = this.impact.simTime(dt);
    if (match.over && !match.winner?.cutscene) { // a knock-out in the middle of a cutscene: it plays to the end first
      this.overT += dt;
      if (!scuffle && this.overT > BANNER_AT && !this.hud.bannerShown && match.winner) {
        this.hud.showWinner(match.winner.def.name, match.wonByRingOut ? 'RING OUT!' : 'K.O.!');
        match.celebrate();
      }
    }

    let steps = 0;
    this.acc += sim;
    while (this.acc >= STEP) {
      // "pressed" buttons only count on the first sub-step
      const first = steps === 0;
      match.step(STEP, first ? p1In : releasePresses(p1In), first ? p2In : releasePresses(p2In));
      this.acc -= STEP;
      steps++;
    }
    const simDt = steps * STEP; // simulation time that passed this frame
    // no step ran (hit-stop freeze): keep this frame's presses for the next step, don't drop them
    this.carry = steps === 0 ? [p1In, p2In] : [null, null];

    const dashing = match.fighters.some((f) => f.state === 'dash' && f.dashKind === 'homing');
    this.camera.update(dt, match.p1.pos, match.p2.pos, dashing);
    // a special's cutscene (or a transformation) takes over the camera
    const shot = [...this.transforms, ...this.specialViews].map((v) => v.shot?.(this.camera.cam) ?? null).find((s) => s !== null);
    if (shot) this.camera.film(shot);
    this.hud.letterbox((!!shot && shot.bars !== false) || !!match.specialClash);
    for (const v of this.views) v.hidden = shot?.hide.includes(v.model) ?? false;
    for (const f of match.fighters) if (f.transforming) this.impact.surge(f, simDt);
    if (match.clash) this.impact.struggle(match.clash, simDt);
    this.showdown.update(dt, match.specialClash);
    this.clashPrompt.update(match.race, match.specialClash?.wins ?? null, [this.p1.device, this.p2.device]);
    this.fx.update(dt * this.impact.effectsScale);
    this.arena.update(dt, this.camera.cam.position, [match.p1.pos, match.p2.pos], shot?.look);
    for (const v of this.views) v.update(dt, simDt, this.camera.cam, this.camera.viewRight);
    for (const b of this.bystanders) b.update(simDt, this.camera.cam, this.camera.viewRight, this.camera.mid);
    for (const v of this.specialViews) v.update(dt, simDt, this.camera.cam, this.fx);
    for (const v of this.transforms) v.update(simDt, this.camera.cam, this.fx);
    for (const v of this.blastViews.values()) v.update(simDt, this.fx);
    this.audio?.update(simDt);
    this.hud.update(dt);
  }

  render(renderer: THREE.WebGLRenderer) {
    if (!this.showdown.covers) renderer.render(this.scene, this.camera.cam);
  }
}

const releasePresses = (i: FighterInput): FighterInput =>
  ({ ...i, punch: false, kick: false, ki: false, jump: false, dash: false, tapped: [] });

/** Add presses carried over from a frozen frame (held buttons are always current). */
const withCarried = (i: FighterInput, c: FighterInput | null): FighterInput => !c ? i : ({
  ...i, punch: i.punch || c.punch, kick: i.kick || c.kick, ki: i.ki || c.ki, jump: i.jump || c.jump, dash: i.dash || c.dash,
  tapped: [...i.tapped, ...c.tapped],
});
