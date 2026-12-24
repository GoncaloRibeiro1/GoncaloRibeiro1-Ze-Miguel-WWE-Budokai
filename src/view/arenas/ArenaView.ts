import type { Vector3 } from 'three';

/** What a fight needs from the drawing of its arena. Views subscribe to the match events themselves. */
export interface ArenaView {
  /** `eye`: where the camera is. `subjects`: what it must be able to see (the fighters' feet). `focus`: what a cutscene is looking at. */
  update(dt: number, eye: Vector3, subjects: readonly Vector3[], focus?: Vector3): void;
  /** New round: repair the damage. */
  reset(): void;
}
