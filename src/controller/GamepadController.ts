import type { FightButton } from '../model/FighterInput';
import { clampStick, emptyIntent, type IController, type Intent } from './IController';

// PlayStation / Xbox controller → Intent (browser "standard" mapping).
// `slot`: 0 = the first connected pad, 1 = the second...
const DEAD_ZONE = 0.2;
const STEER_DEAD = 0.1; // the wheel answers sooner than walking does
const FLICK = 0.6; // pushing the stick this far from rest counts as pressing that direction
/** Button number → what it is in a fight. */
const TAPS: Record<number, FightButton> = {
  0: 'jump', 1: 'ki', 2: 'punch', 3: 'kick', 4: 'block', 5: 'dash', 6: 'transform', 7: 'charge',
  10: 'l3', 11: 'descend', 12: 'up', 13: 'down', 14: 'left', 15: 'right',
};

export class GamepadController implements IController {
  readonly device = 'pad';
  private prev: boolean[] = [];
  private stickRested = true; // back in the middle since its last flick
  onAnyButton?: () => void;

  constructor(private slot = 0) {}

  /** Pads the browser can see (it hides a pad until one of its buttons is pressed). */
  static connected(): Gamepad[] {
    return [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected);
  }

  /** Is there a pad in this slot? */
  get isConnected() { return this.slot < GamepadController.connected().length; }

  read(_dt: number): Intent {
    const it = emptyIntent();
    const pad = GamepadController.connected()[this.slot];
    if (!pad) return it;

    const b = pad.buttons.map((x) => x.pressed);
    const edge = (i: number) => b[i] && !this.prev[i];
    const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
    if (Math.hypot(ax, ay) > DEAD_ZONE) { it.x = ax; it.y = -ay; }
    if (b[15]) it.x = 1; if (b[14]) it.x = -1; if (b[12]) it.y = 1; if (b[13]) it.y = -1; // d-pad
    if (edge(2)) it.punch = true;   // □ / X
    if (edge(3)) it.kick = true;    // △ / Y
    if (b[3]) it.kickHeld = true;
    if (edge(1)) it.ki = true;      // ○ / B
    if (edge(0)) it.jump = true;    // ✕ / A (tap)
    if (b[0]) it.ascend = true;     // ✕ / A (hold: flyers rise)
    if (b[11]) it.descend = true;   // R3: press the right stick (hold: flyers sink)
    if (edge(5)) it.dash = true;    // R1
    if (b[4]) it.block = true;      // L1
    if (b[7]) it.charge = true;     // R2
    if (b[6] && b[7] && b[1]) it.transform = true; // L2 + R2 + ○
    it.gas = pad.buttons[7]?.value ?? 0; it.brake = pad.buttons[6]?.value ?? 0; // R2, L2: how far down they are
    if (b[5]) it.drift = true;      // R1 (hold)
    if (Math.abs(ax) > STEER_DEAD) it.steer = Math.sign(ax) * Math.min(1, (Math.abs(ax) - STEER_DEAD) / (0.95 - STEER_DEAD));
    if (edge(9)) it.start = true;   // Start
    for (const [i, button] of Object.entries(TAPS)) if (edge(Number(i))) it.tapped.push(button);
    const push = Math.hypot(ax, ay);
    if (push < FLICK / 2) this.stickRested = true;
    else if (push > FLICK && this.stickRested) {
      this.stickRested = false;
      it.tapped.push(Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : ay > 0 ? 'down' : 'up');
    }
    if (b.some((x, i) => x && !this.prev[i])) this.onAnyButton?.(); // newly pressed, not just held
    this.prev = b;
    return clampStick(it);
  }
}
