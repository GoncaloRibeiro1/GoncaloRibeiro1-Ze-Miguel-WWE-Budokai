import type * as THREE from 'three';
import type { Overlay, Scene } from './Scene';

/** Holds the current scene (and at most one overlay on top of it) and forwards the loop and window events to it. */
export class SceneManager {
  private current: Scene | null = null;
  private overlay: Overlay | null = null;

  get scene() { return this.current; }

  switchTo(next: Scene) {
    this.closeOverlay();
    this.current?.exit?.();
    this.current = next;
    next.enter?.();
  }

  /** The current scene freezes (drawn, not updated) until closeOverlay(). */
  openOverlay(o: Overlay) {
    this.closeOverlay();
    this.overlay = o;
    o.enter?.();
  }

  closeOverlay() {
    this.overlay?.exit?.();
    this.overlay = null;
  }

  update(dt: number) { (this.overlay ?? this.current)?.update(dt); }
  render(renderer: THREE.WebGLRenderer) { this.current?.render(renderer); }
  resize(width: number, height: number) { this.current?.resize?.(width, height); }
}
