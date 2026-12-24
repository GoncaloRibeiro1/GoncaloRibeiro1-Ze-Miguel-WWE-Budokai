import type { Vector3 } from 'three';
import type { HitKind } from '../data/attacks';
import type { FighterModel } from './FighterModel';
import type { KiBlastModel } from './KiBlastModel';
import type { KiFieldModel } from './KiFieldModel';

// ============================================================
//  Everything the simulation reports to the outside world.
//  The model only emits these (on an EventBus<MatchEvent>);
//  views subscribe and decide what they look and sound like.
// ============================================================

export type HitEvent = HitKind | 'block' | 'ko';

export type MatchEvent =
  | { type: 'hit'; attacker: FighterModel; victim: FighterModel; kind: HitEvent;
      combo: number; comboDamage: number;                        // hits in a row so far (0 on block)
      counter: boolean;                                          // landed during the victim's wind-up
      rapid: boolean }                                           // one of a stream of hits (a beam)
  | { type: 'clash'; a: FighterModel; b: FighterModel }          // attacks met: no damage, both recoil
  | { type: 'reversal'; fighter: FighterModel; attacker: FighterModel } // `fighter` turned the string around
  | { type: 'teleport'; fighter: FighterModel; from: Vector3 }   // dodged a hit by vanishing; `fighter` is already at the new spot
  | { type: 'rope'; fighter: FighterModel; speed: number }       // rebounded off the ropes
  | { type: 'ringOut'; fighter: FighterModel }                   // touched the grass outside the platform and lost
  | { type: 'land'; fighter: FighterModel; hard: boolean }       // landed after being launched / KO'd
  | { type: 'jump'; fighter: FighterModel }
  | { type: 'jumpLand'; fighter: FighterModel }
  | { type: 'dash'; fighter: FighterModel; homing: boolean }     // homing = flying at the opponent
  | { type: 'quickRise'; fighter: FighterModel }                 // got up early by pressing a button while down
  | { type: 'takeoff'; fighter: FighterModel }                  // a flyer left the ground
  | { type: 'swing'; fighter: FighterModel }                     // an attack's active frames start
  | { type: 'specialStart'; fighter: FighterModel }              // started winding up the special
  | { type: 'beamCharge'; fighter: FighterModel }
  | { type: 'beamFire'; fighter: FighterModel }
  | { type: 'piupiu'; fighter: FighterModel }                    // sent a picture from the phone
  | { type: 'arenaBlast'; fighter: FighterModel }                // the whole arena goes up
  | { type: 'chairFall'; fighter: FighterModel }                 // an armchair is on its way down
  | { type: 'crater'; pos: Vector3 }                             // something heavy smashed the mat here
  | { type: 'snore'; fighter: FighterModel }
  | { type: 'fingerSnap'; fighter: FighterModel }
  | { type: 'handRub'; fighter: FighterModel }
  | { type: 'hatOn'; fighter: FighterModel }
  | { type: 'glassDown'; fighter: FighterModel }                 // a glass is put on the bar
  | { type: 'pour'; fighter: FighterModel }                      // …and being filled
  | { type: 'clink'; fighter: FighterModel }                     // cheers, with the opponent
  | { type: 'gulp'; fighter: FighterModel }                      // `fighter` swallows
  | { type: 'raceGo'; fighter: FighterModel }                    // drinking race: hammer punch now
  | { type: 'raceEnd'; fighter: FighterModel; winner: FighterModel | null } // null = a draw
  | { type: 'drunk'; fighter: FighterModel }                     // had one too many
  | { type: 'fieldWarn'; field: KiFieldModel }                   // the middle of the ring is about to burn
  | { type: 'fieldLit'; field: KiFieldModel }
  | { type: 'fieldOut'; field: KiFieldModel }
  | { type: 'fieldHit'; fighter: FighterModel }                  // `fighter` is in it and got hurt
  | { type: 'blastSpawn'; blast: KiBlastModel }
  | { type: 'blastHit'; blast: KiBlastModel }
  | { type: 'blastFizzle'; blast: KiBlastModel };
