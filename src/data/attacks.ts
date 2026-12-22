import { KI } from './config';

// ============================================================
//  Normal attacks: timing, damage, reach, and the STRING table.
//  Pure data. What each attack LOOKS like (poses) is in
//  view/attackPoses.ts.
//
//  Strings (Budokai-style): every hit says what comes next on
//  P (punch) and on K (kick), so any mix works: P P K P K…
//  Hits 1–4 are light (small push, victim stays in range).
//  Hit 5 is a FINISHER (no `next`): P = uppercut launch,
//  K = high kick that knocks them away.
//  Branch freely: point `next` anywhere to make other strings.
// ============================================================

export type HitKind = 'light' | 'heavy' | 'launch';

export type AttackId =
  | 'jab' | 'kick'            // hit 1 (a P or K on its own)
  | 'cross' | 'knee'          // hit 2
  | 'hook' | 'side'           // hit 3
  | 'body' | 'round'          // hit 4
  | 'upper' | 'highKick';     // hit 5: finishers

export interface AttackDef {
  id: string;
  startup: number; active: number; recovery: number; // seconds
  chain: number;       // seconds after the start when a buffered next hit may begin (string speed)
  damage: number;
  range: number;       // metres
  lunge: number;       // forward speed during startup (steps into the hit)
  hit: HitKind;
  stun?: number;       // light hits: victim's hitstun (must outlast the gap to the next hit)
  push?: number;       // light hits: victim's slide-back speed (small = stays glued)
  next?: { P?: AttackId; K?: AttackId }; // none = string ender
  kiGain: number;
}

/** What P or K does from neutral (standing, walking, jumping, flying, end of a dash). */
export const STRING_START = { P: 'jab', K: 'kick' } as const satisfies Record<'P' | 'K', AttackId>;

// Shared numbers for mid-string hits. A hit every ~0.2–0.25 s when mashing;
// a slower rhythm (up to the end of recovery) still continues the string.
type Mid = Omit<AttackDef, 'id' | 'damage' | 'next'>;
const PUNCH: Mid = {
  startup: 0.06, active: 0.06, recovery: 0.18, chain: 0.2,  // recovery was 0.22
  range: 1.35, lunge: 3, hit: 'light', stun: 0.4, push: 1.2, kiGain: 3,
};
const KICK: Mid = {
  startup: 0.08, active: 0.07, recovery: 0.2, chain: 0.24,  // recovery was 0.24
  range: 1.55, lunge: 2.6, hit: 'light', stun: 0.42, push: 1.2, kiGain: 4,
};

export const ATTACKS: Record<AttackId, AttackDef> = {
  // hit 1
  jab:   { ...PUNCH, id: 'jab',   damage: 3, next: { P: 'cross', K: 'knee' } },
  kick:  { ...KICK,  id: 'kick',  damage: 4, next: { P: 'cross', K: 'knee' } },
  // hit 2
  cross: { ...PUNCH, id: 'cross', damage: 4, next: { P: 'hook', K: 'side' } },
  knee:  { ...KICK,  id: 'knee',  damage: 4, range: 1.25, next: { P: 'hook', K: 'side' } },
  // hit 3
  hook:  { ...PUNCH, id: 'hook',  damage: 4, next: { P: 'body', K: 'round' } },
  side:  { ...KICK,  id: 'side',  damage: 4, next: { P: 'body', K: 'round' } },
  // hit 4
  body:  { ...PUNCH, id: 'body',  damage: 4, next: { P: 'upper', K: 'highKick' } },
  round: { ...KICK,  id: 'round', damage: 5, next: { P: 'upper', K: 'highKick' } },
  // hit 5: finishers (end the string; recovery was 0.34)
  upper:    { id: 'upper', startup: 0.1, active: 0.1, recovery: 0.28, chain: 0, damage: 9, range: 1.4, lunge: 3.4, hit: 'launch', kiGain: 8 },
  highKick: { id: 'highKick', startup: 0.12, active: 0.1, recovery: 0.28, chain: 0, damage: 10, range: 1.7, lunge: 2.6, hit: 'heavy', kiGain: 8 },
};

/** The "attack" a ki blast hits with. */
export const BLAST_HIT: AttackDef = {
  id: 'blast', startup: 0, active: 0, recovery: 0, chain: 0, damage: KI.blastDamage, range: 0, lunge: 0,
  hit: 'heavy', kiGain: 0,
};
