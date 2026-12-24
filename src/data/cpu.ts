// ============================================================
//  CPU difficulty: every number that makes it easier or harder.
//  How it uses them is in controller/CpuController.ts.
//  Chances are 0..1; times are seconds; [min, max] = random between.
// ============================================================

type Range = [min: number, max: number];

export interface CpuLevel {
  reaction: Range;      // delay before it notices what you did (dash-in, blast, whiff, charging, teleporting behind it)
  think: Range;         // time between its own decisions
  breather: Range;      // backs off this long after a finisher / knockdown (counts once you're back up)
  aggression: number;   // chance that a decision is "attack"
  dashIn: number;       // chance to start an attack from range with a homing dash (else it walks in)
  comboDrop: number;    // chance, per hit, that it stops its string early
  juggle: number;       // chance to chase a launched opponent for a second string
  block: number;        // chance to guard a dash-in or blast it noticed, and after being hit
  guess: number;        // chance to guard up close when it decides not to attack
  punish: number;       // chance to attack a missed / blocked finisher or a ki charge it noticed, and to not walk into swings
  reversal: number;     // chance, per hit taken, of a well-timed reversal (still costs ki)
  teleport: number;     // chance, per hit coming at it, of a well-timed teleport (costs ki)
  special: number;      // chance, per decision with enough ki and some distance, to use its special
  cancel: number;       // chance, per hit landed, to cancel into a dash or ki blast
  quickRise: number;    // chance to get up early after a knockdown
  mash: number;         // punch presses a second in a button-hammering race (Leo's special); people manage 6 to 9
  clash: Range;         // seconds to find the button in a clash; any button can come up, so people need about 0.7 to 1.1
}

export type CpuLevelId = 'easy' | 'normal' | 'hard';

export const CPU_LEVELS: Record<CpuLevelId, CpuLevel> = {
  easy: {
    reaction: [0.35, 0.5], think: [0.35, 0.65], breather: [0.9, 1.3],
    aggression: 0.5, dashIn: 0.35, comboDrop: 0.3, juggle: 0,
    block: 0.2, guess: 0.15, punish: 0.25, reversal: 0, teleport: 0.14, special: 0.15, cancel: 0, quickRise: 0.2, mash: 4.2, clash: [1.2, 1.8],
  },
  normal: {
    reaction: [0.24, 0.34], think: [0.15, 0.35], breather: [0.5, 0.7],
    aggression: 0.64, dashIn: 0.6, comboDrop: 0.12, juggle: 0.3,
    block: 0.38, guess: 0.35, punish: 0.6, reversal: 0.04, teleport: 0.26, special: 0.35, cancel: 0.1, quickRise: 0.6, mash: 5.6, clash: [0.8, 1.25],
  },
  hard: {
    reaction: [0.17, 0.23], think: [0.06, 0.18], breather: [0, 0.2],
    aggression: 0.85, dashIn: 0.75, comboDrop: 0.03, juggle: 0.75,
    block: 0.7, guess: 0.5, punish: 0.9, reversal: 0.1, teleport: 0.38, special: 0.5, cancel: 0.22, quickRise: 0.9, mash: 7, clash: [0.55, 0.85],
  },
};
