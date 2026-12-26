import type { CharacterDef } from '../data/characters';
import { BURST } from './burst';
import { SelectWheel, type WheelState } from './SelectWheel';

// ============================================================
//  Draws the character select screen (DOM, #select in index.html):
//  background, heading, VS burst and one SelectWheel per player.
//  The middle uses the main menu's scaled 1280 × 720 stage (--u in
//  style.css); the wheels are pinned to the screen edges, half visible.
//  Who is chosen and what buttons do: scenes/SelectScene.
// ============================================================

/** What the mouse can do; keys and pads go through the scene. */
export interface SelectMouse {
  turn(player: number, by: number): void;
  version(player: number, by: number): void;
  confirm(player: number): void;
}

export class SelectView {
  private root = document.getElementById('select')!;
  private wheels: SelectWheel[];
  private ready = [false, false];

  constructor(tags: [string, string], slots: number, defAt: (player: number, slot: number) => CharacterDef | null,
    winsAt: (slot: number) => number, mouse: SelectMouse) {
    document.body.classList.add('on-select'); // shows this screen, hides the HUD
    this.root.innerHTML = `<div class="stage">
      <div class="vs">${BURST}<span>VS</span></div>
      <div class="heading"><span>Select</span><span>Characters</span></div>
      <div class="help"><b>↑ ↓</b> Character &nbsp; <b>← →</b> Version<br/><b>✕</b> / <b>Enter</b> Select &nbsp; <b>○</b> / <b>Esc</b> Back</div>
    </div>`;
    this.wheels = tags.map((tag, p) => {
      const w = new SelectWheel(p, tag, slots, (slot) => defAt(p, slot), winsAt, {
        turn: (by) => mouse.turn(p, by), version: (by) => mouse.version(p, by), confirm: () => mouse.confirm(p),
      });
      this.root.prepend(w.el);
      return w;
    });
  }

  show(player: number, state: WheelState) {
    this.wheels[player].show(state);
    this.ready[player] = state.ready;
    this.root.classList.toggle('go', this.ready.every(Boolean));
  }

  update(dt: number) { for (const w of this.wheels) w.update(dt); }

  close() {
    this.root.innerHTML = '';
    this.root.classList.remove('go');
    document.body.classList.remove('on-select');
  }
}
