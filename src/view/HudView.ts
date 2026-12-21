import { KI } from '../data/config';
import type { FighterModel } from '../model/FighterModel';
import { drawPortrait } from './rig';

// ============================================================
//  HUD: portraits, names, HP (with the lagging red bar), ki,
//  the KO banner and the white screen flash. DOM from index.html.
// ============================================================

export class HudView {
  private flashEl = document.getElementById('flash')!;
  private banner = document.getElementById('banner')!;
  private roots = [document.getElementById('p1')!, document.getElementById('p2')!];
  private hpLag = [100, 100];
  private flashA = 0;

  constructor(private fighters: FighterModel[]) {
    fighters.forEach((f, i) => {
      drawPortrait(this.roots[i].querySelector('canvas')!, f.def.look, i === 0 ? 1 : -1);
      this.roots[i].querySelector('.name')!.textContent = f.def.name;
    });
  }

  flash(a: number) { this.flashA = Math.max(this.flashA, a); }

  get bannerShown() { return this.banner.classList.contains('show'); }
  showWinner(name: string) {
    this.banner.innerHTML = `K.O.!<small>${name} WINS — press Enter / J / Start for a rematch</small>`;
    this.banner.classList.add('show');
  }
  hideBanner() { this.banner.classList.remove('show'); }

  update(dt: number) {
    this.flashA = Math.max(0, this.flashA - dt * 3);
    this.flashEl.style.opacity = String(this.flashA);

    this.fighters.forEach((f, i) => {
      const root = this.roots[i];
      const hp = (Math.max(0, f.hp) / f.stats.maxHp) * 100; // percent of this fighter's max
      this.hpLag[i] = Math.max(hp, this.hpLag[i] - dt * 25);
      (root.querySelector('.hp-fill') as HTMLElement).style.width = `${hp}%`;
      (root.querySelector('.hp-lag') as HTMLElement).style.width = `${this.hpLag[i]}%`;
      (root.querySelector('.ki-fill') as HTMLElement).style.width = `${(f.ki / KI.max) * 100}%`;
    });
  }
}
