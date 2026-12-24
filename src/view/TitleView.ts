import type { CharacterDef } from '../data/characters';
import { GAME_TITLE } from '../data/game';
import { groupPicture } from './groupPicture';
import { MenuPanel } from './MenuPanel';
import { moveListHtml } from './moveListHtml';

// ============================================================
//  Draws the title screen (DOM, #title in index.html).
//   - "press any button": the logo over the demo fight
//   - menu pages: the PS2-style main menu (gold pillars, framed
//     list, scroll with the page name, group picture, and a
//     bubble describing the highlighted option)
//  Which page is up and what options do: scenes/TitleScene.
//  The menu is laid out in a 1280 × 720 stage that scales to fit
//  (style.css: --u is one stage pixel).
// ============================================================

/** An option with `adjust` is a value: ◀ ▶ around it change it. */
export interface TitlePage { title: string; options: { label: string; hint: string; adjust?: (by: 1 | -1) => void }[] }

export class TitleView {
  private root = document.getElementById('title')!;
  private stage: HTMLElement | null = null;
  private page: TitlePage | null = null;
  private moves: MenuPanel | null = null;

  constructor(private onHover: (i: number) => void, private onPick: (i: number) => void, private onMovesClick: () => void) {
    document.body.classList.add('on-title'); // hides the demo fight's HUD
  }

  showPress() {
    this.root.innerHTML = `<div class="cover">
      <div class="logo"><span class="big">${GAME_TITLE.big}</span><span class="small">${heavyDigits(GAME_TITLE.small)}</span></div>
      <div class="press">Press any button</div></div>`;
  }

  showPage(page: TitlePage) {
    this.page = page;
    if (!this.stage) this.buildStage();
    const $ = (sel: string) => this.stage!.querySelector<HTMLElement>(sel)!;
    // each letter a little tilted, like hand-painted on the scroll
    $('.scroll .text').innerHTML = [...page.title].map((ch, i) =>
      `<i style="transform:translateY(${i % 2 ? 6 : -6}%) rotate(${i % 2 ? 5 : -5}deg)">${ch === ' ' ? '&nbsp;' : heavyDigits(ch)}</i>`).join('');
    $('.list').replaceChildren(...page.options.map((o, i) => {
      const el = document.createElement('div');
      el.className = 'item';
      el.textContent = o.label;
      if (o.adjust) {
        const arrow = (text: string, by: 1 | -1) => {
          const b = document.createElement('u');
          b.textContent = text;
          b.addEventListener('click', (e) => { e.stopPropagation(); o.adjust!(by); });
          return b;
        };
        el.classList.add('value');
        el.prepend(arrow('◀', -1));
        el.append(arrow('▶', 1));
      }
      el.addEventListener('pointermove', () => this.onHover(i));
      el.addEventListener('click', () => this.onPick(i));
      return el;
    }));
  }

  highlight(index: number) {
    this.stage?.querySelectorAll('.item').forEach((el, i) => el.classList.toggle('on', i === index));
    const bubble = this.stage?.querySelector('.bubble p');
    if (bubble) bubble.textContent = this.page?.options[index]?.hint ?? '';
  }

  /** The move list over the menu; null closes it. */
  showMoves(def: CharacterDef | null) {
    this.moves?.el.parentElement?.remove();
    this.moves = null;
    if (!def) return;
    const cover = document.createElement('div');
    cover.className = 'over';
    this.root.append(cover);
    this.moves = new MenuPanel(cover, 'CONTROLS');
    this.moves.el.classList.add('moves');
    this.moves.el.insertAdjacentHTML('beforeend', moveListHtml(def));
    cover.addEventListener('click', this.onMovesClick);
  }

  close() {
    this.root.innerHTML = '';
    document.body.classList.remove('on-title');
  }

  private buildStage() {
    this.root.innerHTML = `<div class="stage">
      <div class="sky"><i class="cloud a"></i><i class="cloud b"></i><i class="cloud c"></i><i class="hill far"></i><i class="hill near"></i></div>
      <div class="pillar left"></div><div class="pillar right"></div>
      <div class="frame"><b class="k tl"></b><b class="k tr"></b><b class="k bl"></b><b class="k br"></b>
        <b class="tab t"></b><b class="tab b"></b><b class="tab l"></b><b class="tab r"></b><div class="list"></div></div>
      <div class="scroll">${SCROLL}<div class="text"></div></div>
      <div class="bubble"><p></p></div>
      <div class="prompt"><b>✕</b> / <b>Enter</b> : Select<br/><b>○</b> / <b>Esc</b> : Back</div>
    </div>`;
    this.stage = this.root.querySelector<HTMLElement>('.stage')!;
    this.stage.querySelector('.scroll')!.before(groupPicture());
  }
}

/** The title font has no digits: give them a heavy face of their own, or the browser picks a thin one. */
const heavyDigits = (text: string) => text.replace(/\d+/g, '<b class="digit">$&</b>');

/** A paper scroll unrolling to the left from a green roller, tied with a red cord. */
const SCROLL = `<svg viewBox="0 0 470 150" aria-hidden="true">
  <path d="M120 62 C80 30 40 24 14 44" fill="none" stroke="#7d1c14" stroke-width="9" stroke-linecap="round"/>
  <path d="M120 62 C80 30 40 24 14 44" fill="none" stroke="#d8402c" stroke-width="5" stroke-linecap="round"/>
  <path d="M14 44 L2 70 L12 66 L16 76 L24 50 Z" fill="#d8402c" stroke="#7d1c14" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M112 88 C170 8 230 20 285 44 S385 62 424 22 L404 118 C360 138 320 122 270 104 S180 70 112 88 Z"
    fill="#f4f1e4" stroke="#4d4a42" stroke-width="4" stroke-linejoin="round"/>
  <path d="M122 82 C176 24 230 34 283 57 S380 76 416 44" fill="none" stroke="#c9d3dc" stroke-width="7" opacity=".7"/>
  <g transform="rotate(14 418 74)"><rect x="402" y="8" width="34" height="122" rx="7" fill="#4fa336" stroke="#1f4a17" stroke-width="4"/>
    <rect x="408" y="14" width="8" height="110" rx="4" fill="#9bdc78"/>
    <rect x="410" y="-4" width="18" height="14" rx="4" fill="#a5672e" stroke="#4c2a10" stroke-width="3"/>
    <rect x="410" y="128" width="18" height="14" rx="4" fill="#a5672e" stroke="#4c2a10" stroke-width="3"/></g>
</svg>`;
