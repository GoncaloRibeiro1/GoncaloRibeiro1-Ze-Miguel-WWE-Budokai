import { BUTTON_RACE } from '../data/config';
import type { FightButton, FighterInput } from './FighterInput';

/**
 * A button appears after a moment that is never quite the same, and the first to press it wins.
 * A wrong or early press locks that player out for a bit, so mashing doesn't pay.
 * Nobody pressed in time, or both in the very same step: a draw.
 */
export class ButtonRace {
  t = 0;
  /** Player index (0 = P1). */
  winner: 0 | 1 | null = null;
  /** Seconds each player is still locked out: [P1, P2]. */
  readonly locked: [number, number] = [0, 0];

  /** `buttons`: P1's and P2's. `promptAt`: when they appear, in seconds. */
  constructor(readonly buttons: readonly [FightButton, FightButton], readonly promptAt: number) {}

  get prompting() { return this.winner === null && this.t >= this.promptAt; }

  /** One simulation step. `missed`: players who have just pressed the wrong thing. */
  step(dt: number, inputs: readonly [FighterInput, FighterInput]): { result: 'running' | 'won' | 'draw'; missed: number[] } {
    this.t += dt;
    const missed: number[] = [], right: (0 | 1)[] = [];
    for (const i of [0, 1] as const) {
      const pressed = inputs[i].tapped;
      if (this.locked[i] > 0) { this.locked[i] -= dt; continue; }
      if (!pressed.length) continue;
      if (this.prompting && pressed.length === 1 && pressed[0] === this.buttons[i]) { right.push(i); continue; }
      this.locked[i] = BUTTON_RACE.lockout;
      if (this.prompting) missed.push(i);
    }
    if (right.length === 1) { this.winner = right[0]; return { result: 'won', missed }; }
    const over = right.length === 2 || this.t >= this.promptAt + BUTTON_RACE.timeLimit;
    return { result: over ? 'draw' : 'running', missed };
  }
}
