import * as THREE from 'three';
import { ErrandHelper } from '../controller/ErrandHelper';
import type { IController } from '../controller/IController';
import { EventBus } from '../core/EventBus';
import { FixedStep } from '../core/FixedStep';
import type { Scene } from '../core/Scene';
import { storyArena, type ArenaDef } from '../data/arenas';
import { CAST, type ErrandStep } from '../data/story';
import type { TableItem } from '../data/storySets';
import { createArenaRules } from '../model/arenas';
import { Errand } from '../model/Errand';
import type { MatchEvent } from '../model/events';
import type { Walker } from '../model/Walker';
import { createArenaView } from '../view/arenas';
import type { ArenaView } from '../view/arenas/ArenaView';
import { errandSfx } from '../view/AudioView';
import { BystanderView } from '../view/BystanderView';
import { ErrandHud } from '../view/ErrandHud';
import { stickPoses } from '../view/football/stick';
import { FollowCamera } from '../view/FollowCamera';
import { KidView } from '../view/KidView';
import { RadarView } from '../view/RadarView';
import { HOME_POSES, lerpPose, stance } from '../view/rig';
import { carried, SCHOOLBAG } from '../view/story/carried';
import { disposeScene } from '../view/toon';

// ============================================================
//  Story: walking through the house to fetch something, with the
//  radar as the map (Budokai 3's Dragon Universe, on foot).
//  The nearer, the faster and louder it beeps. Sometimes it then
//  has to be taken somewhere else, while the others help.
// ============================================================

const BEEP_FAR = 1.15, BEEP_NEAR = 0.09; // seconds between beeps
const FOUND_TIME = 2.1;                  // holding it up, before the story goes on
const PICKED_TIME = 1.3;                 // …or before it can be taken away

/** Someone drawn walking about, and where they are in their stride. */
interface Figure { view: KidView; walker: Walker; stride: number; breath: number }

export class ErrandScene implements Scene {
  readonly errand: Errand;
  private arena: ArenaDef;
  private scene = new THREE.Scene();
  private camera: FollowCamera;
  private room: ArenaView;
  private kid: Figure;
  private helpers: { mind: ErrandHelper; figure: Figure }[];
  private others: BystanderView[];
  private radar!: RadarView;
  private hud!: ErrandHud;
  private clock = new FixedStep();
  private act = false;
  private beepT = 0.4;
  private pause = 0;      // seconds left of showing what they've got
  private over = false;

  constructor(private step: ErrandStep, private player: IController, private on: { found(): void; pause(): void }) {
    const arena = storyArena(step.arena), rules = createArenaRules(arena);
    this.arena = arena;
    this.errand = new Errand(arena.plan!, step);
    this.room = createArenaView(this.scene, new EventBus<MatchEvent>(), arena);
    const figure = (view: KidView, walker: Walker): Figure => ({ view, walker, stride: 0, breath: Math.random() * 5 });
    const who = CAST[step.who], { pants, schoolbag } = step.wears ?? {};
    this.kid = figure(new KidView(pants ? { ...who, look: { ...who.look, pants } } : who, this.scene), this.errand.walker);
    if (schoolbag) this.kid.view.prop = SCHOOLBAG;
    this.helpers = (step.helpers ?? []).map((def) => {
      const mind = new ErrandHelper(def, rules, arena.plan!, (item) => this.lay(item));
      return { mind, figure: figure(new KidView(CAST[def.who], this.scene), mind.walker) };
    });
    this.others = step.bystanders.map(({ who, ...where }) => new BystanderView({ def: CAST[who], ...where }, this.scene, rules));
    this.camera = new FollowCamera(innerWidth / innerHeight, this.errand.walker);
  }

  enter() {
    this.radar = new RadarView(this.arena.plan!, this.errand.target);
    this.hud = new ErrandHud();
    this.hud.aim(this.step.objective, this.step.action);
    this.draw(1); // the first picture stays while they talk: the walls in the way must be gone by then
  }

  exit() { this.radar.close(); this.hud.close(); disposeScene(this.scene); }
  resize(width: number, height: number) { this.camera.cam.aspect = width / height; this.camera.cam.updateProjectionMatrix(); }
  render(renderer: THREE.WebGLRenderer) { renderer.render(this.scene, this.camera.cam); }

