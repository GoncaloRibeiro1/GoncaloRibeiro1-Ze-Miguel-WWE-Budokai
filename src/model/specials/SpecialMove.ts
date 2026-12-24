import type { FighterInput } from '../FighterInput';
import type { FighterHost, FighterModel } from '../FighterModel';

/**
 * A character's special attack, which no guard stops (give its AttackDefs `unblockable`): the rules only (looks: view/specials/).
 * FighterModel knows nothing but this interface. Each fighter has its own instance,
 * which only means something while that fighter's state is 'special'.
 */
export interface SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  /** Seconds from start to finish if nobody interrupts it. */
  readonly duration: number;
  /** Not out yet: a hit now is a COUNTER. */
  readonly windingUp: boolean;
  /** Playing a cutscene: this fighter can't be touched and the opponent can't do anything (see Match.step). */
  readonly cinematic: boolean;
  /** It opens with a cutscene, so whatever the opponent was doing would be ignored: it can't be called while theirs is `pending`. */
  readonly takesOver: boolean;
  /** Under way and still able to hurt the opponent (not just recovering). */
  readonly pending: boolean;
  /** Can't be hit right now, though the opponent is free to move. */
  readonly untouchable?: boolean;
  /** The moment to dash away from it (for the CPU). Leave out if it can't be dodged. */
  readonly dodgeNow?: boolean;
  /** Its name isn't put on the screen when it's called. */
  readonly unannounced?: boolean;
  /** Both players should be hammering punch right now (for the CPU). */
  readonly mashing?: boolean;
  /** Each step of the cutscene, before update(): what both players press, for a special that lets them take part in it. */
  input?(mine: FighterInput, theirs: FighterInput): void;
  start(me: FighterModel, host: FighterHost): void;
  /** One simulation step. 'done' = back to neutral. Being hit simply stops the calls. */
  update(dt: number, me: FighterModel, host: FighterHost): 'running' | 'done';
}
