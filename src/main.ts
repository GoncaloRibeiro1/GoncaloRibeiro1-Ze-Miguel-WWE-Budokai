import * as THREE from 'three';
import { FEEL } from './data/config';
import { ROSTER } from './data/characters';
import { Match } from './model/Match';
import type { FighterModel } from './model/FighterModel';
import type { KiBlastModel } from './model/KiBlastModel';
import type { FighterInput } from './model/FighterInput';
import type { HitEvent, MatchEvent } from './model/events';
import { ArenaView } from './view/ArenaView';
import { FightCamera } from './view/FightCamera';
import { FighterView } from './view/FighterView';
import { KiBlastView } from './view/KiBlastView';
import { EffectsView } from './view/EffectsView';
import { HudView } from './view/HudView';
import { initAudio, sfx } from './view/audio';
import { emptyIntent, type IController, type Intent } from './controller/IController';
import { KeyboardController } from './controller/KeyboardController';
import { GamepadController } from './controller/GamepadController';
import { CombinedController } from './controller/CombinedController';
import { CpuController } from './controller/CpuController';

// ============================================================
//  Game: runs the loop, feeds inputs to the Match (model) and
//  turns the Match's events into hit-stop, effects and sound.
//  (Stage 4 moves this into a FightScene.)
// ============================================================

const STEP = 1 / 60;

