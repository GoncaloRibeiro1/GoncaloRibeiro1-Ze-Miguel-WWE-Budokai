import type { FighterModel } from '../model/FighterModel';
import { ControlsPanel } from './ControlsPanel';
import { MenuPanel } from './MenuPanel';

// ============================================================
//  Draws the pause menu (DOM, #pause in index.html) over the
//  frozen fight: the framed option list and the move list.
//  Which option is chosen and what it does: scenes/PauseOverlay.
// ============================================================

export class PauseView {
  private root = document.getElementById('pause')!;
  private menu: MenuPanel;
  private moves: ControlsPanel;

  /** `player`: 0 = P1, 1 = P2. The mouse reports through onHover / onPick. */
  constructor(player: number, fighter: FighterModel, labels: string[],
    onHover: (i: number) => void, onPick: (i: number) => void, onMovesTurn: (by: number) => void, onMovesClick: () => void) {
    this.root.innerHTML = '';
    this.menu = new MenuPanel(this.root, `${player + 1}P PAUSE`);
    this.menu.options(labels, onHover, onPick);
    this.moves = new ControlsPanel(this.root, 'MOVE LIST', fighter.def, onMovesTurn, onMovesClick);
    this.showMoves(false);
    this.root.classList.add('show');
  }

  highlight(index: number) { this.menu.highlight(index); }

  showMoves(on: boolean) {
    this.menu.el.hidden = on;
    this.moves.hidden = !on;
    if (on) this.moves.turn(0);
  }

  turnMoves(by: number) { this.moves.turn(by); }

  close() {
    this.root.classList.remove('show');
    this.root.innerHTML = '';
  }
}
