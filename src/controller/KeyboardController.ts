import type { FightButton } from '../model/FighterInput';
import { clampStick, emptyIntent, type IController, type Intent } from './IController';

// Keyboard → Intent. WASD / arrows move.
// A key can be in both maps: Space jumps when pressed and, held, makes flyers ascend.
// Descend is C, not Ctrl: Ctrl+W (descend while moving up) would close the browser tab.
type PressKey = 'punch' | 'kick' | 'ki' | 'jump' | 'dash' | 'start';
type HoldKey = 'block' | 'charge' | 'ascend' | 'descend' | 'kickHeld';
const PRESS: Record<string, PressKey> = {
  KeyJ: 'punch', KeyK: 'kick', KeyL: 'ki', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', Escape: 'start',
};
const HOLD: Record<string, HoldKey> = {
  KeyI: 'block', KeyO: 'charge', Space: 'ascend', KeyC: 'descend', KeyK: 'kickHeld',
};

const TAPS: Record<string, FightButton> = {
  KeyJ: 'punch', KeyK: 'kick', KeyL: 'ki', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyI: 'block', KeyO: 'charge', KeyC: 'descend', KeyU: 'transform',
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

export class KeyboardController implements IController {
  readonly device = 'keyboard';
  private down = new Set<string>();
  private pressed = new Set<string>();
  onAnyKey?: () => void;

  constructor() {
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      if (!e.repeat) this.onAnyKey?.();
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }

  /** Was this key pressed since the last read()? (check before calling read) */
  wasPressed(code: string) { return this.pressed.has(code); }

  /** End of the frame: a press nobody read is dropped, or it would fire later in some other screen. */
  forgetPresses() { this.pressed.clear(); }

  read(_dt: number): Intent {
    const it = emptyIntent();
    const d = this.down;
    it.x = (d.has('KeyD') || d.has('ArrowRight') ? 1 : 0) - (d.has('KeyA') || d.has('ArrowLeft') ? 1 : 0);
    it.y = (d.has('KeyW') || d.has('ArrowUp') ? 1 : 0) - (d.has('KeyS') || d.has('ArrowDown') ? 1 : 0);
    for (const [code, key] of Object.entries(PRESS)) if (this.pressed.has(code)) it[key] = true;
    for (const [code, key] of Object.entries(HOLD)) if (d.has(code)) it[key] = true;
    // only two keys: many keyboards can't report U + O + L together (the third one never arrives)
    it.transform = d.has('KeyO') && d.has('KeyU');
    for (const [code, button] of Object.entries(TAPS)) if (this.pressed.has(code)) it.tapped.push(button);
    it.gas = d.has('KeyW') ? 1 : 0; it.brake = d.has('KeyS') ? 1 : 0; it.steer = (d.has('KeyD') ? 1 : 0) - (d.has('KeyA') ? 1 : 0);
    it.drift = d.has('Space');
    this.pressed.clear();
    return clampStick(it);
  }
}
