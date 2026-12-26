import type { DeviceKind } from './deviceIcons';
import type { ButtonRace } from '../model/ButtonRace';
import type { FightButton } from '../model/FighterInput';

// ============================================================
//  The button to press in a clash: one per human,
//  each drawn as it looks on their own device. P1's is on the
//  left, P2's on the right; a lone player's is in the middle.
//  A special clash also shows who has won how many races.
//  DOM from index.html, styles: #clash in style.css.
// ============================================================

/** Same buttons as KeyboardController and GamepadController. */
const LABELS: Record<DeviceKind, Partial<Record<FightButton, string>>> = {
  keyboard: { punch: 'J', kick: 'K', ki: 'L', jump: 'SPACE', dash: 'SHIFT', block: 'I', charge: 'O', descend: 'C', transform: 'U', up: 'W ↑', down: 'S ↓', left: 'A ←', right: 'D →' },
  pad: { punch: '□', kick: '△', ki: '○', jump: '✕', dash: 'R1', block: 'L1', charge: 'R2', descend: 'R3', up: '↑', down: '↓', left: '←', right: '→', transform: 'L2', l3: 'L3' },
};

export class ClashPromptView {
  private root = document.getElementById('clash')!;
  private buttons = [...this.root.children] as HTMLElement[];
  private score = document.getElementById('clash-score')!;
  /** Dots to fill as races are won, from the title outwards: P1's and P2's. */
  private dots = [[...this.score.querySelectorAll('i')].slice(0, 2).reverse(), [...this.score.querySelectorAll('i')].slice(2)];

  /** Once per rendered frame. `wins`: races won so far, in a special clash. `devices`: what P1 and P2 play on (undefined = the CPU, which needs no prompt). */
  update(race: ButtonRace | null, wins: readonly [number, number] | null, devices: (DeviceKind | undefined)[]) {
    this.score.classList.toggle('show', !!wins);
    this.root.classList.toggle('scored', !!wins);
    if (wins) this.dots.forEach((dots, i) => dots.forEach((d, k) => d.classList.toggle('won', k < wins[i])));
    const on = !!race?.prompting;
    this.root.classList.toggle('show', on);
    if (!on) return;
    this.root.classList.toggle('alone', devices.filter(Boolean).length === 1);
    this.buttons.forEach((el, i) => {
      el.hidden = !devices[i];
      if (!devices[i]) return;
      const button = race!.buttons[i];
      const device = LABELS[devices[i]!][button] ? devices[i]! : 'pad'; // a lone player may touch the other device after the draw
      const label = LABELS[device][button]!;
      el.className = `${device} on-${button}${label.length > 3 ? ' word' : ''}${race!.locked[i] > 0 ? ' locked' : ''}`;
      if (el.textContent !== label) el.textContent = label;
    });
  }

  hide() { this.root.classList.remove('show'); this.score.classList.remove('show'); }
}
