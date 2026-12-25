import type { MenuInput } from '../controller/MenuInput';
import type { Overlay } from '../core/Scene';
import type { FighterModel } from '../model/FighterModel';
import { menuSfx } from '../view/AudioView';
import { PauseView } from '../view/PauseView';

// ============================================================
//  Pause menu, opened over a fight by either player (Budokai
//  style: "1P PAUSE"). While it's up the SceneManager doesn't
//  update the fight, only draws it, so everything stays frozen.
//  To add an option, add a line to `options` (or to `others` in main.ts).
// ============================================================

/** Supplied by main.ts, which knows the other screens. `others`: ways out of this fight, which depend on the mode. */
export interface PauseActions { resume(): void; others: { label: string; run: () => void }[] }

export class PauseOverlay implements Overlay {
  private view!: PauseView;
  private index = 0;
  private inMoves = false;
  private options: { label: string; run: () => void }[];

  constructor(private player: number, private fighter: FighterModel, private input: MenuInput, private actions: PauseActions) {
    this.options = [
      { label: 'Continue Battle', run: () => actions.resume() },
      { label: 'View Move List', run: () => this.setMoves(true) },
      ...actions.others,
    ];
  }

  enter() {
    this.view = new PauseView(this.player, this.fighter, this.options.map((o) => o.label),
      (i) => this.select(i), (i) => { this.select(i); this.confirm(); }, (by) => this.turnMoves(by), () => this.back());
    this.view.highlight(this.index);
    menuSfx.open();
  }

  update(dt: number) {
    const { move, side, confirm, back } = this.input.read(dt);
    if (this.inMoves) { if (confirm || back) this.back(); else if (side) this.turnMoves(side); return; }
    if (move) this.select((this.index + move + this.options.length) % this.options.length);
    if (back) this.back(); else if (confirm) this.confirm();
  }

  exit() { this.view.close(); }

  private select(i: number) {
    if (i === this.index) return;
    this.index = i;
    this.view.highlight(i);
    menuSfx.move();
  }

  private confirm() { menuSfx.confirm(); this.options[this.index].run(); }

  /** Move list → menu → fight. */
  private back() {
    menuSfx.back();
    if (this.inMoves) this.setMoves(false); else this.actions.resume();
  }

  private turnMoves(by: number) { menuSfx.move(); this.view.turnMoves(by); }

  private setMoves(on: boolean) { this.inMoves = on; this.view.showMoves(on); }
}
