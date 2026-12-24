import type { ArenaDef } from '../data/arenas';

/** The text of the arena select screen (DOM, #arenas in index.html). The arena behind it is drawn by scenes/ArenaSelectScene. */
export class ArenaSelectView {
  private root = document.getElementById('arenas')!;

  constructor(count: number, onTurn: (by: number) => void, onPick: () => void) {
    document.body.classList.add('on-arenas'); // shows this screen, hides the HUD
    this.root.innerHTML = `<div class="heading">Select Arena</div>
      <div class="foot">
        <div class="pick"><i class="arrow l"></i><div class="plate"></div><i class="arrow r"></i></div>
        <div class="dots">${'<i></i>'.repeat(count)}</div>
        <p></p>
        <div class="help"><b>← →</b> Arena &nbsp; <b>✕</b> / <b>Enter</b> Fight &nbsp; <b>○</b> / <b>Esc</b> Back</div>
      </div>`;
    this.root.querySelector('.arrow.l')!.addEventListener('click', () => onTurn(-1));
    this.root.querySelector('.arrow.r')!.addEventListener('click', () => onTurn(1));
    this.root.querySelector('.plate')!.addEventListener('click', onPick);
  }

  show(arena: ArenaDef, index: number) {
    this.root.querySelector('.plate')!.textContent = arena.name;
    this.root.querySelector('p')!.textContent = arena.hint;
    this.root.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i === index));
  }

  close() {
    this.root.innerHTML = '';
    document.body.classList.remove('on-arenas');
  }
}
