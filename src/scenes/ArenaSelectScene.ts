import * as THREE from 'three';
import type { MenuInput } from '../controller/MenuInput';
import { EventBus } from '../core/EventBus';
import type { Scene } from '../core/Scene';
import { RING } from '../data/config';
import { ARENAS, type ArenaDef } from '../data/arenas';
import type { MatchEvent } from '../model/events';
import { ArenaSelectView } from '../view/ArenaSelectView';
import { createArenaView } from '../view/arenas';
import type { ArenaView } from '../view/arenas/ArenaView';
import { menuSfx } from '../view/AudioView';
import { disposeScene } from '../view/toon';

// ============================================================
//  Where to fight, after character select. The highlighted arena
//  is the real one, empty, with the camera going slowly round it.
//  Left / right changes it; with 2 players, either of them can.
// ============================================================

export interface ArenaSelectActions {
  fight(arena: ArenaDef): void;
  back(): void;
}

const MIDDLE = new THREE.Vector3(0, RING.matY, 0);
const TURN = 0.12; // camera, radians per second

export class ArenaSelectScene implements Scene {
  private view!: ArenaSelectView;
  private index: number;
  private built = new Map<number, { scene: THREE.Scene; arena: ArenaView }>(); // each one the first time it's shown
  private camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 200);
  private angle = Math.PI / 2 - 0.35;

  constructor(private inputs: MenuInput[], current: ArenaDef, private actions: ArenaSelectActions) {
    this.index = Math.max(0, ARENAS.findIndex((a) => a.id === current.id));
  }

  enter() {
    this.view = new ArenaSelectView(ARENAS.length, (by) => this.turn(by), () => this.confirm());
    this.view.show(ARENAS[this.index], this.index);
  }

  update(dt: number) {
    for (const input of this.inputs) {
      const { move, side, confirm, back } = input.read(dt);
      if (back) { menuSfx.back(); this.actions.back(); return; }
      if (confirm) { this.confirm(); return; }
      if (side || move) this.turn(side || move);
    }
    this.angle += TURN * dt;
    const def: ArenaDef = ARENAS[this.index], { x, z, radius, height } = def.preview ?? { x: 0, z: 0, radius: def.cameraRadius, height: 6.5 };
    this.camera.position.set(x + Math.cos(this.angle) * radius, height, z + Math.sin(this.angle) * radius);
    this.camera.lookAt(x, 1.6, z);
    this.current().arena.update(dt, this.camera.position, [MIDDLE]);
  }

  render(renderer: THREE.WebGLRenderer) { renderer.render(this.current().scene, this.camera); }

  resize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  exit() {
    this.view.close();
    for (const { scene } of this.built.values()) disposeScene(scene);
  }

  private current() {
    let b = this.built.get(this.index);
    if (!b) {
      const scene = new THREE.Scene();
      b = { scene, arena: createArenaView(scene, new EventBus<MatchEvent>(), ARENAS[this.index]) };
      this.built.set(this.index, b);
    }
    return b;
  }

  private turn(by: number) {
    this.index = (this.index + by + ARENAS.length) % ARENAS.length;
    menuSfx.move();
    this.view.show(ARENAS[this.index], this.index);
  }

  private confirm() { menuSfx.confirm(); this.actions.fight(ARENAS[this.index]); }
}
