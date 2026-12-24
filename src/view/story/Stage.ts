import type * as THREE from 'three';
import type { Line } from '../../data/story';

/** The set of a cutscene: the place, who is in it and the camera. Which line it is, is up to the scene. */
export interface Stage {
  resize(aspect: number): void;
  /** A line begins: camera, who turns to whom. */
  perform(line: Line): void;
  /** What the line's cue asked for has happened. */
  readonly cueDone: boolean;
  /** `talking`: the text is still coming. */
  update(dt: number, talking: boolean): void;
  render(renderer: THREE.WebGLRenderer): void;
  dispose(): void;
}
