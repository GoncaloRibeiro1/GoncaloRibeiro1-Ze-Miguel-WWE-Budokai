import type { CharacterDef } from '../data/characters';
import { KI } from '../data/config';
import type { FighterModel } from '../model/FighterModel';
import { drawPortrait } from './rig';

// ============================================================
//  HUD: portraits, names, HP (with the lagging red bar), ki,
//  the KO banner and the white screen flash. DOM from index.html.
// ============================================================

const COMBO_SHOW_TIME = 1.3; // seconds the hit counter stays after the last hit
const CALLOUT_SHOW_TIME = 0.9; // "COUNTER!!" / "REVERSAL!!"

export class HudView {
  private flashEl = document.getElementById('flash')!;
  private banner = document.getElementById('banner')!;
  private roots = [document.getElementById('p1')!, document.getElementById('p2')!];
  private combos = [document.getElementById('combo-p1')!, document.getElementById('combo-p2')!];
  private comboT = [0, 0];
  private callouts = [document.getElementById('callout-p1')!, document.getElementById('callout-p2')!];
  private calloutT = [0, 0];
  private hpLag = [100, 100];
  private shown: (CharacterDef | null)[] = [null, null]; // whose face is up there
  private flashA = 0;

  constructor(private fighters: FighterModel[]) {
    for (const el of [...this.combos, ...this.callouts]) el.classList.remove('show'); // left up by the fight before
    this.faces();
  }

  /** Faces and names, again whenever someone transforms (or is back to normal in a new round). */
  private faces() {
    this.fighters.forEach((f, i) => {
      if (this.shown[i] === f.def) return;
      this.shown[i] = f.def;
      drawPortrait(this.roots[i].querySelector('canvas')!, f.def.look, i === 0 ? 1 : -1);
      this.roots[i].querySelector('.name')!.textContent = f.def.name;
    });
  }

  /** Black cinema bars, during cutscenes. */
  letterbox(on: boolean) { document.body.classList.toggle('cutscene', on); }

  flash(a: number) { this.flashA = Math.max(this.flashA, a); }

  /** "N HITS!!" + total damage, on the attacker's side (`side`: 0 = P1, 1 = P2). */
  showCombo(side: number, hits: number, damage: number) {
    const el = this.combos[side];
    el.innerHTML = `${hits} HITS!!<small>${Math.round(damage)} DAMAGE</small>`;
    el.classList.remove('pop');
    void el.offsetWidth; // restart the pop animation
    el.classList.add('pop', 'show');
    this.comboT[side] = COMBO_SHOW_TIME;
  }

  /** A short shout on that player's side: "COUNTER!!", "REVERSAL!!". */
  showCallout(side: number, text: string) {
    const el = this.callouts[side];
    el.textContent = text;
    el.classList.remove('pop');
    void el.offsetWidth; // restart the pop animation
    el.classList.add('pop', 'show');
    this.calloutT[side] = CALLOUT_SHOW_TIME;
  }

  get bannerShown() { return this.banner.classList.contains('show'); }
  /** `how`: "K.O.!", "RING OUT!"… */
  showWinner(name: string, how: string) {
    this.banner.classList.remove('intro');
    this.banner.innerHTML = `${how}<small>${name} WINS</small>`;
    this.banner.classList.add('show');
  }
  /** What this fight is about, before anyone moves much. */
  showIntro(text: string) {
    this.banner.textContent = text;
    this.banner.classList.add('show', 'intro');
  }
  hideBanner() { this.banner.classList.remove('show', 'intro'); }

  /** Hide each label once its timer runs out. */
  private countDown(timers: number[], els: HTMLElement[], dt: number) {
    timers.forEach((t, i) => {
      if (t <= 0) return;
      timers[i] = t - dt;
      if (timers[i] <= 0) els[i].classList.remove('show');
    });
  }

  update(dt: number) {
    this.faces();
    this.flashA = Math.max(0, this.flashA - dt * 3);
    this.flashEl.style.opacity = String(this.flashA);
    this.countDown(this.comboT, this.combos, dt);
    this.countDown(this.calloutT, this.callouts, dt);

    this.fighters.forEach((f, i) => {
      const root = this.roots[i];
      const hp = (Math.max(0, f.hp) / f.stats.maxHp) * 100; // percent of this fighter's max
      this.hpLag[i] = Math.max(hp, this.hpLag[i] - dt * 25);
      (root.querySelector('.hp-fill') as HTMLElement).style.width = `${hp}%`;
      (root.querySelector('.hp-lag') as HTMLElement).style.width = `${this.hpLag[i]}%`;
      const ki = root.querySelector('.ki-fill') as HTMLElement;
      ki.style.width = `${(f.ki / KI.max) * 100}%`;
      ki.classList.toggle('ready', f.ki >= f.special.kiCost); // enough for the special
      ki.classList.toggle('form', f.hasForm && f.ki >= KI.max); // …and to transform
    });
  }
}
