import type { HitKind } from '../data/attacks';
import type { CharacterDef } from '../data/characters';
import { SPECIALS } from '../data/specials';
import { listCombos, TECHNIQUES } from '../data/moveList';
import { resolveStats } from '../model/FighterStats';

/** The move list table for one character (pause menu, and Controls on the main menu). */

const ENDS: Record<HitKind, string> = { launch: 'launches', heavy: 'knocks away', light: 'stays close' };
const KEY = { P: 'J', K: 'K' }, PAD = { P: '□', K: '△' };

export function moveListHtml(def: CharacterDef) {
  const { power } = resolveStats(def);
  const combos = listCombos().map((c) => `<tr>
    <td class="keys">${c.buttons.map((b) => KEY[b]).join(' ')}</td><td class="keys">${c.buttons.map((b) => PAD[b]).join(' ')}</td>
    <td>${ENDS[c.ends]}</td><td class="num">${Math.round(c.damage * power)}</td></tr>`).join('');
  const special = SPECIALS[def.special];
  const specialRow = `<tr><td class="name">Special</td><td class="keys">O + L</td><td class="keys">R2 + ○</td>
    <td>${special.name} (${'presses' in special ? `hammer J / □ to drink first; ${Math.round(special.damage * power)} dmg to the loser` : 'warnTime' in special ? `${special.damage} dmg a second` : `${Math.round(special.damage * power)} dmg`})</td><td class="num">${special.kiCost}</td></tr>`;
  const techs = TECHNIQUES.filter((t) => !t.flyersOnly || def.canFly).map((t) => `<tr>
    <td class="name">${t.name}</td><td class="keys">${t.keys}</td><td class="keys">${t.pad}</td>
    <td>${t.note}</td><td class="num">${t.ki ?? ''}</td></tr>`).join('');
  return `<div class="who">${def.name}</div><div class="cols">
    <table><tr><th>Keys</th><th>Pad</th><th>Finish</th><th>Dmg</th></tr>${combos}</table>
    <table><tr><th></th><th>Keys</th><th>Pad</th><th></th><th>Ki</th></tr>${specialRow}${techs}</table>
  </div><div class="option on">Back</div>`;
}
