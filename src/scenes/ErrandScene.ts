import * as THREE from 'three';
import type { IController } from '../controller/IController';
import { EventBus } from '../core/EventBus';
import { FixedStep } from '../core/FixedStep';
import type { Scene } from '../core/Scene';
import { ARENAS, type ArenaDef } from '../data/arenas';
import { CAST, type ErrandStep } from '../data/story';
import { createArenaRules } from '../model/arenas';
import { Errand } from '../model/Errand';
import type { MatchEvent } from '../model/events';
import { createArenaView } from '../view/arenas';
import type { ArenaView } from '../view/arenas/ArenaView';
import { errandSfx } from '../view/AudioView';
import { BystanderView } from '../view/BystanderView';
import { ErrandHud } from '../view/ErrandHud';
import { stickPoses } from '../view/football/stick';
import { FollowCamera } from '../view/FollowCamera';
import { KidView } from '../view/KidView';
import { RadarView } from '../view/RadarView';
import { lerpPose, stance } from '../view/rig';
import { disposeScene } from '../view/toon';

// ============================================================
//  Story: walking through the house to fetch something, with the
//  radar as the map (Budokai 3's Dragon Universe, on foot).
//  The nearer, the faster and louder it beeps.
// ============================================================

const BEEP_FAR = 1.15, BEEP_NEAR = 0.09; // seconds between beeps
const FOUND_TIME = 2.1;                  // holding it up, before the story goes on

export class ErrandScene implements Scene {
  readonly errand: Errand;
  private arena: ArenaDef;
  private scene = new THREE.Scene();
  private camera: FollowCamera;
  private room: ArenaView;
  private kid: KidView;
  private others: BystanderView[];
  private radar!: RadarView;
  private hud!: ErrandHud;
  private clock = new FixedStep();
  private take = false;
  private stride = 0;
  private breath = 0;
  private beepT = 0.4;
  private foundT = 0;

  constructor(private step: ErrandStep, private player: IController, private on: { found(): void; pause(): void }) {
    const arena: ArenaDef = ARENAS.find((a) => a.id === step.arena)!, rules = createArenaRules(arena);
    this.arena = arena;
    this.errand = new Errand(arena.plan!, step.fetch, step.start);
    this.room = createArenaView(this.scene, new EventBus<MatchEvent>(), arena);
    this.kid = new KidView(CAST[step.who], this.scene);
    this.others = step.bystanders.map(({ who, x, z }) => new BystanderView({ def: CAST[who], x, z }, this.scene, rules));
    this.camera = new FollowCamera(innerWidth / innerHeight, this.errand.walker);
  }

  enter() {
    this.radar = new RadarView(this.arena.plan!, this.errand.target);
    this.hud = new ErrandHud(this.step.objective, this.step.action);
    this.draw(1); // the first picture stays while they talk: the walls in the way must be gone by then
  }

  exit() { this.radar.close(); this.hud.close(); disposeScene(this.scene); }
  resize(width: number, height: number) { this.camera.cam.aspect = width / height; this.camera.cam.updateProjectionMatrix(); }
  render(renderer: THREE.WebGLRenderer) { renderer.render(this.scene, this.camera.cam); }

  update(dt: number) {
    const it = this.player.read(dt), { errand } = this;
    if (it.start && !errand.taken) { this.on.pause(); return; }
    const { right, fwd } = this.camera, x = right.x * it.x + fwd.x * it.y, z = right.z * it.x + fwd.z * it.y;
    this.take ||= it.punch;
    if (this.clock.run(dt, (first) => errand.step(1 / 60, x, z, first && this.take))) this.take = false;

    if (errand.taken) {
      if (this.foundT === 0) { errandSfx.found(); this.hud.found(this.step.found); this.room.take?.(this.step.fetch); }
      this.foundT += dt;
    } else if ((this.beepT -= dt) <= 0) {
      const s = errand.signal;
      this.radar.beep();
      errandSfx.beep(s);
      this.beepT = BEEP_NEAR + (BEEP_FAR - BEEP_NEAR) * (1 - s) ** 1.35;
    }
    this.draw(dt);
    if (this.foundT > FOUND_TIME) { this.hud.hush(); this.on.found(); }
  }

  private draw(dt: number) {
    const { walker, taken } = this.errand, { cam, fwd, right } = this.camera;
    this.camera.update(dt, taken);
    this.kid.place(walker.pos, cam);
    this.breath += dt;
    const look = this.kid.def.look, away = walker.dir.dot(fwd), moving = walker.speed > 0.35;
    this.stride = moving ? this.stride + dt * walker.speed * 3.6 : 0;
    if (taken) this.kid.drawSide(dt, stickPoses(look).found, 1, true);
    else if (away > 0.55) this.kid.drawBack(moving ? Math.sin(this.stride) : 0, false);
    else this.kid.drawSide(dt, moving ? lerpPose(...stance(look).walk, (Math.sin(this.stride) + 1) / 2) : lerpPose(...stance(look).idle, (Math.sin(this.breath * 3.2) + 1) / 2), walker.dir.dot(right), false);
    for (const b of this.others) b.update(dt, cam, right, walker.pos);
    this.room.update(dt, cam.position, [walker.pos]);
    this.radar.update(dt, walker.pos, walker.dir, this.errand.signal, taken);
    this.hud.update(this.errand.inReach, this.player.device);
  }
}
