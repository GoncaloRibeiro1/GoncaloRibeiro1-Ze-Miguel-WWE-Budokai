import type * as THREE from 'three';
import type { Scene } from './Scene';

/** Holds the current scene and forwards the loop and window events to it. */
export class SceneManager {
  private current: Scene | null = null;

  get scene() { return this.current; }

  switchTo(next: Scene) {
    this.current?.exit?.();
    this.current = next;
    next.enter?.();
  }

  update(dt: number) { this.current?.update(dt); }
  render(renderer: THREE.WebGLRenderer) { this.current?.render(renderer); }
  resize(width: number, height: number) { this.current?.resize?.(width, height); }
}
