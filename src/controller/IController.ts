// ============================================================
//  Controllers decide what a fighter wants and say it as an
//  Intent. Keyboard, gamepad and CPU all produce the same thing,
//  so any controller can drive any fighter (later: online player
//  = a controller that reads remote Intents).
//  Intents are camera-relative; the fight converts them to world
//  space before they reach the model.
// ============================================================

export interface Intent {
  x: number;  // -1..1, screen right is +
  y: number;  // -1..1, + = away from the camera (into the ring)
  punch: boolean; kick: boolean; ki: boolean; jump: boolean; dash: boolean; // pressed this frame
  block: boolean; charge: boolean;                                            // held
  start: boolean;
}

export const emptyIntent = (): Intent => ({
  x: 0, y: 0, punch: false, kick: false, ki: false, jump: false, dash: false, block: false, charge: false, start: false,
});

export interface IController {
  /** Call once per rendered frame. `dt` = real seconds since the last call. */
  read(dt: number): Intent;
}

/** Keep a stick inside the unit circle (diagonals aren't faster). */
export function clampStick(it: Intent): Intent {
  const len = Math.hypot(it.x, it.y);
  if (len > 1) { it.x /= len; it.y /= len; }
  return it;
}
