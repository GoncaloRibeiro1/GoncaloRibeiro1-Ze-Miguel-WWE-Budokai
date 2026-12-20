// ============================================================
//  Input → "Intent". Keyboard, PlayStation/Xbox controller and
//  the CPU all produce the same Intent, so a Fighter doesn't
//  care who controls it (later: online player = remote Intent).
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

const KEYMAP: Record<string, keyof Intent> = {
  KeyJ: 'punch', KeyK: 'kick', KeyL: 'ki', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyI: 'block', KeyO: 'charge', Enter: 'start',
};

export class PlayerInput {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private padPrev: boolean[] = [];
  onAnyKey?: () => void;

  constructor() {
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      this.onAnyKey?.();
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }

  wasPressed(code: string) { return this.pressed.has(code); }

  /** Call once per rendered frame. */
  read(): Intent {
    const it = emptyIntent();
    const d = this.down;
    it.x = (d.has('KeyD') || d.has('ArrowRight') ? 1 : 0) - (d.has('KeyA') || d.has('ArrowLeft') ? 1 : 0);
    it.y = (d.has('KeyW') || d.has('ArrowUp') ? 1 : 0) - (d.has('KeyS') || d.has('ArrowDown') ? 1 : 0);
    for (const [code, key] of Object.entries(KEYMAP)) {
      if (key === 'block' || key === 'charge') { if (d.has(code)) (it[key] as boolean) = true; }
      else if (this.pressed.has(code)) (it[key] as boolean) = true;
    }

    // --- gamepad (standard mapping: PS / Xbox)
    const pad = navigator.getGamepads?.().find((p) => p && p.connected);
    if (pad) {
      const b = pad.buttons.map((x) => x.pressed);
      const edge = (i: number) => b[i] && !this.padPrev[i];
      const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
      const dead = 0.2;
      if (Math.hypot(ax, ay) > dead) { it.x = ax; it.y = -ay; }
      if (b[15]) it.x = 1; if (b[14]) it.x = -1; if (b[12]) it.y = 1; if (b[13]) it.y = -1;
      if (edge(2)) it.punch = true;   // □ / X
      if (edge(3)) it.kick = true;    // △ / Y
      if (edge(1)) it.ki = true;      // ○ / B
      if (edge(0)) it.jump = true;    // ✕ / A
      if (edge(5)) it.dash = true;    // R1
      if (b[4]) it.block = true;      // L1
      if (b[7] || b[6]) it.charge = true; // R2 / L2
      if (edge(9)) it.start = true;   // Start
      if (b.some((x) => x)) this.onAnyKey?.();
      this.padPrev = b;
    }
    const len = Math.hypot(it.x, it.y);
    if (len > 1) { it.x /= len; it.y /= len; }
    this.pressed.clear();
    return it;
  }
}
