import { clampStick, emptyIntent, type IController, type Intent } from './IController';

// Keyboard → Intent. WASD / arrows move.
const KEYMAP: Record<string, keyof Intent> = {
  KeyJ: 'punch', KeyK: 'kick', KeyL: 'ki', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyI: 'block', KeyO: 'charge', Enter: 'start',
};

export class KeyboardController implements IController {
  private down = new Set<string>();
  private pressed = new Set<string>();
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

  /** Was this key pressed since the last read()? (check before calling read) */
  wasPressed(code: string) { return this.pressed.has(code); }

  read(_dt: number): Intent {
    const it = emptyIntent();
    const d = this.down;
    it.x = (d.has('KeyD') || d.has('ArrowRight') ? 1 : 0) - (d.has('KeyA') || d.has('ArrowLeft') ? 1 : 0);
    it.y = (d.has('KeyW') || d.has('ArrowUp') ? 1 : 0) - (d.has('KeyS') || d.has('ArrowDown') ? 1 : 0);
    for (const [code, key] of Object.entries(KEYMAP)) {
      if (key === 'block' || key === 'charge') { if (d.has(code)) (it[key] as boolean) = true; }
      else if (this.pressed.has(code)) (it[key] as boolean) = true;
    }
    this.pressed.clear();
    return clampStick(it);
  }
}
