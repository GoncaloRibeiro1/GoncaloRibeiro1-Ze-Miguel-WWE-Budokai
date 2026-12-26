import type { CharacterDef } from '../data/characters';
import type { BracketMatch } from '../model/Tournament';
import { PosingFighter } from './PosingFighter';
import { drawPortrait } from './rig';
import { TROPHY } from './trophyIcon';

// ============================================================
//  Draws the tournament bracket (DOM, #bracket in index.html):
//  everybody in a row at the bottom, and lines going up round by
//  round to the WINNER at the top. Laid out by code for any number
//  of rounds, in the usual 1280 x 720 stage.
//  What happens and when: scenes/BracketScene.
// ============================================================

export interface BracketFace { tag: string; def: CharacterDef; device: unknown }

const BOTTOM = 598, TOP = 112;  // height of the first row and of the winner, in stage pixels
const WINNER = 118;             // size of the winner's box
const FIRST: Record<number, number> = { 2: 110, 4: 96, 8: 84, 16: 64 }; // size of the boxes at the bottom
const GROWTH = 6;               // each round's boxes are this much bigger

interface Box { el: HTMLElement; canvas: HTMLCanvasElement }

export class BracketView {
  private root = document.getElementById('bracket')!;
  private boxes: Box[][] = [];
  private lines: SVGPathElement[][] = []; // lines[r][i]: from box i of round r up to the next round
  private portraits = new Map<BracketFace, HTMLCanvasElement>(); // the draw flicks through them fast
  private champ: { body: PosingFighter; def: CharacterDef } | null = null;

  constructor(rounds: (BracketFace | null)[][], onClick: () => void) {
    document.body.classList.add('on-bracket');
    this.root.innerHTML = `<div class="stage"><svg viewBox="0 0 1280 720" aria-hidden="true"></svg>
      <div class="heading">Tournament</div>
      <div class="status" hidden><h3></h3><p></p><small></small></div></div>`;
    this.root.onclick = onClick;
    const stage = this.$('.stage'), svg = this.$('svg');
    const size = rounds[0].length, last = rounds.length - 1;
    const boxSize = (r: number) => (r === last ? WINNER : FIRST[size] + r * GROWTH);
    const x = (r: number, i: number) => ((i + 0.5) * 1280) / rounds[r].length;
    const y = (r: number) => BOTTOM - ((BOTTOM - TOP) * r) / last;

    rounds.forEach((round, r) => {
      this.boxes.push(round.map((e, i) => {
        const el = document.createElement('div');
        el.className = `box${r === last ? ' winner' : ''}${r > 0 ? ' upper' : e ? '' : ' bye'}`;
        el.style.cssText = `--x:${x(r, i)};--y:${y(r)};--s:${boxSize(r)};--w:${Math.min(170, 1280 / size - 4)}`;
        el.innerHTML = '<canvas width="128" height="128"></canvas><b></b><span></span>';
        stage.append(el);
        return { el, canvas: el.querySelector('canvas')! };
      }));
      if (r === last) return;
      this.lines.push(round.map((e, i) => {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const from = y(r) - boxSize(r) / 2, to = y(r + 1) + boxSize(r + 1) / 2;
        path.setAttribute('d', `M${x(r, i)} ${from}V${(from + to) / 2}H${x(r + 1, i >> 1)}V${to}`);
        path.setAttribute('pathLength', '1');
        if (r === 0 && !e) path.style.display = 'none';
        svg.append(path);
        return path;
      }));
    });
  }

  /** Top corner: which round, who against whom, and what the button does. */
  status(title: string, text: string, press: string) {
    this.$('.status').hidden = !title;
    this.$('.status h3').textContent = title;
    this.$('.status p').textContent = text;
    this.$('.status small').innerHTML = `<b>✕</b> / <b>Enter</b> ${press} &nbsp; <b>○</b> / <b>Esc</b> Leave`;
  }

  // ---------------- the draw ----------------

  spin(place: number, who: BracketFace) {
    this.put(0, place, who);
    this.boxes[0][place].el.classList.add('spinning');
  }

