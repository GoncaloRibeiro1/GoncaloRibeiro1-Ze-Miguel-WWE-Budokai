// ============================================================
//  Controllers decide what a fighter wants and say it as an
//  Intent. Keyboard, gamepad and CPU all produce the same thing,
//  so any controller can drive any fighter (later: online player
//  = a controller that reads remote Intents).
//  Players' Intents are camera-relative (space 'camera'); the
//  FightScene converts those to world space before they reach the
//  model. A controller that already thinks in world space (the CPU)
//  says so with space 'world' and is passed through unchanged, so it
//  never needs the camera.
// ============================================================

import type { FightButton } from '../model/FighterInput';

/** What a person holds: the view draws its buttons. */
export type InputDevice = 'keyboard' | 'pad';

export type IntentSpace = 'camera' | 'world';

export interface Intent {
  /** 'camera': x = screen right, y = away from the camera. 'world': x = world X, y = world Z. */
  space: IntentSpace;
  x: number;  // -1..1
  y: number;  // -1..1
  punch: boolean; kick: boolean; ki: boolean; jump: boolean; dash: boolean; // pressed this frame
  block: boolean; charge: boolean; ascend: boolean; descend: boolean;         // held
  transform: boolean; // held: the device's whole combination for it
  kickHeld: boolean; // the kick button is still down (Futebol de Cave charges the shot with it)
  /** Driving: the pedals, 0..1, and the wheel, -1 (left)..1, and drifting (held). */
  gas: number; brake: number; steer: number; drift: boolean;
  start: boolean;
  /** Every button that went down this frame, whatever it does. */
  tapped: FightButton[];
}

export const emptyIntent = (space: IntentSpace = 'camera'): Intent => ({
  space, x: 0, y: 0, punch: false, kick: false, ki: false, jump: false, dash: false,
  block: false, charge: false, ascend: false, descend: false, transform: false, kickHeld: false, gas: 0, brake: 0, steer: 0, drift: false, start: false, tapped: [],
});

export interface IController {
  /** The device in the player's hands (left out by the CPU). */
  readonly device?: InputDevice;
  /** Call once per rendered frame. `dt` = real seconds since the last call. */
  read(dt: number): Intent;
}

/** Keep a stick inside the unit circle (diagonals aren't faster). */
export function clampStick(it: Intent): Intent {
  const len = Math.hypot(it.x, it.y);
  if (len > 1) { it.x /= len; it.y /= len; }
  return it;
}
