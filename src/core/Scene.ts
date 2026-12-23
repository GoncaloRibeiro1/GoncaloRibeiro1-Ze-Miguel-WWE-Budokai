import type * as THREE from 'three';

// ============================================================
//  A screen of the game (title, select, fight, pause...). The
//  SceneManager runs exactly one at a time. update and render are
//  separate so an overlay (pause) can sit on top of a frozen scene:
//  still drawn, not updated.
// ============================================================

export interface Scene {
  /** Called when the scene becomes the current one. */
  enter?(): void;
  /** Called once per rendered frame. `dt` = real seconds (capped). */
  update(dt: number): void;
  render(renderer: THREE.WebGLRenderer): void;
  resize?(width: number, height: number): void;
  /** Called when another scene replaces this one: release what it owns. */
  exit?(): void;
}

/** Something on top of the current scene that takes over its updates (pause). Draws with the DOM. */
export type Overlay = Pick<Scene, 'enter' | 'update' | 'exit'>;
