import { listCombos, TECHNIQUES } from '../data/moveList';
import type { HitKind } from '../data/attacks';
import type { FighterModel } from '../model/FighterModel';

// ============================================================
//  Draws the pause menu (DOM, #pause in index.html) over the
//  frozen fight: the framed option list and the move list.
//  Which option is chosen and what it does: scenes/PauseOverlay.
// ============================================================

const ENDS: Record<HitKind, string> = { launch: 'launches', heavy: 'knocks away', light: 'stays close' };
const KEY = { P: 'J', K: 'K' }, PAD = { P: '□', K: '△' };

export class PauseView {
  private root = document.getElementById('pause')!;
  private items: HTMLElement[] = [];
  private menu: HTMLElement;
  private moves: HTMLElement;

  /** `player`: 0 = P1, 1 = P2. The mouse reports through onHover / onPick. */
  constructor(player: number, fighter: FighterModel, labels: string[],
    onHover: (i: number) => void, onPick: (i: number) => void, onMovesClick: () => void) {
    this.root.innerHTML = '';
    this.menu = this.panel(`${player + 1}P PAUSE`);
    this.items = labels.map((label, i) => {
      const el = document.createElement('div');
      el.className = 'option';
      el.textContent = label;
      el.addEventListener('pointermove', () => onHover(i));
      el.addEventListener('click', () => onPick(i));
      this.menu.append(el);
      return el;
    });
    this.moves = this.panel('MOVE LIST');
    this.moves.classList.add('moves');
    this.moves.insertAdjacentHTML('beforeend', movesHtml(fighter));
    this.moves.addEventListener('click', onMovesClick);
    this.showMoves(false);
    this.root.classList.add('show');
  }

  private panel(title: string) {
    const el = document.createElement('div');
    el.className = 'panel';
    el.innerHTML = `<i class="corner"></i><i class="corner"></i><i class="corner"></i><i class="corner"></i><h2>${title}</h2>`;
    this.root.append(el);
    return el;
  }

  highlight(index: number) { this.items.forEach((el, i) => el.classList.toggle('on', i === index)); }

  showMoves(on: boolean) {
    this.menu.hidden = on;
    this.moves.hidden = !on;
  }

  close() {
    this.root.classList.remove('show');
    this.root.innerHTML = '';
  }
}

function movesHtml(f: FighterModel) {
  const combos = listCombos().map((c) => `<tr>
    <td class="keys">${c.buttons.map((b) => KEY[b]).join(' ')}</td><td class="keys">${c.buttons.map((b) => PAD[b]).join(' ')}</td>
    <td>${ENDS[c.ends]}</td><td class="num">${Math.round(c.damage * f.stats.power)}</td></tr>`).join('');
  const techs = TECHNIQUES.filter((t) => !t.flyersOnly || f.def.canFly).map((t) => `<tr>
    <td class="name">${t.name}</td><td class="keys">${t.keys}</td><td class="keys">${t.pad}</td>
    <td>${t.note}</td><td class="num">${t.ki ?? ''}</td></tr>`).join('');
  return `<div class="who">${f.def.name}</div><div class="cols">
    <table><tr><th>Keys</th><th>Pad</th><th>Finish</th><th>Dmg</th></tr>${combos}</table>
    <table><tr><th></th><th>Keys</th><th>Pad</th><th></th><th>Ki</th></tr>${techs}</table>
  </div><div class="option on">Back</div>`;
}
