import { ATTACKS, STRING_START, type AttackId, type HitKind } from './attacks';
import { COMBO, KI, TELEPORT, TRANSFORM } from './config';

// ============================================================
//  What the pause menu's move list shows. The combos are read
//  from the string table (attacks.ts), so new routes show up by
//  themselves; the techniques are written out here.
// ============================================================

export interface ComboEntry { buttons: ('P' | 'K')[]; damage: number; ends: HitKind }

/** Every complete string, in table order. Damage is the standard fighter's. */
export function listCombos(): ComboEntry[] {
  const out: ComboEntry[] = [];
  const walk = (next: Partial<Record<'P' | 'K', AttackId>>, buttons: ('P' | 'K')[], damage: number) => {
    for (const b of ['P', 'K'] as const) {
      const id = next[b];
      if (!id) continue;
      const a = ATTACKS[id], path = [...buttons, b], total = damage + a.damage;
      if (a.next) walk(a.next, path, total);
      else out.push({ buttons: path, damage: total, ends: a.hit });
    }
  };
  walk(STRING_START, [], 0);
  return out.sort((a, b) => a.buttons.length - b.buttons.length);
}

export interface Technique { name: string; keys: string; pad: string; note: string; ki?: number; flyersOnly?: boolean;
  /** Only for who can transform. */
  formOnly?: boolean;
  /** The drawing of the controller / keyboard already says it all. */
  drawn?: boolean }

export const TECHNIQUES: Technique[] = [
  { name: 'Move', keys: 'WASD / ↑↓←→', pad: 'stick', note: 'up / down circles the ring', drawn: true },
  { name: 'Punch · Kick', keys: 'J · K', pad: '□ · △', note: 'mix them: see the combos', drawn: true },
  { name: 'Jump', keys: 'Space', pad: '✕', note: '', drawn: true },
  { name: 'Dash', keys: 'Shift', pad: 'R1', note: 'homes in, or dodges sideways / back' },
  { name: 'Block', keys: 'I', pad: 'L1', note: 'hold (no use against specials)' },
  { name: 'Charge ki', keys: 'O', pad: 'R2', note: 'hold', drawn: true },
  { name: 'Ki blast', keys: 'L', pad: '○', note: 'from any distance', ki: KI.blastCost },
  { name: 'Blast clash', keys: 'on screen', pad: 'on screen', note: 'when two ki blasts meet: first to press it wins' },
  { name: 'Special clash', keys: 'on screen', pad: 'on screen', note: 'both call their special at once: best of 3' },
  { name: 'Teleport', keys: 'I', pad: 'L1', note: 'tap just before a hit lands', ki: TELEPORT.ki },
  { name: 'Reversal', keys: 'J / K', pad: '□ / △', note: 'while hit, just before the next one', ki: COMBO.reversalKi },
  { name: 'Cancel', keys: 'Shift / L', pad: 'R1 / ○', note: 'cut a combo short after a hit lands' },
  { name: 'Turn round', keys: 'toward / J', pad: 'toward / □', note: 'when they teleport behind you' },
  { name: 'Quick rise', keys: 'any', pad: 'any', note: 'press while down' },
  { name: 'Fly', keys: 'Space · C', pad: '✕ · R3', note: 'hold in a jump to rise · sink', flyersOnly: true },
  { name: 'Transform', keys: 'O + U', pad: 'L2 + R2 + ○', note: 'stronger, once a fight (purple ki bar)', ki: TRANSFORM.kiCost, formOnly: true },
];
