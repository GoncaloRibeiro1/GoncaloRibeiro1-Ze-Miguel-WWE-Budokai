import { BASEMENT } from './basement';
import { snookerLegs, type FurnitureKind, type Rect } from './floorPlan';

// ============================================================
//  Futebol de Cave: the pitch and every number of its feel.
//  The goals are two tables of the basement (data/basement.ts):
//  move a table there and the goal goes with it.
// ============================================================

/** What someone plays with. */
export type Tool = 'feet' | 'stick';

/** A goal: under a table, through its front. `out`: which way it opens along z. */
export interface GoalDef extends Rect { front: number; out: 1 | -1; h: number; x: number; z: number }

const goal = (kind: FurnitureKind): GoalDef => {
  const t = BASEMENT.furniture.find((f) => f.kind === kind)!, out = t.facing === 's' ? 1 : -1;
  return { x: t.x, z: t.z, x0: t.x - t.w / 2, x1: t.x + t.w / 2, z0: t.z - t.d / 2, z1: t.z + t.d / 2, front: t.z + (out * t.d) / 2, out, h: t.h };
};

const table = BASEMENT.furniture.find((f) => f.kind === 'snookerTable')!;
const LEG = 0.06; // half its width

export const PITCH = {
  /** The snooker table: players go round it, the ball goes under it and only hits its legs. */
  table: { x: table.x, z: table.z, x0: table.x - table.w / 2, x1: table.x + table.w / 2, z0: table.z - table.d / 2, z1: table.z + table.d / 2 },
  legs: snookerLegs(table.w, table.d).map(({ x, z }): Rect => ({ x0: table.x + x - LEG, x1: table.x + x + LEG, z0: table.z + z - LEG, z1: table.z + z + LEG })),
  plan: BASEMENT,
  /** The one each player defends: the first one's is the wooden table, the second one's the glass one. */
  goals: [goal('sideTable'), goal('glassTable')] as const,
  /** Past this line (towards the sofa and the TV) the ball is out. It runs from z0 to z1; the rest is wall. */
  line: { x: -2.1, z0: -1.8, z1: 1.62 },
  /** Closed for the game: the way up the stairs, for everyone… */
  door: { x0: 0.4, x1: 1.6, z0: -2.4, z1: -1.86 },
  /** …and the sofa's side, for the players. */
  beyond: { x0: -8, x1: -2.55, z0: -6, z1: 2 },
};

export const BALL = {
  radius: 0.13,
  slow: 1.5,          // m/s² it always loses…
  drag: 0.75,         // …and this part of its speed every second
  bounce: 0.68,       // speed kept off a wall
  gravity: 15,
  hop: 0.5,           // …and off the floor
  // under the table nobody could reach it: it never stops there, but rolls on to the nearest side
  rollOut: 1.3, rollOutPull: 3,
};

export const PLAY = {
  chargeTime: 1.0,    // seconds holding the button for the hardest shot; longer changes nothing
  fullPower: 1.2,     // a shot charged all the way is this much faster still
  chargePace: 0.7,    // part of the speed left while charging
  goalsToWin: 3,
  kickoff: 0.8,       // seconds everybody waits before a restart
  outPause: 1.0,      // from "FORA!" to the restart
  goalPause: 2.6,
  bodies: 0.55,       // two players can't be closer than this
  hard: 6.5,          // m/s: faster than this it bounces off you instead of stopping at your feet
  blocked: 0.4,       // speed it keeps when it does
  unstoppable: 0.2,   // chance that a fully charged shot goes past the other player as if they weren't there…
  unstoppableUntil: 3, // …until it's slower than this (m/s) or has hit something
  retake: 0.45,       // seconds before you can touch it again after losing or kicking it
  aimCone: 0.55,      // rad: a kick this close to the goal…
  aimHelp: 0.6,       // …is turned this much of the way to it
};

/** Sliding tackles: allowed once someone is one goal from winning, and only for whoever isn't ahead. */
export const SLIDE = {
  fromGoals: 2,
  speed: 7.5, time: 0.5,       // m/s at the start, seconds until it has stopped
  hits: [0.05, 0.4],           // seconds of it in which it brings someone down
  reach: 0.62,                 // metres between the two
  help: 0.7, helpCone: 0.7, helpDist: 3, // turned this much towards the other one, if they're within this angle (rad) and distance
  getUp: 0.4, missed: 0.35,    // seconds to stand up again; and this much more if it hit nobody
  down: 1.1, thrown: 2.6,      // the other one: seconds on the floor, and how fast they're swept along
  safe: 1.2,                   // …and then can't be brought down again for this long
  poke: 4.2,                   // m/s the ball gets
};

/** Feet run faster and shoot sooner; the stick reaches further and hits harder. */
export const TOOLS: Record<Tool, {
  speed: number; withBall: number;  // m/s
  carry: number;                    // the ball stays this far ahead
  touch: number;                    // how near it must be to stop it
  reach: number;                    // …and to kick it
  windup: number; recover: number;  // seconds
  shot: readonly [number, number];  // m/s: just a tap .. fully charged
  lift: readonly [number, number];  // …and upwards
}> = {
  feet:  { speed: 3.5, withBall: 3.05, carry: 0.42, touch: 0.5, reach: 0.8, windup: 0.1, recover: 0.2, shot: [5.6, 11], lift: [1, 2.3] },
  stick: { speed: 3.25, withBall: 2.65, carry: 0.68, touch: 0.72, reach: 1.05, windup: 0.22, recover: 0.3, shot: [6.6, 13], lift: [0.5, 1.7] },
};

/** The other player, when the computer is it. */
export interface FootballLevel {
  pace: number;                      // part of the full speed it runs at
  reaction: [number, number];        // seconds between two looks at the game
  tackle: number;                    // chance, per look, to go for a ball in reach
  aim: number;                       // rad it can be off by
  range: number;                     // metres from the goal it shoots from
  charge: number;                    // seconds it dares to charge a shot, at most
  full: number;                      // chance that it charges a shot all the way instead
  slide: number;                     // sliding tackles a second, on average, while one is allowed and would get there
}
export type FootballLevelId = 'normal' | 'easy';
export const FOOTBALL_LEVELS: Record<FootballLevelId, FootballLevel> = {
  normal: { pace: 0.93, reaction: [0.23, 0.37], tackle: 0.6, aim: 0.24, range: 5, charge: 0.9, full: 0.3, slide: 4 }, // his goal to attack is the harder one: behind the snooker table
  easy: { pace: 0.72, reaction: [0.45, 0.8], tackle: 0.25, aim: 0.5, range: 3.2, charge: 0.35, full: 0, slide: 0.6 },   // Pedro
};
