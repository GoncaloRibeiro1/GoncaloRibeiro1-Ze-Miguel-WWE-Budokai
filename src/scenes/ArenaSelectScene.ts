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
//  Left / right changes it. 2 players have to agree: whoever confirms
//  locks the arena on the screen, and it can't be changed (or left)
//  until they unlock it with "back". The fight starts once both have locked it.
// ============================================================

export interface ArenaSelectActions {
  fight(arena: ArenaDef): void;
  back(): void;
}

const MIDDLE = new THREE.Vector3(0, RING.matY, 0);
const TURN = 0.12; // camera, radians per second
const AGREED_DELAY = 0.8; // seconds both locks are shown before the fight

export class ArenaSelectScene implements Scene {
  private view!: ArenaSelectView;
  private index: number;
  private built = new Map<number, { scene: THREE.Scene; arena: ArenaView }>(); // each one the first time it's shown
  private camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 200);
  private angle = Math.PI / 2 - 0.35;
  private locked: boolean[]; // per player
  private agreedT = 0;

  /** `inputs`: one per human. */
  constructor(private inputs: MenuInput[], current: ArenaDef, private actions: ArenaSelectActions) {
    this.locked = inputs.map(() => false);
    this.index = Math.max(0, ARENAS.findIndex((a) => a.id === current.id));
  }

  enter() {
    this.view = new ArenaSelectView(ARENAS.length, this.inputs.length, {
      turn: (by) => this.turn(by),
      pick: () => { if (this.inputs.length === 1) this.toggle(0); }, // with 2, whose click would it be?
      toggle: (player) => this.toggle(player),
    });
    this.view.show(ARENAS[this.index], this.index);
  }

  update(dt: number) {
    for (const [player, input] of this.inputs.entries()) {
      const { move, side, confirm, back } = input.read(dt);
      if (back) {
        if (this.locked[player]) this.toggle(player);
        else if (!this.locked.includes(true)) { menuSfx.back(); this.actions.back(); return; }
      } else if (confirm) {
        if (!this.locked[player]) this.toggle(player);
      } else if (side || move) this.turn(side || move);
    }
    if (this.locked.includes(false)) this.agreedT = 0;
    else if ((this.agreedT += dt) >= (this.inputs.length > 1 ? AGREED_DELAY : 0)) { this.actions.fight(ARENAS[this.index]); return; }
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
    if (this.locked.includes(true)) return;
    this.index = (this.index + by + ARENAS.length) % ARENAS.length;
    menuSfx.move();
    this.view.show(ARENAS[this.index], this.index);
  }

  /** This player locks the arena on the screen, or takes their lock back. */
  private toggle(player: number) {
    this.locked[player] = !this.locked[player];
    if (this.locked[player]) menuSfx.confirm(); else menuSfx.back();
    this.view.lock(this.locked);
  }
}
