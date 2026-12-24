import type { ArenaDef } from '../data/arenas';

export interface ArenaSelectEvents {
  turn(by: number): void;
  /** The arena's name was clicked. */
  pick(): void;
  /** A player's badge was clicked. */
  toggle(player: number): void;
}

/** The text of the arena select screen (DOM, #arenas in index.html). The arena behind it is drawn by scenes/ArenaSelectScene. */
export class ArenaSelectView {
  private root = document.getElementById('arenas')!;
  private badges: Element[] = [];

  constructor(count: number, players: number, on: ArenaSelectEvents) {
    document.body.classList.add('on-arenas'); // shows this screen, hides the HUD
    const two = players > 1;
    this.root.innerHTML = `<div class="heading">Select Arena</div>
      <div class="foot">
        <div class="pick"><i class="arrow l"></i><div class="plate"></div><i class="arrow r"></i></div>
        ${two ? '<div class="locks"><div class="p1"></div><div class="p2"></div></div>' : ''}
        <div class="dots">${'<i></i>'.repeat(count)}</div>
        <p></p>
        <div class="help"><b>← →</b> Arena &nbsp; <b>✕</b> / <b>Enter</b> ${two ? 'Lock' : 'Fight'} &nbsp; <b>○</b> / <b>Esc</b> ${two ? 'Unlock / Back' : 'Back'}</div>
      </div>`;
    this.root.querySelector('.arrow.l')!.addEventListener('click', () => on.turn(-1));
    this.root.querySelector('.arrow.r')!.addEventListener('click', () => on.turn(1));
    this.root.querySelector('.plate')!.addEventListener('click', () => on.pick());
    this.badges = [...this.root.querySelectorAll('.locks div')];
    this.badges.forEach((badge, player) => badge.addEventListener('click', () => on.toggle(player)));
    this.lock(this.badges.map(() => false));
  }

  /** Who has locked the arena (2 players). Nobody can change it while somebody has. */
  lock(locked: boolean[]) {
    this.root.classList.toggle('locked', locked.includes(true));
    this.badges.forEach((badge, i) => {
      badge.classList.toggle('on', locked[i]);
      badge.textContent = `${i + 1}P ${locked[i] ? 'LOCKED' : locked.includes(true) ? 'AGREE?' : 'CHOOSING'}`;
    });
  }

  show(arena: ArenaDef, index: number) {
    this.root.querySelector('.plate')!.textContent = arena.name;
    this.root.querySelector('p')!.textContent = arena.hint;
    this.root.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i === index));
  }

  close() {
    this.root.innerHTML = '';
    this.root.classList.remove('locked');
    document.body.classList.remove('on-arenas');
  }
}
