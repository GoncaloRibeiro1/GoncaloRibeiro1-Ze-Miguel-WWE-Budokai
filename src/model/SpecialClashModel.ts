import type { ButtonRace } from './ButtonRace';
import type { FighterModel } from './FighterModel';

/**
 * Both players called their special at (nearly) the same moment: button races until one of them
 * has won SPECIAL_CLASH.wins, and only that one's special starts. A drawn race calls both off.
 * Neither special has started yet, so nothing has to be undone (see Match.stepCall).
 */
export class SpecialClashModel {
  /** Races won: [P1, P2]. */
  readonly wins: [number, number] = [0, 0];
  /** Won the whole thing; their special starts when the pause is over. */
  winner: FighterModel | null = null;
  /** Seconds left of the breather after a race. */
  pause = 0;

  /** `race`: the one going on, or the last one during a pause. */
  constructor(public race: ButtonRace) {}
}