  update(dt: number) {
    const it = this.player.read(dt), { errand } = this, showing = this.pause > 0;
    if (it.start && !errand.done) { this.on.pause(); return; }
    const { right, fwd } = this.camera, x = right.x * it.x + fwd.x * it.y, z = right.z * it.x + fwd.z * it.y;
    this.act = !showing && (this.act || it.punch);
    const { taken, done } = errand;
    const ran = this.clock.run(dt, (first) => {
      errand.step(1 / 60, showing ? 0 : x, showing ? 0 : z, first && this.act);
      for (const h of this.helpers) h.mind.step(1 / 60);
    });
    if (ran) this.act = false;

    if (errand.done && !done) this.finish(); else if (errand.taken && !taken) this.pickUp();
    if (showing) {
      if ((this.pause -= dt) <= 0) this.goOn();
    } else if (!errand.done && (this.beepT -= dt) <= 0) {
      const s = errand.signal;
      this.radar.beep();
      errandSfx.beep(s);
      this.beepT = BEEP_NEAR + (BEEP_FAR - BEEP_NEAR) * (1 - s) ** 1.35;
    }
    this.draw(dt);
    if (this.over) this.on.found();
  }

  /** Got it, but it still has to be taken somewhere. */
  private pickUp() {
    const { found, deliver } = this.step;
    errandSfx.found();
    this.hud.found(found);
    this.kid.view.prop = carried(deliver!.item, this.kid.view.def.look);
    this.pause = PICKED_TIME;
  }

  private finish() {
    const { found, fetch, deliver } = this.step;
    errandSfx.found();
    this.hud.found(deliver?.done ?? found);
    if (deliver) { this.kid.view.prop = null; this.lay(deliver.item); } else if (!this.step.spot) this.room.take?.(fetch);
    this.pause = FOUND_TIME;
  }

  private goOn() {
    const { deliver } = this.step;
    this.hud.hush();
    if (this.errand.done) { this.over = true; return; }
    this.hud.aim(deliver!.objective, deliver!.action);
    this.radar.target = this.errand.target;
  }

  private lay(item: TableItem) { this.room.lay?.(item); errandSfx.put(); }

  private draw(dt: number) {
    const { errand } = this, { walker, done } = errand, { cam, right } = this.camera, showing = this.pause > 0;
    this.camera.update(dt, showing);
    if (done && !this.step.deliver && !this.step.opens) { this.kid.view.place(walker.pos, cam); this.kid.view.drawSide(dt, stickPoses(this.kid.view.def.look).found, 1, true); }
    else this.drawFigure(this.kid, dt, showing && !this.step.opens);
    for (const { mind, figure } of this.helpers) {
      const { view } = figure;
      view.prop = mind.carrying && (view.prop?.front ? view.prop : carried(mind.carrying, view.def.look));
      this.drawFigure(figure, dt);
    }
    for (const b of this.others) b.update(dt, cam, right, walker.pos);
    this.room.update(dt, cam.position, [walker.pos]);
    this.radar.update(dt, walker.pos, walker.dir, errand.signal, done);
    this.hud.update(!showing && errand.inReach, this.player.device);
  }

  /** `turned`: shown from the side whichever way they look, to see what they're holding. */
  private drawFigure(f: Figure, dt: number, turned = false) {
    const { view, walker } = f, { cam, fwd, right } = this.camera, { look } = view.def, moving = walker.speed > 0.35;
    view.place(walker.pos, cam);
    f.breath += dt;
    f.stride = moving ? f.stride + dt * walker.speed * 3.6 : 0;
    if (!turned && walker.dir.dot(fwd) > 0.55) { view.drawBack(moving ? Math.sin(f.stride) : 0, false); return; }
    const { walk, idle } = view.prop?.front ? { walk: [HOME_POSES.carryA, HOME_POSES.carryB] as const, idle: [HOME_POSES.carry, HOME_POSES.carry2] as const } : stance(look);
    view.drawSide(dt, moving ? lerpPose(...walk, (Math.sin(f.stride) + 1) / 2) : lerpPose(...idle, (Math.sin(f.breath * 3.2) + 1) / 2), turned ? 1 : walker.dir.dot(right), false);
  }
}
