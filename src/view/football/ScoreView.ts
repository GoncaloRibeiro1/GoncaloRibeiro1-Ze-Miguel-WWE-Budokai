import type { CharacterDef } from '../../data/characters';
import type { InputDevice } from '../../controller/IController';
import { drawPortrait } from '../rig';

/** The score, the big shouts ("GOLO!") and the one-line reminder of the buttons. DOM: #score, #shout and #hint. */
export class ScoreView {
  private score = document.getElementById('score')!;
  private shoutEl = document.getElementById('shout')!;
  private hint = document.getElementById('hint')!;
  private numbers: HTMLElement[];
  private shoutT = 0;
  private hinted = ''; // what the reminder is for

  constructor(defs: readonly CharacterDef[], goals: number) {
    const who = (i: number) => `<div class="who"><canvas width="192" height="192"></canvas><b>${defs[i].name}</b></div>`;
    this.score.innerHTML = `${who(0)}<div class="goals"><span>0</span><i>${goals} GOLOS</i><span>0</span></div>${who(1)}`;
    this.score.querySelectorAll('canvas').forEach((c, i) => drawPortrait(c, defs[i].look, i ? -1 : 1));
    this.numbers = [...this.score.querySelectorAll('span')];
    this.score.classList.add('show');
    this.hint.classList.add('show');
    document.body.classList.add('on-story');
  }

  set(score: readonly number[], scorer: number) {
    this.numbers.forEach((el, i) => { el.textContent = String(score[i]); });
    const el = this.numbers[scorer];
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }

  shout(text: string, small: string, seconds: number, aside = false) {
    this.shoutEl.classList.toggle('small', aside); // up there, out of the way of the game
    this.shoutEl.textContent = text;
    const s = document.createElement('small'); s.textContent = small;
    this.shoutEl.append(s);
    this.shoutEl.classList.add('show');
    this.shoutT = seconds;
  }

  update(dt: number, device: InputDevice = 'keyboard', slides = false) {
    if (this.shoutT > 0 && (this.shoutT -= dt) <= 0) this.shoutEl.classList.remove('show');
    if (this.hinted === device + slides) return;
    this.hinted = device + slides;
    const slide = slides ? `<b>${device === 'pad' ? '□' : 'J'}</b> carrinho &nbsp; ` : '';
    this.hint.innerHTML = slide + (device === 'pad' ? '<b>△</b> chutar (segura para mais força) &nbsp; <b>analógico</b> mover e apontar &nbsp; <b>Start</b> pausa' : '<b>K</b> chutar (segura para mais força) &nbsp; <b>WASD</b> mover e apontar &nbsp; <b>Esc</b> pausa');
  }

  close() {
    for (const el of [this.score, this.shoutEl, this.hint]) el.classList.remove('show', 'small');
    this.score.replaceChildren(); this.shoutEl.replaceChildren(); this.hint.replaceChildren();
    document.body.classList.remove('on-story');
  }
}
