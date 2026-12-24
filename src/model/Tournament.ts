// ============================================================
//  A knockout bracket: who meets whom, and who goes through.
//  rounds[0] is the bottom row (2, 4, 8 or 16 places), each round
//  after it has half as many, and the last one is the winner.
//  With an awkward number of entrants (say 6) some get a "bye":
//  no opponent in the first round, so they start in the second.
//  Knows nothing about fighters or devices. Chance comes in as
//  `random`, so the same numbers always give the same bracket.
// ============================================================

export interface BracketMatch<E> {
  round: number;   // the round the two are in now
  index: number;   // the place in the NEXT round they fight for
  pair: [E, E];
}

export class Tournament<E> {
  /** null = nobody there (yet). */
  readonly rounds: (E | null)[][] = [];

  constructor(entrants: E[], private random: () => number) {
    if (entrants.length < 2) throw new Error('A tournament needs at least 2 entrants');
    let size = 2;
    while (size < entrants.length) size *= 2;
    for (let n = size; n >= 1; n /= 2) this.rounds.push(new Array<E | null>(n).fill(null));

    // everybody gets a pair of places; the pairs that stay half empty are the byes
    const queue = this.shuffle(entrants);
    const pairs = [...Array(size / 2).keys()];
    const full = new Set(this.shuffle(pairs).slice(0, entrants.length - pairs.length));
    for (const m of pairs) {
      this.rounds[0][m * 2] = queue.pop()!;
      if (full.has(m)) this.rounds[0][m * 2 + 1] = queue.pop()!;
      else this.rounds[1][m] = this.rounds[0][m * 2];
    }
  }

  get champion(): E | null { return this.rounds[this.rounds.length - 1][0]; }

  /** The first fight still to be decided: round by round, left to right. */
  get next(): BracketMatch<E> | null {
    for (let round = 0; round + 1 < this.rounds.length; round++) {
      const index = this.rounds[round + 1].indexOf(null);
      if (index < 0) continue;
      return { round, index, pair: [this.rounds[round][index * 2]!, this.rounds[round][index * 2 + 1]!] };
    }
    return null;
  }

  /** `side` (0 = left, 1 = right) of a fight goes through. */
  win(match: BracketMatch<E>, side: 0 | 1) { this.rounds[match.round + 1][match.index] = match.pair[side]; }

  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}
