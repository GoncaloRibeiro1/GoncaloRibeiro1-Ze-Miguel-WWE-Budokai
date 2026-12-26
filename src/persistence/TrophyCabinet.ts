import type { RosterEntry } from '../data/characters';

// ============================================================
//  How many Full tournaments the players have won with each
//  character (like Head Soccer). Kept in the browser's localStorage,
//  and like the story's saves nothing here throws: if it can't be
//  read or written, the wins still count until the page is closed.
// ============================================================

/** Goes up when the saved shape changes. */
const VERSION = 1;
const KEY = 'ze-miguel-wwe-budokai/trophies';

/** Fighter id (a version's, such as "zemiguel-casual") → tournaments won. */
type Wins = Record<string, number>;

export class TrophyCabinet {
  private wins: Wins = read() ?? {};

  /** A player won a tournament with this fighter. */
  add(fighterId: string) {
    this.wins = read() ?? this.wins; // another tab may have won one too
    this.wins[fighterId] = (this.wins[fighterId] ?? 0) + 1;
    try { localStorage.setItem(KEY, JSON.stringify({ version: VERSION, wins: this.wins })); } catch { /* counts until the page closes */ }
  }

  /** All the versions of a character together. */
  of(who: RosterEntry): number {
    const ids = [who.id, ...(who.versions ?? []).map((v) => `${who.id}-${v.id}`)];
    return ids.reduce((sum, id) => sum + (this.wins[id] ?? 0), 0);
  }
}

/** null if there is nothing saved, or nothing this game understands. */
function read(): Wins | null {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { version?: number; wins?: Wins } | null;
    if (data?.version !== VERSION || typeof data.wins !== 'object' || data.wins === null) return null;
    return Object.fromEntries(Object.entries(data.wins).filter(([, n]) => Number.isInteger(n) && n > 0));
  } catch { return null; }
}
