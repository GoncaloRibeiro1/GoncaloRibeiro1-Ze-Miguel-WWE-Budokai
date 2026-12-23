import type { Vector3 } from 'three';
import type { HitKind } from '../data/attacks';
import type { FighterModel } from './FighterModel';
import type { KiBlastModel } from './KiBlastModel';

// ============================================================
//  Everything the simulation reports to the outside world.
//  The model only emits these (on an EventBus<MatchEvent>);
//  views subscribe and decide what they look and sound like.
// ============================================================

export type HitEvent = HitKind | 'block' | 'ko';

export type MatchEvent =
  | { type: 'hit'; attacker: FighterModel; victim: FighterModel; kind: HitEvent;
      combo: number; comboDamage: number;                        // hits in a row so far (0 on block)
      counter: boolean }                                         // landed during the victim's wind-up
  | { type: 'clash'; a: FighterModel; b: FighterModel }          // attacks met: no damage, both recoil
  | { type: 'reversal'; fighter: FighterModel; attacker: FighterModel } // `fighter` turned the string around
  | { type: 'teleport'; fighter: FighterModel; from: Vector3 }   // dodged a hit by vanishing; `fighter` is already at the new spot
  | { type: 'rope'; fighter: FighterModel; speed: number }       // rebounded off the ropes
  | { type: 'land'; fighter: FighterModel; hard: boolean }       // landed after being launched / KO'd
  | { type: 'jump'; fighter: FighterModel }
  | { type: 'jumpLand'; fighter: FighterModel }
  | { type: 'dash'; fighter: FighterModel; homing: boolean }     // homing = flying at the opponent
  | { type: 'quickRise'; fighter: FighterModel }                 // got up early by pressing a button while down
  | { type: 'takeoff'; fighter: FighterModel }                  // a flyer left the ground
  | { type: 'swing'; fighter: FighterModel }                     // an attack's active frames start
  | { type: 'blastSpawn'; blast: KiBlastModel }
  | { type: 'blastHit'; blast: KiBlastModel }
  | { type: 'blastFizzle'; blast: KiBlastModel };
