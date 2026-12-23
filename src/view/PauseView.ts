import type { FighterModel } from '../model/FighterModel';
import { MenuPanel } from './MenuPanel';
import { moveListHtml } from './moveListHtml';

// ============================================================
//  Draws the pause menu (DOM, #pause in index.html) over the
//  frozen fight: the framed option list and the move list.
//  Which option is chosen and what it does: scenes/PauseOverlay.
// ============================================================

export class PauseView {
  private root = document.getElementById('pause')!;
  private menu: MenuPanel;
  private moves: MenuPanel;

  /** `player`: 0 = P1, 1 = P2. The mouse reports through onHover / onPick. */
  constructor(player: number, fighter: FighterModel, labels: string[],
    onHover: (i: number) => void, onPick: (i: number) => void, onMovesClick: () => void) {
    this.root.innerHTML = '';
    this.menu = new MenuPanel(this.root, `${player + 1}P PAUSE`);
    this.menu.options(labels, onHover, onPick);
    this.moves = new MenuPanel(this.root, 'MOVE LIST');
    this.moves.el.classList.add('moves');
    this.moves.el.insertAdjacentHTML('beforeend', moveListHtml(fighter.def));
    this.moves.el.addEventListener('click', onMovesClick);
    this.showMoves(false);
    this.root.classList.add('show');
  }

  highlight(index: number) { this.menu.highlight(index); }

  showMoves(on: boolean) {
    this.menu.el.hidden = on;
    this.moves.el.hidden = !on;
  }

  close() {
    this.root.classList.remove('show');
    this.root.innerHTML = '';
  }
}
