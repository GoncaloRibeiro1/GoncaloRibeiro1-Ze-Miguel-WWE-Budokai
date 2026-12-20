import type { HitKind } from '../data/attacks';
import type { FighterModel } from './FighterModel';
import type { KiBlastModel } from './KiBlastModel';

// ============================================================
//  Everything the simulation reports to the outside world.
//  The model only emits these; views decide what they look and
//  sound like. (Stage 3 turns `Emit` into a typed EventBus.)
// ============================================================

export type HitEvent = HitKind | 'block' | 'ko';

export type MatchEvent =
  | { type: 'hit'; attacker: FighterModel; victim: FighterModel; kind: HitEvent }
  | { type: 'rope'; fighter: FighterModel; speed: number }       // rebounded off the ropes
  | { type: 'land'; fighter: FighterModel; hard: boolean }       // landed after being launched / KO'd
  | { type: 'jump'; fighter: FighterModel }
  | { type: 'jumpLand'; fighter: FighterModel }
  | { type: 'dash'; fighter: FighterModel }
  | { type: 'swing'; fighter: FighterModel }                     // an attack's active frames start
  | { type: 'blastSpawn'; blast: KiBlastModel }
  | { type: 'blastHit'; blast: KiBlastModel }
  | { type: 'blastFizzle'; blast: KiBlastModel };

export type Emit = (e: MatchEvent) => void;
