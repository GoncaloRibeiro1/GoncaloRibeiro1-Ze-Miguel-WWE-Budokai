import type { Vector3 } from 'three';
import type { HitKind } from '../data/attacks';
import type { FighterModel } from './FighterModel';
import type { BlastClashModel } from './BlastClashModel';
import type { SpecialClashModel } from './SpecialClashModel';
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
  | { type: 'wall'; fighter: FighterModel; speed: number }       // thrown against a wall or a piece of furniture
  | { type: 'ringOut'; fighter: FighterModel }                   // touched the grass outside the platform and lost
  | { type: 'firstPunch'; fighter: FighterModel; victim: FighterModel } // MatchRules.firstPunch: `fighter` landed it and won
  | { type: 'land'; fighter: FighterModel; hard: boolean }       // landed after being launched / KO'd
  | { type: 'jump'; fighter: FighterModel }
  | { type: 'jumpLand'; fighter: FighterModel }
  | { type: 'dash'; fighter: FighterModel; homing: boolean }     // homing = flying at the opponent
  | { type: 'quickRise'; fighter: FighterModel }                 // got up early by pressing a button while down
  | { type: 'takeoff'; fighter: FighterModel }                  // a flyer left the ground
  | { type: 'swing'; fighter: FighterModel }                     // an attack's active frames start
  | { type: 'specialStart'; fighter: FighterModel }              // called the special; it starts after a beat (SPECIAL_CLASH.window)
  | { type: 'transformStart'; fighter: FighterModel }            // powering up to change
  | { type: 'transform'; fighter: FighterModel }                 // the old clothes fly off: from here on `fighter.def` is the new one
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
  | { type: 'planePass'; fighter: FighterModel }                 // a plane is flying in
  | { type: 'missileThrow'; fighter: FighterModel }
  | { type: 'missileHit'; pos: Vector3 }                         // …and it went off here
  | { type: 'gliderOpen'; fighter: FighterModel }                // jumped out of the plane
  | { type: 'hairSweep'; fighter: FighterModel }                 // a hand through his hair
  | { type: 'swoon'; fighter: FighterModel }                     // `fighter` can't resist it
  | { type: 'season'; fighter: FighterModel; index: number }     // …is still waiting, and a new season starts
  | { type: 'dinner'; fighter: FighterModel }                    // `fighter` turns up at the family's table
  | { type: 'strollIn'; fighter: FighterModel }                  // late, but here at last
  | { type: 'dinnerGone'; fighter: FighterModel }
  | { type: 'ballDrop'; fighter: FighterModel }                  // a basketball is falling into his hands
  | { type: 'ballBounce'; fighter: FighterModel }
  | { type: 'hoopFall'; fighter: FighterModel }                  // a hoop (or a goal) is on its way down
  | { type: 'hoopLand'; pos: Vector3 }                           // …and its foot hit the floor here
  | { type: 'dunkLeap'; fighter: FighterModel }
  | { type: 'dunk'; fighter: FighterModel }                      // the ball goes through the hoop
  | { type: 'penaltyWhistle'; fighter: FighterModel }
  | { type: 'penaltyKick'; fighter: FighterModel; pos: Vector3 } // the ball leaves from here
  | { type: 'penaltySave'; fighter: FighterModel; pos: Vector3 } // `fighter` caught it, and it goes on pushing them back
  | { type: 'netRip'; fighter: FighterModel; pos: Vector3 }      // …out through the net: `fighter` scored
  | { type: 'tableKnock'; fighter: FighterModel }                // table football: a rod hits the ball
  | { type: 'tableGoal'; fighter: FighterModel }                 // …and it's in `fighter`'s goal
  | { type: 'sob'; fighter: FighterModel }                       // about to cry
  | { type: 'tantrum'; fighter: FighterModel }                   // screaming his head off
  | { type: 'friendsGone'; fighter: FighterModel }               // the table and everyone round it vanish
  | { type: 'carIn'; fighter: FighterModel }                     // a car is flying into the arena
  | { type: 'carLand'; pos: Vector3 }                            // …touches down here, and brakes
  | { type: 'carDoor'; fighter: FighterModel; open: boolean }
  | { type: 'carRev'; fighter: FighterModel }
  | { type: 'carGo'; fighter: FighterModel }
  | { type: 'carHit'; fighter: FighterModel }                    // `fighter` has been run over
  | { type: 'photoFocus'; fighter: FighterModel }                // the phone hunting for focus
  | { type: 'photoSnap'; fighter: FighterModel }                 // click, and the flash
  | { type: 'photoCall'; fighter: FighterModel }                 // `fighter` wants the opponent to pose again
  | { type: 'photoView'; fighter: FighterModel }                 // looking at how it came out
  | { type: 'photoLast'; fighter: FighterModel }                 // the second one: its flash starts to grow
  | { type: 'photoBlast'; fighter: FighterModel }                // …and blows up in the opponent's face
  | { type: 'photoDaze'; fighter: FighterModel }                 // the opponent sees stars
  | { type: 'phoneDown'; fighter: FighterModel }                 // leaned on the floor, recording
  | { type: 'danceCount'; fighter: FighterModel }                // 3, 2, 1
  | { type: 'danceBeat'; fighter: FighterModel; index: number }  // the music: one beat (0 = the first)
  | { type: 'hipBump'; fighter: FighterModel }                   // `fighter` knocks the opponent over with her behind
  | { type: 'drunk'; fighter: FighterModel }                     // had one too many
  | { type: 'fieldWarn'; field: KiFieldModel }                   // the middle of the ring is about to burn
  | { type: 'fieldLit'; field: KiFieldModel }
  | { type: 'fieldOut'; field: KiFieldModel }
  | { type: 'fieldHit'; fighter: FighterModel }                  // `fighter` is in it and got hurt
  | { type: 'blastSpawn'; blast: KiBlastModel }
  | { type: 'blastHit'; blast: KiBlastModel }
  | { type: 'blastFizzle'; blast: KiBlastModel }
  | { type: 'blastClash'; clash: BlastClashModel }               // two ki blasts met: the fight stands still
  | { type: 'clashPrompt' }                                      // the button to press is on screen now
  | { type: 'clashMiss'; fighter: FighterModel }                 // pressed the wrong one
  | { type: 'clashWon'; clash: BlastClashModel; winner: FighterModel }
  | { type: 'clashDraw'; clash: BlastClashModel }                // nobody won: both blasts burst
  | { type: 'specialClash'; clash: SpecialClashModel }           // both called their special together
  | { type: 'specialRound'; clash: SpecialClashModel; winner: FighterModel } // won a race of it (the last one if clash.winner is set)
  | { type: 'specialClashDraw' };                                // nobody won a race: both specials are off
