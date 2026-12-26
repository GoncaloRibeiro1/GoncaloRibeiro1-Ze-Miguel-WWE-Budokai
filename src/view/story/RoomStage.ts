import * as THREE from 'three';
import { EventBus } from '../../core/EventBus';
import { storyArena } from '../../data/arenas';
import { RING } from '../../data/config';
import { groundAt } from '../../data/floorPlan';
import { CAST, type CastId, type Line, type ShotId } from '../../data/story';
import type { Framing, SetDef } from '../../data/storySets';
import type { MatchEvent } from '../../model/events';
import { createArenaView } from '../arenas';
import type { ArenaView } from '../arenas/ArenaView';
import { disposeScene } from '../toon';
import type { Stage } from './Stage';
import { StageActor } from './StageActor';
import { StageCar } from './StageCar';

const PUSH_IN = 0.02, PUSH_MAX = 0.3; // the camera creeps forward all the time: metres per second, up to this much
const FADE = 0.45;                    // seconds, to black and back

/** A cutscene in a room of the house. Who is there and what the camera shows is data (data/storySets.ts). */
export class RoomStage implements Stage {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 100);
  private room: ArenaView;
  private actors = new Map<CastId, StageActor>();
  private speaker: CastId | null = null;
  private framing: Framing;
  private shotT = 0;
  private cut = true;
  /** In front of the lens: 1 = black. */
  private curtain = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthTest: false }));
  private dark = false;
  private car: StageCar | null = null;

  constructor(private set: SetDef) {
    const arena = storyArena(set.arena), floor = (x: number, z: number) => RING.matY + (groundAt(arena.plan!, x, z) ?? 0);
    this.room = createArenaView(this.scene, new EventBus<MatchEvent>(), arena);
    for (const item of set.laid ?? []) this.room.lay?.(item);
    for (const p of set.cast) this.actors.set(p.who, new StageActor(CAST[p.who], p, this.scene, floor));
    if (set.car) this.car = new StageCar(this.scene, this.room);
    this.framing = Object.values(set.shots)[0]!;
    this.curtain.position.z = -0.2;
    this.curtain.renderOrder = 999;
    this.camera.add(this.curtain);
    this.scene.add(this.camera);
    this.film();
  }

  resize(aspect: number) { this.camera.aspect = aspect; }

  perform(line: Line) {
    this.speaker = line.who;
    if (line.shot) this.show(line.shot);
    if (line.car) this.car?.perform(line.car);
    for (const w of line.walk ?? []) this.actors.get(w.who)?.walk(w);
    for (const [who, actor] of this.actors) {
      actor.angry = who === line.who && !!line.angry;
      const other = who === line.who ? line.to : line.to === who ? line.who : null; // they look at each other
      const at = other && this.actors.get(other);
      if (at) actor.face(at.pos); else if (who === line.who) actor.faceAway();
    }
  }

  private show(shot: ShotId) {
    this.dark = shot === 'black';
    const next = this.set.shots[shot];
    if (!next || next === this.framing) return;
    this.framing = next;
    this.shotT = 0;
    this.cut = true;
  }

  get cueDone() { return [...this.actors.values()].every((a) => a.arrived) && !this.car?.busy; }

  update(dt: number, talking: boolean) {
    this.shotT += dt;
    this.film();
    const { material } = this.curtain, step = dt / FADE;
    material.opacity = Math.min(1, Math.max(0, material.opacity + (this.dark ? step : -step)));
    this.curtain.visible = material.opacity > 0;
    for (const [who, actor] of this.actors) {
      actor.talking = talking && who === this.speaker;
      actor.update(dt, this.camera, this.cut);
    }
    this.car?.update(dt, this.camera);
    this.room.update(this.cut ? 1 : dt, this.camera.position, this.car ? [this.car.pos] : []);
    this.cut = false;
  }

  render(renderer: THREE.WebGLRenderer) { renderer.render(this.scene, this.camera); }
  dispose() { disposeScene(this.scene); }

  private film() {
    const { pos, look, fov } = this.framing, at = new THREE.Vector3(...look), from = new THREE.Vector3(...pos);
    at.y += RING.matY; from.y += RING.matY;
    this.camera.position.copy(from).addScaledVector(at.clone().sub(from).normalize(), Math.min(PUSH_MAX, this.shotT * PUSH_IN));
    this.camera.lookAt(at);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }
}
