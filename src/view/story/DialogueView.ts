import { CAST, type CastId, type Line } from '../../data/story';
import { storySfx } from '../AudioView';
import { drawPortrait } from '../rig';
import { crossLook } from './crossFace';

// ============================================================
//  The dialogue box (#dialogue in index.html): portrait, name and
//  the text, letter by letter. Cinema bars around the picture.
// ============================================================

const SPEED = 42;  // letters per second
const BLIP = 0.075; // seconds between two sounds of the voice
const VOICE: Record<CastId, number> = { ze: 330, joao: 440, pedro: 390, natalia: 290, zeaugusto: 150 };

export class DialogueView {
  private root = document.getElementById('dialogue')!;
  private textEl!: HTMLElement;
  private line: Line | null = null;
  private shown = 0;
  private blipT = 0;

  /** `onClick`: the same as pressing confirm. */
  constructor(onClick: () => void) {
    this.root.innerHTML = '<div class="face"><canvas width="320" height="320"></canvas></div><div class="box"><b></b><p></p><i>▼</i></div>';
    this.textEl = this.root.querySelector('p')!;
    this.root.onclick = onClick;
    document.body.classList.add('talking', 'cutscene');
  }

  /** null, or a line without text: no box. */
  show(line: Line | null) {
    this.line = line;
    this.shown = 0;
    this.root.classList.toggle('show', !!line?.text);
    this.root.classList.toggle('narrator', !line?.who);
    this.root.classList.toggle('angry', !!line?.angry);
    this.root.classList.remove('done');
    this.textEl.textContent = '';
    if (!line?.who) return;
    this.root.querySelector('b')!.textContent = CAST[line.who].name;
    const { look } = CAST[line.who];
    drawPortrait(this.root.querySelector('canvas')!, line.angry ? crossLook(look) : look, 1);
  }

  get typing() { return !!this.line && this.shown < this.line.text.length; }

  /** The rest of the text at once. */
  complete() { this.shown = this.line?.text.length ?? 0; this.write(); }

  update(dt: number) {
    if (!this.typing) return;
    this.shown = Math.min(this.line!.text.length, this.shown + SPEED * dt);
    this.blipT -= dt;
    if (this.blipT <= 0 && this.line!.who) { this.blipT = BLIP; storySfx.talk(VOICE[this.line!.who] * (0.94 + Math.random() * 0.12)); }
    this.write();
  }

  close() {
    this.root.classList.remove('show');
    this.root.innerHTML = '';
    this.root.onclick = null;
    document.body.classList.remove('talking', 'cutscene');
  }

  private write() {
    this.textEl.textContent = this.line?.text.slice(0, Math.floor(this.shown)) ?? '';
    this.root.classList.toggle('done', !this.typing);
  }
}
