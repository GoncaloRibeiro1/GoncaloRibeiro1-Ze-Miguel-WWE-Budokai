import { mainVersion, resolveVersion, ROSTER, type CharacterDef } from '../data/characters';

// ============================================================
//  Moving round a wheel of faces: shared by character select and
//  the tournament's. The last slot is "?" (random).
// ============================================================

/** Where a player's wheel is. `slot` = place in ROSTER, `versions` = the version last used of each character. */
export interface Pick { slot: number; versions: number[] }

/** `turn` is like `slot` but never wraps, so the wheel keeps turning the same way. */
export interface WheelPick extends Pick { turn: number }

export const SLOTS = ROSTER.length + 1; // the extra one is "?"

export const firstPick = (slot: number): Pick => ({ slot: slot % ROSTER.length, versions: ROSTER.map(mainVersion) });

/** The fighter a pick stands for; null = "?". */
export function pickedDef(p: Pick, slot = p.slot): CharacterDef | null {
  return ROSTER[slot] ? resolveVersion(ROSTER[slot], p.versions[slot]) : null;
}

export function turnWheel(p: WheelPick, by: number) {
  p.turn += by;
  p.slot = ((p.turn % SLOTS) + SLOTS) % SLOTS;
}

/** False if this character has only one version. */
export function turnVersion(p: WheelPick, by: number): boolean {
  const n = ROSTER[p.slot]?.versions?.length ?? 1;
  if (n < 2) return false;
  p.versions[p.slot] = (p.versions[p.slot] + by + n) % n;
  return true;
}

/** From "?", spin on to a random character and version. */
export function randomise(p: WheelPick) {
  const target = Math.floor(Math.random() * ROSTER.length);
  p.turn += target + 1; // "?" is the last slot, so the first character is one step on
  p.slot = target;
  p.versions[target] = Math.floor(Math.random() * (ROSTER[target].versions?.length ?? 1));
}
