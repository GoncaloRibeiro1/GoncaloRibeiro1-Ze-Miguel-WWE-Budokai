import * as THREE from 'three';
import { ROSTER } from './data/characters';
import { EventBus } from './core/EventBus';
import { Match } from './model/Match';
import type { KiBlastModel } from './model/KiBlastModel';
import type { FighterInput } from './model/FighterInput';
import type { MatchEvent } from './model/events';
import { ArenaView } from './view/ArenaView';
import { FightCamera } from './view/FightCamera';
import { FighterView } from './view/FighterView';
import { KiBlastView } from './view/KiBlastView';
import { EffectsView } from './view/EffectsView';
import { HudView } from './view/HudView';
import { ImpactView } from './view/ImpactView';
import { AudioView, initAudio } from './view/AudioView';
import { emptyIntent, type IController, type Intent } from './controller/IController';
import { KeyboardController } from './controller/KeyboardController';
import { GamepadController } from './controller/GamepadController';
import { CombinedController } from './controller/CombinedController';
import { CpuController } from './controller/CpuController';

// ============================================================
//  Game: wires the Match (model), its views and the controllers,
//  and runs the fixed-step loop. Views react to the Match through
//  its event bus; the loop only reads ImpactView's time control.
//  (Stage 4 moves this into a FightScene.)
// ============================================================

const STEP = 1 / 60;

class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  events = new EventBus<MatchEvent>();
  camera: FightCamera;
  arena: ArenaView;
  fx: EffectsView;
  hud: HudView;
  impact: ImpactView;
  audio: AudioView;
  match: Match;
  views: FighterView[];
  blastViews = new Map<KiBlastModel, KiBlastView>();
  keyboard = new KeyboardController();
  gamepad = new GamepadController();
  // P1 answers to keyboard OR pad until a select screen assigns one device per player
  p1: IController = new CombinedController(this.keyboard, this.gamepad);
  p2: IController;

  acc = 0;
  last = performance.now();
  started = false;
  overT = 0;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.getElementById('game')!.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x07080d);
    this.scene.fog = new THREE.Fog(0x07080d, 20, 48);
    this.arena = new ArenaView(this.scene, this.events);
    this.fx = new EffectsView(this.scene);
    this.camera = new FightCamera(innerWidth / innerHeight);

    this.match = new Match(ROSTER[0], ROSTER[1], this.events);
    this.views = this.match.fighters.map((f) => new FighterView(f, this.scene, this.events));
    this.hud = new HudView(this.match.fighters);
    this.impact = new ImpactView(this.events, this.fx, this.camera, this.hud);
    this.audio = new AudioView(this.events, this.match.fighters);
    this.p2 = new CpuController(this.match.p2, this.match.p1, this.camera, 0.55);

    // ki blasts get a view for as long as they fly
    this.events.on('blastSpawn', (e) => this.blastViews.set(e.blast, new KiBlastView(e.blast, this.scene)));
    this.events.on('blastHit', (e) => this.removeBlastView(e.blast));
    this.events.on('blastFizzle', (e) => this.removeBlastView(e.blast));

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
    this.impact.reset();
    this.hud.hideBanner();
    this.camera.snap(this.match.p1.pos, this.match.p2.pos);
  }

  private removeBlastView(b: KiBlastModel) {
    this.blastViews.get(b)?.dispose();
    this.blastViews.delete(b);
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

    // freeze-frames (hit-stop) and KO slow-mo come from ImpactView
    const sim = this.impact.simTime(dt);
    if (match.over) {
      this.overT += dt;
      if (this.overT > 1.3 && !this.hud.bannerShown && match.winner) {
        this.hud.showWinner(match.winner.def.name);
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

    this.camera.update(dt, match.p1.pos, match.p2.pos);
    this.fx.update(dt * this.impact.effectsScale);
    this.arena.update(dt);
    for (const v of this.views) v.update(dt, simDt, this.camera.cam, this.camera.right);
    for (const v of this.blastViews.values()) v.update(simDt, this.fx);
    this.audio.update(simDt);
    this.hud.update(dt);

    this.renderer.render(this.scene, this.camera.cam);
  };
}

const releasePresses = (i: FighterInput): FighterInput =>
  ({ ...i, punch: false, kick: false, ki: false, jump: false, dash: false });

const game = new Game();
// handy for tweaking from the browser console: window.game.match.p2.hp = 5
(window as unknown as { game: Game }).game = game;
