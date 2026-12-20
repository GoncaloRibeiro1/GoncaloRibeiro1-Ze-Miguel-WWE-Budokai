import { KI } from './config';

// ============================================================
//  Normal attacks: timing, damage, reach. Pure data.
//  What each attack LOOKS like (poses) is in view/attackPoses.ts.
// ============================================================

export type HitKind = 'light' | 'heavy' | 'launch';

export interface AttackDef {
  id: string;
  startup: number; active: number; recovery: number; // seconds
  damage: number;
  range: number;       // metres
  lunge: number;       // forward speed during startup (steps into the hit)
  hit: HitKind;
  next?: string;       // next attack in the punch chain
  kiGain: number;
}

export const ATTACKS: Record<string, AttackDef> = {
  jab:   { id: 'jab', startup: 0.07, active: 0.08, recovery: 0.16, damage: 4, range: 1.35, lunge: 2.6, hit: 'light', next: 'cross', kiGain: 4 },
  cross: { id: 'cross', startup: 0.08, active: 0.08, recovery: 0.2, damage: 5, range: 1.4, lunge: 3.2, hit: 'light', next: 'upper', kiGain: 5 },
  upper: { id: 'upper', startup: 0.12, active: 0.1, recovery: 0.34, damage: 9, range: 1.4, lunge: 3.4, hit: 'launch', kiGain: 8 },
  kick:  { id: 'kick', startup: 0.14, active: 0.1, recovery: 0.3, damage: 8, range: 1.7, lunge: 2.2, hit: 'heavy', kiGain: 6 },
};

/** The "attack" a ki blast hits with. */
export const BLAST_HIT: AttackDef = {
  id: 'blast', startup: 0, active: 0, recovery: 0, damage: KI.blastDamage, range: 0, lunge: 0,
  hit: 'heavy', kiGain: 0,
};
