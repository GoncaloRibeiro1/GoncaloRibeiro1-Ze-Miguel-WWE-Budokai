import { BLAST_CLASH, KI } from './config';

// ============================================================
//  Normal attacks: timing, damage, reach, and the STRING table.
//  Pure data. What each attack LOOKS like (poses) is in
//  view/attackPoses.ts.
//
//  Strings (Budokai-style): every hit says what comes next on
//  P (punch) and on K (kick). Routes differ in length and use:
//    P K          quick launcher (starts a juggle)
//    P P K        quick knock-away
//    P P P K      high kick, big knock-away
//    P P P P P/K  the full rush
//    K K          slow, heavy slam
//    K P P        ends stunned and close: keep the pressure on
//    K P K        knock-away
//  A hit with no `next` ends the string. Branch freely: point
//  `next` anywhere to make other strings.
//  Any hit that lands can also be CANCELLED into a dash (once per
//  combo) or a ki blast: see COMBO in config.ts.
// ============================================================

export type HitKind = 'light' | 'heavy' | 'launch';

export type AttackId =
  | 'jab' | 'cross' | 'hook' | 'body' | 'upper' | 'highKick' // the punch rush and its finishers
  | 'riser' | 'breaker'                                      // P K, P P K
  | 'kick' | 'slam'                                          // K, K K
  | 'elbow' | 'stagger';                                     // K P, K P P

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
  rapid?: boolean;     // one of a stream of hits (a beam): pins the victim in place, even in the air, without freeze-frames
  unblockable?: boolean; // goes straight through a guard (every special)
  pins?: boolean;      // holds the victim flat on the mat until released
  punch?: boolean;     // thrown with the hands (the story's first-punch fight)
  spares?: boolean;    // never knocks out: leaves at least 1 hp
}

/** What P or K does from neutral (standing, walking, jumping, flying, end of a dash). */
export const STRING_START = { P: 'jab', K: 'kick' } as const satisfies Record<'P' | 'K', AttackId>;

// Shared numbers for mid-string hits. A hit every ~0.2–0.25 s when mashing;
// a slower rhythm (up to the end of recovery) still continues the string.
type Mid = Omit<AttackDef, 'id' | 'damage' | 'next'>;
const PUNCH: Mid = {
  startup: 0.06, active: 0.06, recovery: 0.18, chain: 0.2,  // recovery was 0.22
  range: 1.35, lunge: 3, hit: 'light', stun: 0.4, push: 1.2, kiGain: 3, punch: true,
};
const KICK: Mid = {
  startup: 0.08, active: 0.07, recovery: 0.2, chain: 0.24,  // recovery was 0.24
  range: 1.55, lunge: 2.6, hit: 'light', stun: 0.42, push: 1.2, kiGain: 4,
};

export const ATTACKS: Record<AttackId, AttackDef> = {
  // starting with P
  jab:   { ...PUNCH, id: 'jab',   damage: 3, next: { P: 'cross', K: 'riser' } },
  cross: { ...PUNCH, id: 'cross', damage: 4, next: { P: 'hook', K: 'breaker' } },
  hook:  { ...PUNCH, id: 'hook',  damage: 4, next: { P: 'body', K: 'highKick' } },
  body:  { ...PUNCH, id: 'body',  damage: 4, next: { P: 'upper', K: 'highKick' } },
  // starting with K (longer stun: the slam that may follow is slow)
  kick:  { ...KICK,  id: 'kick',  damage: 4, stun: 0.5, next: { P: 'elbow', K: 'slam' } },
  elbow: { ...PUNCH, id: 'elbow', damage: 4, next: { P: 'stagger', K: 'breaker' } },

  // enders: launch = straight up, heavy = knocked away, light = still standing in front of you
  riser:    { id: 'riser', startup: 0.1, active: 0.08, recovery: 0.26, chain: 0, damage: 5, range: 1.4, lunge: 3.2, hit: 'launch', kiGain: 5 },
  breaker:  { id: 'breaker', startup: 0.1, active: 0.08, recovery: 0.26, chain: 0, damage: 7, range: 1.6, lunge: 2.8, hit: 'heavy', kiGain: 6 },
  slam:     { id: 'slam', startup: 0.2, active: 0.1, recovery: 0.34, chain: 0, damage: 14, range: 1.6, lunge: 2.6, hit: 'heavy', kiGain: 8 },
  stagger:  { ...PUNCH, id: 'stagger', damage: 5, stun: 0.3, push: 0.5 }, // stun ≈ our own recovery: pressure, not a free combo
  upper:    { id: 'upper', startup: 0.1, active: 0.1, recovery: 0.28, chain: 0, damage: 9, range: 1.4, lunge: 3.4, hit: 'launch', kiGain: 8, punch: true },
  highKick: { id: 'highKick', startup: 0.12, active: 0.1, recovery: 0.28, chain: 0, damage: 10, range: 1.7, lunge: 2.6, hit: 'heavy', kiGain: 8 },
};

/** The "attack" a ki blast hits with. */
export const BLAST_HIT: AttackDef = {
  id: 'blast', startup: 0, active: 0, recovery: 0, chain: 0, damage: KI.blastDamage, range: 0, lunge: 0,
  hit: 'heavy', kiGain: 0,
};

/** The big blast that comes out of winning a blast clash. */
export const CLASH_HIT: AttackDef = { ...BLAST_HIT, id: 'blastClash', damage: KI.blastDamage * BLAST_CLASH.damageTimes, unblockable: true };
