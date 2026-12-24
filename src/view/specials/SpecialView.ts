import type * as THREE from 'three';
import type { EffectsView } from '../EffectsView';
import type { Look } from '../../data/characters';
import type { Shot } from '../FightCamera';
import type { Pose } from '../rig';
import type { Joints } from '../rigMath';

/** How the OPPONENT is drawn while they take part in a cutscene. */
export interface Guest {
  pose: Pose;
  prop?(ctx: CanvasRenderingContext2D, joints: Joints): void;
  stage: { pos: THREE.Vector3; facing: THREE.Vector3 };
}

/** Draws one fighter's special for the whole fight (hidden while it isn't being used). Only READS the model. */
export interface SpecialView {
  /** How the body stands right now, while the state is 'special'. `clock` = seconds, for trembling and the like. */
  pose(clock: number): Pose;
  /** Something held, drawn over the body while the state is 'special' (rig units, facing right). */
  prop?(ctx: CanvasRenderingContext2D, joints: Joints): void;
  /** The body's look, if the special changes it (closed eyes). */
  look?(): Look;
  /** The body's look outside the special, while something of it lasts (a hat). Null = as usual. */
  wearing?(): Look | null;
  /** Aura strength while the state is 'special' (default 1). */
  aura?(): number;
  /** Draw the body somewhere else than where the model is, facing `facing` (null = as usual). */
  stage?(): { pos: THREE.Vector3; facing: THREE.Vector3 } | null;
  /** The opponent's part in the cutscene (null = they are drawn as usual). */
  guest?(): Guest | null;
  /** Cutscene: where the camera is this frame (null = the normal fight camera, which `cam` shows when this is called). */
  shot?(cam: THREE.Camera): Shot | null;
  /** New round: clear away what the last one left behind. */
  reset?(): void;
  /** Once per rendered frame, after the camera. simDt = simulation time that passed (0 in a freeze-frame), dt = real time. */
  update(dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView): void;
}
