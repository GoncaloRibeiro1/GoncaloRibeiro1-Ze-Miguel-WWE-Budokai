import type { IController } from './IController';
import type { KeyboardController } from './KeyboardController';

// ============================================================
//  Menu navigation from the same devices that drive a fighter:
//  stick / d-pad / WASD / arrows move the highlight,
//  ✕ □ / Space J Enter confirm, ○ △ / L K Esc (or Start) go back.
//  Holding a direction repeats, like any console menu.
// ============================================================

export interface MenuActions { move: -1 | 0 | 1; confirm: boolean; back: boolean }

const REPEAT_FIRST = 0.35; // seconds held before the highlight starts repeating
const REPEAT_NEXT = 0.12;

export class MenuInput {
  private heldDir = 0;
  private repeatT = 0;

  constructor(private device: IController, private keyboard: KeyboardController) {}

  read(dt: number): MenuActions {
    // Enter only means something in menus, so it isn't in the Intent: check it first
    // (reading the device clears it). Esc and the pad's Start arrive as `start`.
    const enter = this.keyboard.wasPressed('Enter');
    const it = this.device.read(dt);

    const dir = it.y > 0.5 ? -1 : it.y < -0.5 ? 1 : 0; // up = previous option
    let move: -1 | 0 | 1 = 0;
    if (dir !== this.heldDir) { move = dir; this.repeatT = REPEAT_FIRST; }
    else if (dir && (this.repeatT -= dt) <= 0) { move = dir; this.repeatT = REPEAT_NEXT; }
    this.heldDir = dir;

    return {
      move,
      confirm: enter || it.jump || it.punch,
      back: it.start || it.ki || it.kick,
    };
  }
}
