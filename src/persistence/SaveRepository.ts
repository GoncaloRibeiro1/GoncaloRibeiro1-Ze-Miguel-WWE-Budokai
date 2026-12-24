import type { StorySave } from '../model/StoryProgress';

// ============================================================
//  Where saved stories are kept: a few numbered slots.
//  Today that's the browser's localStorage. It is per browser and
//  per address, and it can be full or switched off, so nothing here
//  throws: a save that can't be read is an empty slot.
// ============================================================

export const SAVE_SLOTS = 3;

export interface ISaveRepository {
  load(slot: number): StorySave | null;
  /** false = it couldn't be written. */
  save(slot: number, story: StorySave): boolean;
  erase(slot: number): void;
}

/** Goes up when StorySave changes shape; older saves are then converted in `read`. */
const VERSION = 1;
const KEY = 'ze-miguel-wwe-budokai/story/';

export class LocalStorageSaveRepository implements ISaveRepository {
  load(slot: number) {
    try {
      const text = localStorage.getItem(KEY + slot);
      return text === null ? null : read(JSON.parse(text));
    } catch { return null; }
  }

  save(slot: number, story: StorySave) {
    try { localStorage.setItem(KEY + slot, JSON.stringify({ version: VERSION, story })); return true; } catch { return false; }
  }

  erase(slot: number) { try { localStorage.removeItem(KEY + slot); } catch { /* nothing to erase then */ } }
}

/** null if it isn't a save this game understands. */
function read(data: { version?: number; story?: Partial<StorySave> } | null): StorySave | null {
  const s = data?.story;
  if (data?.version !== VERSION || !s) return null;
  if (!Array.isArray(s.done) || typeof s.savedAt !== 'number' || typeof s.won !== 'object' || s.won === null) return null;
  if (s.at !== null && (typeof s.at?.mission !== 'string' || typeof s.at.step !== 'string')) return null;
  return s as StorySave;
}
