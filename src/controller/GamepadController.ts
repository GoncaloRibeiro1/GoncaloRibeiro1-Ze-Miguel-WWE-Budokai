import { clampStick, emptyIntent, type IController, type Intent } from './IController';

// PlayStation / Xbox controller → Intent (browser "standard" mapping).
// `slot`: 0 = the first connected pad, 1 = the second...
const DEAD_ZONE = 0.2;

export class GamepadController implements IController {
  private prev: boolean[] = [];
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
    if (edge(1)) it.ki = true;      // ○ / B
    if (edge(0)) it.jump = true;    // ✕ / A (tap)
    if (b[0]) it.ascend = true;     // ✕ / A (hold: flyers rise)
    if (b[6]) it.descend = true;    // L2 (flyers sink)
    if (edge(5)) it.dash = true;    // R1
    if (b[4]) it.block = true;      // L1
    if (b[7]) it.charge = true;     // R2
    if (edge(9)) it.start = true;   // Start
    if (b.some((x, i) => x && !this.prev[i])) this.onAnyButton?.(); // newly pressed, not just held
    this.prev = b;
    return clampStick(it);
  }
}
