import type { CharacterDef } from '../data/characters';

// ============================================================
//  Who would probably win a fight nobody plays (CPU vs CPU in a
//  tournament), from the characters' stats alone.
// ============================================================

/** How much each stat counts: 1 = 10% better makes you 10% stronger. */
const WEIGHTS = { power: 1, toughness: 1, speed: 0.7, ki: 0.3, jump: 0.1 };
/** Higher = the better fighter wins more often (0 = always 50/50). */
const FAVOUR = 3;

const strength = ({ stats = {} }: CharacterDef) =>
  (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).reduce((s, k) => s * (stats[k] ?? 1) ** WEIGHTS[k], 1);

/** Chance (0..1) that `a` beats `b`. */
export function winChance(a: CharacterDef, b: CharacterDef): number {
  const x = strength(a) ** FAVOUR, y = strength(b) ** FAVOUR;
  return x / (x + y);
}
