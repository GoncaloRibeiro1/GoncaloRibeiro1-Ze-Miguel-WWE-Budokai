import { ROSTER, type CharacterDef } from '../data/characters';
import { PosingFighter } from './PosingFighter';
import { drawPortrait } from './rig';
import { TROPHY } from './trophyIcon';

// ============================================================
//  One player's half of the character select screen: the wheel of
//  faces, and inside it the name, version and the fighter posing.
//  The highlighted face is always at the inner edge (3 o'clock for
//  P1, 9 o'clock for P2) and the wheel turns to bring it there.
//  Faces repeat around the wheel, so it works with any roster size.
// ============================================================

export interface WheelState {
  turn: number;      // like `slot` but never wraps
  slot: number;
  ready: boolean;
  waiting: boolean;  // not this side's turn yet: dimmed
  versions: string[];
  version: number;
}

const FACES = 16;                       // faces around the wheel
const RADIUS = 300;                     // wheel centre to face centre, in stage pixels
const SPIN_RATE = 16;                   // how fast the wheel catches up (higher = snappier)

export class SelectWheel {
  readonly el = document.createElement('div');
  private faces: { el: HTMLElement; canvas: HTMLCanvasElement; shown: string }[] = [];
  private body = new PosingFighter();
  private state: WheelState | null = null;
  private pos = 0;                      // `turn`, smoothed
  private dir: number;                  // P2's wheel is mirrored

  /** `defAt`: who is in a slot; null = "?". `winsAt`: tournaments won with them. */
  constructor(player: number, tag: string, private slots: number, private defAt: (slot: number) => CharacterDef | null, private winsAt: (slot: number) => number,
    mouse: { turn(by: number): void; version(by: number): void; confirm(): void }) {
    this.dir = player === 0 ? 1 : -1;
    this.el.className = `wheel p${player + 1}`;
    this.el.innerHTML = `<div class="ring"></div><div class="disc"></div>
      <div class="unknown">?</div>
      <div class="tag"></div><div class="plate"></div>
      <div class="version"><b>◀</b><span></span><b>▶</b></div>
      <div class="wins">${TROPHY}<span></span></div>
      <div class="cursor"></div><div class="arrow up"></div><div class="arrow down"></div>
      <div class="ready">Ready!</div>`;
    this.$('.tag').textContent = tag;
    this.$('.unknown').before(this.body.canvas);

    for (let i = 0; i < FACES; i++) {
      const el = document.createElement('div');
      el.className = 'face';
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      el.append(canvas);
      el.insertAdjacentHTML('beforeend', `<div class="won" hidden>${TROPHY}<span></span></div>`);
      el.addEventListener('click', () => {
        const by = this.turnAt(i, this.state!.turn) - this.state!.turn;
        if (by) mouse.turn(by); else mouse.confirm();
      });
      this.el.append(el);
      this.faces.push({ el, canvas, shown: '' });
    }
    const [prev, next] = this.el.querySelectorAll('.version b');
    prev.addEventListener('click', () => mouse.version(-1));
    next.addEventListener('click', () => mouse.version(1));
    this.$('.arrow.up').addEventListener('click', () => mouse.turn(-1));
    this.$('.arrow.down').addEventListener('click', () => mouse.turn(1));
  }

  show(s: WheelState) {
    if (!this.state) this.pos = s.turn; // no spin when the screen opens
    this.state = s;
    const def = this.defAt(s.slot);
    this.el.classList.toggle('is-ready', s.ready);
    this.el.classList.toggle('waiting', s.waiting);
    this.el.classList.toggle('random', !def);
    this.el.style.setProperty('--aura', `#${(def?.aura ?? 0x8d86c9).toString(16).padStart(6, '0')}`);
    const name = def?.name ?? 'RANDOM';
    this.$('.plate').textContent = name;
    this.$('.plate').style.setProperty('--fit', String(Math.min(1, 9 / name.length))); // long names get smaller letters
    this.$('.version').hidden = s.versions.length < 2;
    const label = s.versions[s.version] ?? '';
    this.$('.version span').textContent = label;
    this.$('.version span').style.setProperty('--fit', String(Math.min(1, 8.6 / label.length)));
    this.$('.wins').hidden = !def;
    this.$('.wins span').textContent = String(this.winsAt(s.slot));
    this.placeFaces();
  }

  update(dt: number) {
    const s = this.state;
    if (!s) return;
    if (this.pos !== s.turn) {
      this.pos += (s.turn - this.pos) * (1 - Math.exp(-SPIN_RATE * dt));
      if (Math.abs(s.turn - this.pos) < 0.002) this.pos = s.turn;
      this.placeFaces();
    }
    // P2 is mirrored in CSS. "?" is a black silhouette.
    this.body.update(dt, (this.defAt(s.slot) ?? ROSTER[0]).look, s.ready);
  }

  /** Which turn face `i` stands for: of all the ones it could be, the nearest to `near`. */
  private turnAt(i: number, near: number) { return i + FACES * Math.round((near - i) / FACES); }

  private placeFaces() {
    this.faces.forEach((f, i) => {
      const turn = this.turnAt(i, this.pos);
      const a = ((turn - this.pos) / FACES) * Math.PI * 2;
      const near = Math.max(0, 1 - Math.abs(turn - this.pos)); // 1 = highlighted
      const x = Math.cos(a) * RADIUS * this.dir, y = Math.sin(a) * RADIUS;
      f.el.style.transform = `translate(-50%, -50%) translate(calc(${x.toFixed(2)} * var(--u)), calc(${y.toFixed(2)} * var(--u))) scale(${(1 + near * 0.28).toFixed(3)})`;
      f.el.classList.toggle('on', turn === this.state!.turn);

      const slot = ((turn % this.slots) + this.slots) % this.slots;
      const def = this.defAt(slot);
      const key = def?.id ?? '?';
      if (key === f.shown) return; // only redraw a face when somebody else moves in
      f.shown = key;
      f.el.classList.toggle('q', !def);
      if (def) drawPortrait(f.canvas, def.look, this.dir);
      const wins = this.winsAt(slot);
      f.el.querySelector<HTMLElement>('.won')!.hidden = !wins;
      f.el.querySelector('.won span')!.textContent = String(wins);
    });
  }

  private $<T extends HTMLElement = HTMLElement>(sel: string) { return this.el.querySelector<T>(sel)!; }
}