class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: FightCamera;
  arena: ArenaView;
  fx: EffectsView;
  hud: HudView;
  match: Match;
  views: FighterView[];
  blastViews = new Map<KiBlastModel, KiBlastView>();
  keyboard = new KeyboardController();
  gamepad = new GamepadController();
  // P1 answers to keyboard OR pad until a select screen assigns one device per player
  p1: IController = new CombinedController(this.keyboard, this.gamepad);
  p2: IController;

  // TODO(online): hit-stop and slow-mo run on real time here; for online play they
  // must be counted in simulation frames so both machines step identically.
  hitStop = 0;
  timeScale = 1;
  slowMoT = 0;
  acc = 0;
  last = performance.now();
  started = false;
  overT = 0;
  chargeTick = [0, 0];

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.getElementById('game')!.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x07080d);
    this.scene.fog = new THREE.Fog(0x07080d, 20, 48);
    this.arena = new ArenaView(this.scene);
    this.fx = new EffectsView(this.scene);
    this.camera = new FightCamera(innerWidth / innerHeight);

    this.match = new Match(ROSTER[0], ROSTER[1], (e) => this.onEvent(e));
    this.views = this.match.fighters.map((f) => new FighterView(f, this.scene));
    this.hud = new HudView(this.match.fighters);
    this.p2 = new CpuController(this.match.p2, this.match.p1, this.camera, 0.55);
    this.reset();

    addEventListener('resize', () => {
      this.renderer.setSize(innerWidth, innerHeight);
      this.camera.cam.aspect = innerWidth / innerHeight;
    });
    const start = () => {
      initAudio();
      if (!this.started) { this.started = true; document.getElementById('start')!.classList.add('gone'); }
    };
    this.keyboard.onAnyKey = start;
    this.gamepad.onAnyButton = start;
    addEventListener('pointerdown', start);
    addEventListener('keydown', (e) => { if (e.code === 'KeyH') document.getElementById('controls')!.classList.toggle('hidden'); });

    requestAnimationFrame(this.frame);
  }

  reset() {
    this.match.reset();
    for (const v of this.blastViews.values()) v.dispose();
    this.blastViews.clear();
    for (const v of this.views) v.reset();
    this.overT = 0;
    this.timeScale = 1; this.slowMoT = 0;
    this.hud.hideBanner();
    this.camera.snap(this.match.p1.pos, this.match.p2.pos);
  }

  // ---------------- model events → feel (hit-stop, effects, sound) ----------------
  onEvent(e: MatchEvent) {
    switch (e.type) {
      case 'hit': this.onHit(e.attacker, e.victim, e.kind); break;
      case 'rope':
        this.arena.ropeImpact(e.fighter.pos.x, e.fighter.pos.z, Math.min(9, e.speed * 1.1));
        this.camera.shake(0.3); this.camera.punch(0.25);
        this.hitStop = Math.max(this.hitStop, 0.05);
        sfx.rope();
        break;
      case 'land':
        this.fx.dust(e.fighter.pos, e.hard ? 10 : 6, e.hard ? 1.3 : 0.9);
        if (e.hard) { this.camera.shake(0.35); sfx.land(); }
        break;
      case 'jump': sfx.jump(); break;
      case 'jumpLand': this.dust(e.fighter, 0.4); sfx.jump(); break;
      case 'dash': sfx.dash(); this.dust(e.fighter, 0.6); break;
      case 'swing': sfx.whoosh(); break;
      case 'blastSpawn':
        this.blastViews.set(e.blast, new KiBlastView(e.blast, this.scene));
        this.fx.spark(e.blast.pos, e.blast.owner.def.aura, 0.8);
        this.camera.shake(0.12);
        sfx.blast();
        break;
      case 'blastHit': {
        const color = e.blast.owner.def.aura;
        this.fx.spark(e.blast.pos, color, 1.8);
        this.fx.shock(e.blast.pos, color, 1.2);
        sfx.explode();
        this.removeBlastView(e.blast);
        break;
      }
      case 'blastFizzle':
        this.fx.spark(e.blast.pos, e.blast.owner.def.aura, 1);
        this.removeBlastView(e.blast);
        break;
    }
  }

  private removeBlastView(b: KiBlastModel) {
    this.blastViews.get(b)?.dispose();
    this.blastViews.delete(b);
  }

  private dust(f: FighterModel, amount: number) { this.fx.dust(f.pos, Math.round(4 * amount + 2), amount); }

  private hitPoint(a: FighterModel, v: FighterModel) {
    const p = a.pos.clone().lerp(v.pos, 0.7);
    p.y = v.pos.y + 1.25;
    // nudge toward the camera so the spark draws in front of the body
    p.addScaledVector(this.camera.fwd, -0.3);
    return p;
  }

  private onHit(a: FighterModel, v: FighterModel, kind: HitEvent) {
    this.views[v.index].onHit(kind);
    const at = this.hitPoint(a, v);
    switch (kind) {
      case 'block':
        this.hitStop = Math.max(this.hitStop, 0.04);
        this.fx.spark(at, 0x6fb8ff, 0.7);
        sfx.block();
        break;
      case 'light':
        this.hitStop = Math.max(this.hitStop, FEEL.hitStopLight);
        this.camera.shake(FEEL.shakeLight); this.camera.punch(FEEL.zoomKickLight);
        this.fx.spark(at, 0xffe27a, 0.9);
        sfx.hitLight();
        break;
      case 'heavy':
      case 'launch':
        this.hitStop = Math.max(this.hitStop, FEEL.hitStopHeavy);
        this.camera.shake(FEEL.shakeHeavy); this.camera.punch(FEEL.zoomKickHeavy);
        this.fx.spark(at, 0xffa020, 1.5);
        this.fx.shock(at, 0xffffff, 0.8);
        this.hud.flash(0.25);
        sfx.hitHeavy();
        break;
      case 'ko':
        this.hitStop = 0.22;
        this.camera.shake(0.8); this.camera.punch(1);
        this.fx.spark(at, 0xff5020, 2.2);
        this.fx.shock(at, 0xffffff, 1.4);
        this.hud.flash(0.7);
        this.timeScale = FEEL.koSlowMo; this.slowMoT = FEEL.koSlowMoTime;
        this.overT = 0;
        sfx.ko();
        break;
    }
  }

  // ---------------- input ----------------
  /** Camera-relative Intent → world-space FighterInput (the model never sees the camera). */
  private toWorld(it: Intent): FighterInput {
    const r = this.camera.right, f = this.camera.fwd;
    return {
      moveX: r.x * it.x + f.x * it.y,
      moveZ: r.z * it.x + f.z * it.y,
      punch: it.punch, kick: it.kick, ki: it.ki, jump: it.jump, dash: it.dash,
      block: it.block, charge: it.charge,
    };
  }

  // ---------------- loop ----------------
  frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const match = this.match;

    const rematchKey = this.keyboard.wasPressed('KeyR'); // before read() clears presses
    const pIn = this.started ? this.p1.read(dt) : emptyIntent();
    if (match.over && this.overT > 2 && (pIn.start || pIn.punch || rematchKey)) this.reset();
    const cIn = this.started && !match.over ? this.p2.read(dt) : emptyIntent();
    const p1In = this.toWorld(match.over ? emptyIntent() : pIn);
    const p2In = this.toWorld(cIn);

    // slow motion (KO)
    if (this.slowMoT > 0) { this.slowMoT -= dt; if (this.slowMoT <= 0) this.timeScale = 1; }
    if (match.over) {
      this.overT += dt;
      if (this.overT > 1.3 && !this.hud.bannerShown && match.winner) {
        this.hud.showWinner(match.winner.def.name);
        match.celebrate();
      }
    }

    // hit-stop freezes the simulation but not the camera/effects
    let steps = 0;
    if (this.hitStop > 0) {
      this.hitStop -= dt;
    } else {
      this.acc += dt * this.timeScale;
      while (this.acc >= STEP) {
        // "pressed" buttons only count on the first sub-step
        const first = steps === 0;
        match.step(STEP, first ? p1In : releasePresses(p1In), first ? p2In : releasePresses(p2In));
        this.acc -= STEP;
        steps++;
      }
    }
    const simDt = steps * STEP; // simulation time that passed this frame

    this.camera.update(dt, match.p1.pos, match.p2.pos);
    this.fx.update(dt * (this.hitStop > 0 ? 0.3 : this.timeScale));
    this.arena.update(dt);
    for (const v of this.views) v.update(dt, simDt, this.camera.cam, this.camera.right);
    for (const v of this.blastViews.values()) v.update(simDt, this.fx);
    this.chargeSounds(simDt);
    this.hud.update(dt);

    this.renderer.render(this.scene, this.camera.cam);
  };

  /** Crackle while charging ki (stage 3: moves into AudioView). */
  private chargeSounds(simDt: number) {
    this.match.fighters.forEach((f, i) => {
      if (f.state !== 'charge') return;
      this.chargeTick[i] -= simDt;
      if (this.chargeTick[i] <= 0) { sfx.chargeTick(); this.chargeTick[i] = 0.11; }
    });
  }
}

const releasePresses = (i: FighterInput): FighterInput =>
  ({ ...i, punch: false, kick: false, ki: false, jump: false, dash: false });

const game = new Game();
// handy for tweaking from the browser console: window.game.match.p2.hp = 5
(window as unknown as { game: Game }).game = game;