  land(place: number, who: BracketFace) {
    this.put(0, place, who);
    const { el } = this.boxes[0][place];
    el.classList.remove('spinning');
    el.classList.add('landed');
  }

  // ---------------- the fights ----------------

  /** Everything decided so far. */
  fill(rounds: (BracketFace | null)[][]) {
    rounds.forEach((round, r) => round.forEach((e, i) => {
      if (!e) return;
      this.put(r, i, e);
      if (r > 0) this.connect(r - 1, i, rounds[r - 1][i * 2] === e ? 0 : 1);
    }));
  }

  /** Point at the next fight. `human`: wait for a press; two CPUs just shake. */
  next(m: BracketMatch<BracketFace>, human: boolean) {
    for (const { el } of this.pair(m)) el.classList.add(human ? 'up-next' : 'scuffle');
  }

  /** The winner climbs the line to the next round. */
  rise(m: BracketMatch<BracketFace>, winner: 0 | 1) {
    for (const { el } of this.pair(m)) el.classList.remove('up-next', 'scuffle');
    this.connect(m.round, m.index, winner);
    this.lines[m.round][m.index * 2 + winner].classList.add('climbing');
    this.put(m.round + 1, m.index, m.pair[winner]);
    this.boxes[m.round + 1][m.index].el.classList.add('arrived');
  }

  /** `wins`: tournaments won with this character, this one included; null = not counted. */
  champion(who: BracketFace, wins: number | null) {
    const card = document.createElement('div');
    card.className = 'champion';
    card.style.setProperty('--aura', `#${who.def.aura.toString(16).padStart(6, '0')}`);
    card.innerHTML = `${Array.from({ length: 70 }, (_, i) =>
      `<i style="left:${(i * 37) % 100}%;background:hsl(${(i * 67) % 360} 90% 60%);animation-delay:-${((i * 0.73) % 4).toFixed(2)}s;animation-duration:${3 + (i % 5) * 0.4}s"></i>`).join('')}
      <h2>Champion!</h2><p></p>
      ${wins === null ? '' : `<div class="wins">${TROPHY}<span>${wins} ${wins === 1 ? 'tournament' : 'tournaments'} won</span></div>`}<small><b>✕</b> / <b>Enter</b> Main Menu</small>`;
    card.querySelector('p')!.textContent = `${who.tag} ${who.def.name}`;
    this.champ = { body: new PosingFighter(), def: who.def };
    card.querySelector('h2')!.after(this.champ.body.canvas);
    this.root.append(card);
  }

  update(dt: number) { this.champ?.body.update(dt, this.champ.def.look, true); }

  close() {
    this.root.innerHTML = '';
    this.root.onclick = null;
    document.body.classList.remove('on-bracket');
  }

  private pair(m: BracketMatch<BracketFace>) { return [this.boxes[m.round][m.index * 2], this.boxes[m.round][m.index * 2 + 1]]; }

  /** Light the winner's line; the loser goes grey. */
  private connect(r: number, parent: number, winner: 0 | 1) {
    this.lines[r][parent * 2 + winner].classList.add('won');
    this.lines[r][parent * 2 + winner].parentElement!.append(this.lines[r][parent * 2 + winner]); // on top of the loser's
    this.boxes[r][parent * 2 + 1 - winner].el.classList.add('out');
  }

  private put(r: number, i: number, who: BracketFace) {
    const { el, canvas } = this.boxes[r][i];
    let face = this.portraits.get(who);
    if (!face) {
      face = document.createElement('canvas');
      face.width = face.height = 128;
      drawPortrait(face, who.def.look, 1);
      this.portraits.set(who, face);
    }
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);
    ctx.drawImage(face, 0, 0);
    el.classList.add('taken');
    el.classList.toggle('human', !!who.device);
    el.querySelector('b')!.textContent = who.tag;
    el.querySelector('span')!.textContent = who.def.name;
  }

  private $<T extends HTMLElement = HTMLElement>(sel: string) { return this.root.querySelector<T>(sel)!; }
}
