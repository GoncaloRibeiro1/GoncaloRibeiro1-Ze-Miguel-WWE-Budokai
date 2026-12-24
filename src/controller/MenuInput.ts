import type { IController } from './IController';
import type { KeyboardController } from './KeyboardController';

// ============================================================
//  Menu navigation from the same devices that drive a fighter:
//  stick / d-pad / WASD / arrows move the highlight (`side`:
//  left / right, e.g. a character's versions),
//  ✕ □ / Space J Enter confirm, ○ △ / L K Esc (or Start) go back,
//  R1 / Shift agree to swap devices (before a tournament fight).
//  Holding a direction repeats, like any console menu.
// ============================================================

type Step = -1 | 0 | 1;
export interface MenuActions { move: Step; side: Step; confirm: boolean; back: boolean; swap: boolean }

const REPEAT_FIRST = 0.35; // seconds held before the highlight starts repeating
const REPEAT_NEXT = 0.12;

export class MenuInput {
  private held = '';
  private repeatT = 0;

  /** `keyboard`: also listen for Enter. Leave it out for a player who only has a pad. */
  constructor(private device: IController, private keyboard?: KeyboardController) {}

  read(dt: number): MenuActions {
    // Enter only means something in menus, so it isn't in the Intent: check it first
    // (reading the device clears it). Esc and the pad's Start arrive as `start`.
    const enter = this.keyboard?.wasPressed('Enter') ?? false;
    const it = this.device.read(dt);

    // one axis at a time: a stick pushed sideways is never perfectly level
    const sideways = Math.abs(it.x) > Math.abs(it.y);
    const move: Step = sideways ? 0 : it.y > 0.5 ? -1 : it.y < -0.5 ? 1 : 0; // up = previous option
    const side: Step = !sideways ? 0 : it.x > 0.5 ? 1 : it.x < -0.5 ? -1 : 0;
    const dir = move || side ? `${move},${side}` : '';
    let fire = false;
    if (dir !== this.held) { fire = true; this.repeatT = REPEAT_FIRST; }
    else if (dir && (this.repeatT -= dt) <= 0) { fire = true; this.repeatT = REPEAT_NEXT; }
    this.held = dir;

    return {
      move: fire ? move : 0,
      side: fire ? side : 0,
      confirm: enter || it.jump || it.punch,
      back: it.start || it.ki || it.kick,
      swap: it.dash,
    };
  }
}
