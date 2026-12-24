import * as THREE from 'three';
import type { CharacterDef } from '../data/characters';
import { EventBus } from '../core/EventBus';
import type { Scene } from '../core/Scene';
import { Match, type MatchRules } from '../model/Match';
import type { FighterModel } from '../model/FighterModel';
import type { KiBlastModel } from '../model/KiBlastModel';
import type { FighterInput } from '../model/FighterInput';
import type { MatchEvent } from '../model/events';
import type { ArenaDef } from '../data/arenas';
import { createArenaView } from '../view/arenas';
import type { ArenaView } from '../view/arenas/ArenaView';
import { disposeScene } from '../view/toon';
import { FightCamera } from '../view/FightCamera';
import { BystanderView, type Bystander } from '../view/BystanderView';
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
const SCUFFLE_END = 2.4; // seconds after the punch that ended a scuffle (MatchRules.firstPunch) until the story goes on
const INTRO_TIME = 1; // seconds the intro text stays up; nobody moves until it's gone

/** Builds the controller for fighter `me`. Gets model objects only, never the camera. */
export type ControllerFactory = (me: FighterModel, opp: FighterModel) => IController;

export interface FightSetup {
  fighters: [CharacterDef, CharacterDef];
  arena: ArenaDef;
  p1: ControllerFactory;
  p2: ControllerFactory;
  /** Extra rematch buttons (keyboard Enter / R). Checked before p1 is read, which clears presses. */
  rematchPressed?: () => boolean;
  /** No sound: the demo fight behind the title. */
  silent?: boolean;
  /** A fight that isn't repeated (tournament): called with the winner (0 or 1) instead of starting a rematch. */
  onFinished?: (winner: 0 | 1) => void;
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
  specialViews: SpecialView[];
  blastViews = new Map<KiBlastModel, KiBlastView>();
  p1: IController;
  p2: IController;

  private acc = 0;
  private bystanders: BystanderView[];
  private overT = 0;
  private introT = 0;
  /** Presses made during a frame with no simulation step (freeze-frame), per player. */
  private carry: [FighterInput | null, FighterInput | null] = [null, null];

  constructor(private setup: FightSetup) {
    this.arena = createArenaView(this.scene, this.events, setup.arena);
    this.fx = new EffectsView(this.scene);
    this.camera = new FightCamera(innerWidth / innerHeight, setup.arena);

    this.match = new Match(setup.fighters[0], setup.fighters[1], setup.arena, this.events, Math.floor(Math.random() * 2 ** 32), setup.rules);
    this.specialViews = this.match.fighters.map((f) => createSpecialView(f, this.scene));
    this.views = this.match.fighters.map((f, i) => new FighterView(f, this.specialViews[i], this.specialViews[1 - i], this.scene, this.events));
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
    for (const v of this.specialViews) v.reset?.();
    this.overT = 0;
    this.carry = [null, null];
    this.impact.reset();
    this.hud.hideBanner();
    this.introT = this.setup.intro ? INTRO_TIME : 0;
    if (this.setup.intro) this.hud.showIntro(this.setup.intro);
    this.camera.snap(this.match.p1.pos, this.match.p2.pos);
  }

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
      block: it.block, charge: it.charge, ascend: it.ascend, descend: it.descend,
      tapped: it.tapped, onPad: from.device === 'pad',
    };
  }

  // ---------------- loop ----------------
  update(dt: number) {
    const match = this.match;

    const rematchKey = this.setup.rematchPressed?.() ?? false; // before read() clears presses
    const pIn = this.p1.read(dt);
    const p2Raw = this.p2.read(dt);
    // the CPU thinks in world space, and mustn't ask for a rematch
    const again = [pIn, p2Raw].some((it) => it.space === 'camera' && (it.start || it.punch));
    if (match.over && !this.setup.rules?.firstPunch && this.overT > 2 && (again || rematchKey)) {
      if (this.setup.onFinished) { this.setup.onFinished(match.winner === match.p2 ? 1 : 0); return; }
      this.reset();
      return; // this press is used up: it mustn't also pause (or punch in) the new fight
    }
    const scuffle = this.setup.rules?.firstPunch;
    if (scuffle && this.overT > SCUFFLE_END && this.setup.onFinished) { this.setup.onFinished(match.winner === match.p2 ? 1 : 0); return; }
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
    if (match.over && !match.winner?.cinematic) { // a knock-out in the middle of a cutscene: it plays to the end first
      this.overT += dt;
      if (!scuffle && this.overT > 1.3 && !this.hud.bannerShown && match.winner) {
        this.hud.showWinner(match.winner.def.name, match.wonByRingOut ? 'RING OUT!' : 'K.O.!', this.setup.onFinished ? 'to continue' : 'for a rematch');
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
    // a special's cutscene takes over the camera
    const shot = this.specialViews.map((v) => v.shot?.(this.camera.cam) ?? null).find((s) => s !== null);
    if (shot) this.camera.film(shot);
    this.hud.letterbox(!!shot || !!match.specialClash);
    for (const v of this.views) v.hidden = shot?.hide.includes(v.model) ?? false;
    if (match.clash) this.impact.struggle(match.clash, simDt);
    this.showdown.update(dt, match.specialClash);
    this.clashPrompt.update(match.race, match.specialClash?.wins ?? null, [this.p1.device, this.p2.device]);
    this.fx.update(dt * this.impact.effectsScale);
    this.arena.update(dt, this.camera.cam.position, [match.p1.pos, match.p2.pos], shot?.look);
    for (const v of this.views) v.update(dt, simDt, this.camera.cam, this.camera.viewRight);
    for (const b of this.bystanders) b.update(simDt, this.camera.cam, this.camera.viewRight, this.camera.mid);
    for (const v of this.specialViews) v.update(dt, simDt, this.camera.cam, this.fx);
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
