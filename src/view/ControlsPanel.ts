import type { HitKind } from '../data/attacks';
import type { CharacterDef } from '../data/characters';
import { listCombos, TECHNIQUES } from '../data/moveList';
import { SPECIALS } from '../data/specials';
import { resolveStats } from '../model/FighterStats';
import { drawDevice, type Labels } from './deviceDrawing';
import { DEVICE_NAMES, type DeviceKind } from './deviceIcons';
import { MenuPanel } from './MenuPanel';

// ============================================================
//  How to play, for one character (Controls on the main menu, and
//  the pause menu's move list). Two pages: the controller, then the
//  keyboard. Each has the device drawn with what its buttons do,
//  and below it the combos and techniques with that device's buttons.
// ============================================================

const PAGES: readonly DeviceKind[] = ['pad', 'keyboard'];
const ENDS: Record<HitKind, string> = { launch: 'launches', heavy: 'knocks away', light: 'stays close' };
const STRIKES: Record<DeviceKind, Record<'P' | 'K', string>> = { keyboard: { P: 'J', K: 'K' }, pad: { P: '□', K: '△' } };

export class ControlsPanel {
  private panel: MenuPanel;
  private body = document.createElement('div');
  private page = 0;

  /** `onTurn`: a page was picked with the mouse. A click anywhere else closes. */
  constructor(root: HTMLElement, title: string, private def: CharacterDef, onTurn: (by: number) => void, onClose: () => void) {
    this.panel = new MenuPanel(root, title);
    this.panel.el.classList.add('moves');
    this.panel.el.append(this.body);
    this.panel.el.addEventListener('click', (e) => {
      e.stopPropagation();
      const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-page]');
      if (!tab) onClose(); else if (Number(tab.dataset.page) !== this.page) onTurn(Number(tab.dataset.page) - this.page);
    });
    this.draw();
  }

  set hidden(on: boolean) { this.panel.el.hidden = on; }

  /** To the next page, or round to the first. 0 = back to the first one. */
  turn(by: number) {
    this.page = by ? (this.page + by + PAGES.length) % PAGES.length : 0;
    this.draw();
  }

  private draw() {
    const kind = PAGES[this.page], to = (by: number) => (this.page + by + PAGES.length) % PAGES.length;
    this.body.innerHTML = `<div class="tabs"><u data-page="${to(-1)}">◀</u>${PAGES.map((p, i) => `<span data-page="${i}" class="${i === this.page ? 'on' : ''}">${DEVICE_NAMES[p]}</span>`).join('')}<u data-page="${to(1)}">▶</u></div>
      ${drawDevice(kind, fightLabels(this.def, kind))}<div class="who">${this.def.name}</div>${tables(this.def, kind)}<div class="option on">Back</div>`;
  }
}

const fightLabels = (def: CharacterDef, kind: DeviceKind): Labels => ({
  move: ['Move', 'up / down circles the ring'], punch: ['Punch'], kick: ['Kick'], ki: ['Ki blast'],
  jump: def.canFly ? ['Jump', 'hold to rise'] : ['Jump'], dash: ['Dash'], block: ['Block', 'hold'], charge: ['Charge', 'hold'],
  ...(def.form && { transform: kind === 'pad' ? ['Transform', '+ R2 + ○, full ki'] as const : ['Form'] as const }),
  ...(def.canFly && { descend: ['Sink', 'while flying'] }), pause: ['Pause'],
});

function tables(def: CharacterDef, kind: DeviceKind) {
  const { power } = resolveStats(def), strike = STRIKES[kind];
  const combos = listCombos().map((c) => `<tr><td class="keys">${c.buttons.map((b) => strike[b]).join(' ')}</td>
    <td>${ENDS[c.ends]}</td><td class="num">${Math.round(c.damage * power)}</td></tr>`).join('');
  const special = SPECIALS[def.special], damage = Math.round(special.damage * power);
  const does = 'presses' in special ? `hammer ${strike.P} to drink first; ${damage} dmg to the loser` : 'warnTime' in special ? `${special.damage} dmg a second` : `${damage} dmg`;
  const techs = TECHNIQUES.filter((t) => !t.drawn && (!t.flyersOnly || def.canFly) && (!t.formOnly || def.form)).map((t) => `<tr>
    <td class="tech">${t.name}</td><td class="keys">${kind === 'pad' ? t.pad : t.keys}</td><td>${t.note}</td><td class="num">${t.ki ?? ''}</td></tr>`).join('');
  return `<div class="cols">
    <table><tr><th>Combo</th><th>Finish</th><th>Dmg</th></tr>${combos}</table>
    <table><tr><th>Technique</th><th></th><th></th><th>Ki</th></tr>
      <tr><td class="tech">Special</td><td class="keys">${kind === 'pad' ? 'R2 + ○' : 'O + L'}</td><td>${special.name} (${does})</td><td class="num">${special.kiCost}</td></tr>${techs}</table></div>`;
}
