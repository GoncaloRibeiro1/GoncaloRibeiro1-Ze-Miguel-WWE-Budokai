import * as THREE from 'three';
import { EventBus } from '../../core/EventBus';
import { ARENAS } from '../../data/arenas';
import { RING } from '../../data/config';
import { CAST, type CastId, type Line } from '../../data/story';
import type { MatchEvent } from '../../model/events';
import { createArenaView } from '../arenas';
import type { ArenaView } from '../arenas/ArenaView';
import { disposeScene } from '../toon';
import { SofaKid } from './SofaKid';
import type { Stage } from './Stage';
import { TvMatch } from './TvMatch';

// ============================================================
//  The three kids on the basement sofa, from behind, playing on
//  the TV. The camera looks along +z, so +x is on the LEFT of the
//  screen. Positions go with the sofa and TV in data/basement.ts.
// ============================================================

const Y = RING.matY;
const SOFA = { x: -4.74, z: -0.86 }, TV = { x: -4.8, y: 1.01, z: 1.385 };
const SEAT = 0.6;            // metres between them
const SHOULDERS = 0.9;       // above the floor, sitting down
type KidId = 'ze' | 'pedro' | 'joao';
type SofaShot = 'sofa' | 'tv' | KidId; // the sofa from behind with the TV, the TV alone, or one of them up close
const LEFT_TO_RIGHT: readonly KidId[] = ['ze', 'pedro', 'joao'];
const PLAYERS: readonly [KidId, KidId] = ['ze', 'joao'];
const seat = (who: KidId) => SOFA.x - (LEFT_TO_RIGHT.indexOf(who) - 1) * SEAT;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, Y + y, z);

interface Framing { pos: THREE.Vector3; look: THREE.Vector3; fov: number }
const upClose = (who: KidId): Framing => ({ pos: v(seat(who) * 0.7 + SOFA.x * 0.3, 1.72, -2.9), look: v(seat(who) * 0.8 + SOFA.x * 0.2, 1.02, SOFA.z), fov: 34 });
const SHOTS: Record<SofaShot, Framing> = {
  sofa: { pos: v(-4.77, 2.2, -3.1), look: v(-4.77, 0.7, 0.4), fov: 38 },
  tv: { pos: v(-4.8, 1.25, -0.5), look: v(-4.8, 0.9, TV.z), fov: 39 },
  ze: upClose('ze'), joao: upClose('joao'), pedro: upClose('pedro'),
};
const PUSH_IN = 0.018; // the camera creeps forward all the time: metres per second…
const PUSH_MAX = 0.3;  // …up to this much

export class SofaStage implements Stage {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(SHOTS.sofa.fov, 16 / 9, 0.05, 100);
  private room: ArenaView;
  private tv = new TvMatch([CAST[PLAYERS[0]].name, CAST[PLAYERS[1]].name]);
  private glow = new THREE.PointLight(0xa9c8ff, 0.7, 4);
  private kids: Record<KidId, SofaKid>;
  private shot: SofaShot = 'sofa';
  private shotT = 0;
  private clock = 0;
  private speaker: CastId | null = null;
  private lost = false;

  constructor() {
    this.room = createArenaView(this.scene, new EventBus<MatchEvent>(), ARENAS.find((a) => a.id === 'basement')!);
    const screen = this.tv.screen(1.22, 0.68);
    screen.position.set(TV.x, Y + TV.y, TV.z);
    screen.rotation.y = Math.PI;
    this.glow.position.set(TV.x, Y + 1.1, TV.z - 0.5);
    this.scene.add(screen, this.glow);
    const sit = (who: KidId) => new SofaKid(CAST[who], v(seat(who), SHOULDERS, SOFA.z), this.scene);
    this.kids = { ze: sit('ze'), joao: sit('joao'), pedro: sit('pedro') };
    this.film();
  }

  resize(aspect: number) { this.camera.aspect = aspect; }

  perform(line: Line) {
    this.speaker = line.who;
    if (line.cue === 'tvKo') { this.lost = true; this.tv.finish(); }
    if (line.shot && line.shot in SHOTS && line.shot !== this.shot) { this.shot = line.shot as SofaShot; this.shotT = 0; }
    for (const who of LEFT_TO_RIGHT) {
      const kid = this.kids[who];
      // whoever is spoken to looks back
      const towards = who === line.who ? line.to : line.to === who ? line.who : undefined;
      kid.turned = towards ? (LEFT_TO_RIGHT.indexOf(towards as KidId) < LEFT_TO_RIGHT.indexOf(who) ? -1 : 1) : 0;
      kid.angry = who === line.who && !!line.angry;
    }
  }

  get cueDone() { return !this.lost || this.tv.finished; }

  update(dt: number, talking: boolean) {
    this.clock += dt;
    this.shotT += dt;
    this.tv.update(dt);
    this.film();
    for (const who of LEFT_TO_RIGHT) {
      const kid = this.kids[who];
      kid.playing = PLAYERS.includes(who) && !this.lost;
      kid.talking = talking && who === this.speaker;
      kid.mesh.visible = this.shot !== 'tv';
      kid.update(dt, this.camera.position);
    }
    this.glow.intensity = 0.7 + Math.sin(this.clock * 7) * 0.12 + Math.sin(this.clock * 17) * 0.08;
    this.room.update(dt, this.camera.position, []);
  }

  render(renderer: THREE.WebGLRenderer) {
    this.tv.render(renderer);
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.tv.dispose();
    disposeScene(this.scene);
  }

  private film() {
    const { pos, look, fov } = SHOTS[this.shot], ahead = Math.min(PUSH_MAX, this.shotT * PUSH_IN);
    this.camera.position.copy(pos).addScaledVector(look.clone().sub(pos).normalize(), ahead);
    this.camera.lookAt(look);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }
}
