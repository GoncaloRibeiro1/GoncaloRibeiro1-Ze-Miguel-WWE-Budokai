/**
 * What a fighter wants to do this step, in WORLD space.
 * Controllers produce camera-relative Intents; the game converts them
 * to this before they reach the model, so the model never knows the camera.
 */
export interface FighterInput {
  moveX: number; moveZ: number;                                               // wish direction, length ≤ 1
  punch: boolean; kick: boolean; ki: boolean; jump: boolean; dash: boolean;   // pressed this step
  block: boolean; charge: boolean; ascend: boolean; descend: boolean;         // held
}
