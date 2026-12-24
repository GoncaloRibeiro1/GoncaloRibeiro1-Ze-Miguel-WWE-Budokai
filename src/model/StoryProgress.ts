import { MISSIONS, type Mission, type StoryStep } from '../data/story';

// ============================================================
//  How far someone is in the story. Plain data in, plain data
//  out: storing it is persistence/SaveRepository.ts.
// ============================================================

export interface StorySave {
  /** The step to play next. null = everything there is so far has been played. */
  at: { mission: string; step: string } | null;
  /** Missions finished at least once. */
  done: string[];
  /** Fights: won or lost, by step id (the story goes on either way, but may mention it later). */
  won: Record<string, boolean>;
  /** What was decided along the way, by step id. Saves from before there was anything to decide don't have it. */
  chosen?: Record<string, string>;
  savedAt: number; // ms since 1970
}

export interface Outcome { won?: boolean; chosen?: string }
export interface Place { mission: Mission; step: StoryStep; number: number }

const startOf = (m: Mission) => ({ mission: m.id, step: m.steps[0].id });

export const newStory = (now: number): StorySave => ({ at: startOf(MISSIONS[0]), done: [], won: {}, savedAt: now });

/** Where a save is, or null at the end. It survives the story changing: a step that's gone starts its mission
 *  again, and a finished story goes on when there is a new mission. */
export function placeOf(save: StorySave): Place | null {
  const mission = MISSIONS.find((m) => m.id === save.at?.mission) ?? MISSIONS.find((m) => !save.done.includes(m.id));
  if (!mission) return null;
  return { mission, step: mission.steps.find((s) => s.id === save.at?.step) ?? mission.steps[0], number: MISSIONS.indexOf(mission) + 1 };
}

/** The step it was at is finished. `won`: how a fight or a game ended; `chosen`: what was decided in it. */
export function advance(before: StorySave, now: number, { won, chosen }: Outcome = {}): StorySave {
  const place = placeOf(before);
  if (!place) return before;
  const save = chosen === undefined ? before : { ...before, chosen: { ...before.chosen, [place.step.id]: chosen } };
  const { mission, step } = place, next = mission.steps[mission.steps.indexOf(step) + 1];
  const results = won === undefined ? save.won : { ...save.won, [step.id]: won };
  if (next) return { ...save, at: { mission: mission.id, step: next.id }, won: results, savedAt: now };
  const done = save.done.includes(mission.id) ? save.done : [...save.done, mission.id];
  const more = MISSIONS.find((m) => !done.includes(m.id));
  return { ...save, at: more ? startOf(more) : null, done, won: results, savedAt: now };
}

/** Play a mission from its beginning (again). */
export function replay(save: StorySave, mission: string, now: number): StorySave {
  const m = MISSIONS.find((o) => o.id === mission);
  return m ? { ...save, at: startOf(m), savedAt: now } : save;
}
