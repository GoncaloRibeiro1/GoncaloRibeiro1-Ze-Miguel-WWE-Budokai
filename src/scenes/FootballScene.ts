import * as THREE from 'three';
import type { IController, Intent } from '../controller/IController';
import { EventBus } from '../core/EventBus';
import { FixedStep, STEP } from '../core/FixedStep';
import type { Scene } from '../core/Scene';
import { ARENAS, type ArenaDef } from '../data/arenas';
import type { CharacterDef } from '../data/characters';
import { RING } from '../data/config';
import { PLAY, type Tool } from '../data/football';
import { createArenaRules } from '../model/arenas';
import type { MatchEvent } from '../model/events';
import { FootballMatch, type FootballEvent, type FootballInput, type Side } from '../model/football/FootballMatch';
import { createArenaView } from '../view/arenas';
import type { ArenaView } from '../view/arenas/ArenaView';
import { footballSfx } from '../view/AudioView';
import { BystanderView, type Bystander } from '../view/BystanderView';
import { PitchView } from '../view/football/PitchView';
import { ScoreView } from '../view/football/ScoreView';
import { disposeScene } from '../view/toon';

// ============================================================
//  Futebol de Cave: owns the match, its views and both players'
//  controllers. The camera is up on the side of the right-hand wall
//  (which fades), so the whole pitch is in view: player 1's goal on
//  the left, the sofa's side at the back.
// ============================================================

const EYE = new THREE.Vector3(8.6, RING.matY + 6.6, 3.1);
const WIDE = 0.66, FOV_MIN = 36; // both goals always fit, whatever the shape of the window
const LOOK = new THREE.Vector3(-0.35, RING.matY + 0.25, 3.1);
const FOLLOW = 0.08;     // how much it leans towards the ball
const OVER_TIME = 3.2;   // from the last goal until the story goes on

export interface FootballSetup {
  players: readonly [CharacterDef, CharacterDef];
  tools: readonly [Tool, Tool];
  p1: IController;
  /** Built from the match it plays in. */
  p2: (match: FootballMatch) => IController;
  bystanders: readonly Bystander[];
  onFinished(winner: Side): void;
  onPause(): void;
}

export class FootballScene implements Scene {
  readonly match: FootballMatch;
  private events = new EventBus<FootballEvent>();
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(FOV_MIN, innerWidth / innerHeight, 0.1, 100);
  private right = new THREE.Vector3(0, 0, -1);
  private room: ArenaView;
  private pitch: PitchView;
  private hud!: ScoreView;
  private others: BystanderView[];
  private p2: IController;
  private clock = new FixedStep();
  private kicks = [false, false]; // pressed, and not yet simulated
  private slides = [false, false];
  private slidesAnnounced = false;
  private tick = 0; // until the next sound of a shot being charged
  private lean = 0;
  private shake = 0;

  constructor(private setup: FootballSetup) {
    const arena: ArenaDef = ARENAS.find((a) => a.id === 'basement')!;
    this.match = new FootballMatch(setup.tools, this.events, Math.floor(Math.random() * 2 ** 32));
    this.room = createArenaView(this.scene, new EventBus<MatchEvent>(), arena);
    this.room.take?.('hockeyStick'); // someone is holding it
    this.pitch = new PitchView(this.match, setup.players, this.scene, this.events);
    const rules = createArenaRules(arena);
    this.others = setup.bystanders.map((b) => new BystanderView(b, this.scene, rules));
    this.p2 = setup.p2(this.match);
    this.listen();
  }

