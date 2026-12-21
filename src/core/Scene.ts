import type * as THREE from 'three';

// ============================================================
//  A screen of the game (title, select, fight, pause...). The
//  SceneManager runs exactly one at a time. update and render are
//  separate so an overlay (pause) can later draw a frozen scene
//  underneath without updating it.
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