  private listen() {
    const { events } = this, name = (s: Side) => this.setup.players[s].name;
    events.on('whistle', () => {
      footballSfx.whistle();
      const may = ([0, 1] as const).filter((s) => this.match.canSlide(s));
      if (!may.length || this.slidesAnnounced) return;
      this.slidesAnnounced = true;
      this.hud.shout('JÁ VALEM CARRINHOS!', 'Só para quem não está a ganhar', 2, true);
    });
    events.on('slide', () => footballSfx.slide());
    events.on('tackled', () => { footballSfx.tackled(); this.shake = 0.8; });
    events.on('kick', ({ side, power }) => {
      if (this.match.players[side].tool === 'stick') footballSfx.stick(); else footballSfx.foot();
      if (power > 0.6) { footballSfx.hard(power); this.shake = Math.max(this.shake, power * 0.7); }
    });
    events.on('charged', ({ side }) => { if (side === 0) footballSfx.charged(); });
    events.on('swing', ({ side }) => { if (this.match.players[side].tool === 'stick') footballSfx.swing(); });
    events.on('bounce', ({ speed }) => footballSfx.bounce(speed));
    events.on('block', () => footballSfx.foot());
    events.on('post', () => { footballSfx.post(); this.shake = 0.5; });
    events.on('out', ({ side }) => { footballSfx.whistle(); this.hud.shout('FORA!', `Bola para: ${name(side)}`, PLAY.outPause); });
    events.on('goal', ({ side, own }) => {
      footballSfx.goal(); this.shake = 1;
      this.hud.set(this.match.score, side);
      this.hud.shout(own ? 'AUTOGOLO!' : 'GOLO!', `Ponto para: ${name(side)}`, PLAY.goalPause);
    });
    events.on('over', ({ winner }) => this.hud.shout('GANHOU!', name(winner), OVER_TIME));
  }

  enter() {
    this.hud = new ScoreView(this.setup.players, PLAY.goalsToWin);
    this.draw(1, 0); // stays while they talk: the wall in the way must be gone by then
  }

  exit() { this.hud.close(); disposeScene(this.scene); }
  resize(width: number, height: number) { this.cam.aspect = width / height; }
  render(renderer: THREE.WebGLRenderer) { renderer.render(this.scene, this.cam); }

  update(dt: number) {
    const mine = this.setup.p1.read(dt), theirs = this.p2.read(dt);
    if (mine.start && this.match.phase !== 'over') { this.setup.onPause(); return; }
    const intents = [mine, theirs];
    intents.forEach((it, i) => { this.kicks[i] ||= it.kick; this.slides[i] ||= it.punch; });
    const inputs = (first: boolean) => intents.map((it, i) => this.toWorld(it, first && this.kicks[i], first && this.slides[i])) as [FootballInput, FootballInput];
    const steps = this.clock.run(dt, (first) => this.match.step(STEP, inputs(first)));
    if (steps) { this.kicks = [false, false]; this.slides = [false, false]; }
    const { power } = this.match.players[0];
    this.tick -= dt;
    if (power > 0.12 && power < 1 && this.tick <= 0) { footballSfx.charging(power); this.tick = 0.09; }
    this.draw(dt, steps * STEP);
    if (this.match.phase === 'over' && this.match.phaseT > OVER_TIME) this.setup.onFinished(this.match.winner!);
  }

  /** The camera never turns: right on the stick is -z, up is -x. */
  private toWorld(it: Intent, kick: boolean, slide: boolean): FootballInput {
    return it.space === 'camera' ? { x: -it.y, z: -it.x, kick, slide, held: it.kickHeld } : { x: it.x, z: it.y, kick, slide, held: it.kickHeld };
  }

  private draw(dt: number, simDt: number) {
    const { players, ball } = this.match;
    this.lean += ((ball.pos.z - LOOK.z) * FOLLOW - this.lean) * (1 - Math.exp(-3 * dt));
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const s = this.shake ** 2 * 0.09, t = performance.now() / 1000;
    this.cam.position.set(EYE.x, EYE.y + Math.sin(t * 61) * s, EYE.z + this.lean + Math.sin(t * 47) * s);
    this.cam.lookAt(LOOK.x, LOOK.y, LOOK.z + this.lean);
    this.cam.fov = Math.max(FOV_MIN, THREE.MathUtils.radToDeg(2 * Math.atan(WIDE / this.cam.aspect)));
    this.cam.updateProjectionMatrix();
    this.pitch.update(dt, simDt, this.cam, this.right);
    for (const b of this.others) b.update(simDt, this.cam, this.right, ball.pos);
    const low = ball.pos.clone(); low.y = BALL_Y;
    this.room.update(dt, this.cam.position, [players[0].body.pos, players[1].body.pos, low]);
    this.hud.update(dt, this.setup.p1.device, this.match.canSlide(0));
  }
}

const BALL_Y = RING.matY - 0.9; // the arena keeps a whole person in view above this: for the ball, only its feet
