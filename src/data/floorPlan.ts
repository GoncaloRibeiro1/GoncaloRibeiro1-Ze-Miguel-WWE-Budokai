// ============================================================
//  How an indoor arena is described: rooms, walls and furniture,
//  in metres. +x = right and +z = down on the drawn plan.
//  The model collides with it and the view draws it, from the
//  same numbers. Heights are measured from the main floor (0 =
//  RING.matY in the world).
// ============================================================

export interface Rect { x0: number; x1: number; z0: number; z1: number }

export type FloorKind = 'darkWood' | 'wood' | 'marble' | 'tile' | 'stairs' | 'step' | 'grass' | 'paving';

/** A piece of floor. `rise`: it climbs along that axis, from `level` at the low end of the axis to `to` at the high end. */
export interface FloorDef extends Rect {
  kind: FloorKind;
  level: number;
  rise?: { axis: 'x' | 'z'; to: number };
}

/** open: just a doorway. closed / locked / front: a shut door, as solid as the wall (locked: with a padlock on it). */
export interface DoorDef { at: number; width: number; kind: 'open' | 'closed' | 'locked' | 'front' }

/** A wall along one axis: at `at` on the other one, `from`..`to` along its own. */
export interface WallDef {
  along: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  /** Garden walls: how high they look (nobody gets over them all the same). Default: up to the ceiling. */
  height?: number;
  doors?: readonly DoorDef[];
  /** Centres of the windows, along the wall. */
  windows?: readonly number[];
  /** Pictures: where along the wall, and which side of it (+1 = towards +x / +z). */
  pictures?: readonly { at: number; side: 1 | -1 }[];
}

/** Which way its front looks on the plan: n = up, s = down, e = right, w = left. */
export type Facing = 'n' | 's' | 'e' | 'w';

export type FurnitureKind =
  | 'sofa' | 'chessTable' | 'dresser' | 'diningTable' | 'chair' | 'shelf' | 'tv' | 'rifle' | 'rug'
  | 'counter' | 'sinkCounter' | 'hobCounter' | 'toilet' | 'basin' | 'railing' | 'stairwell' | 'doormat' | 'lamp'
  | 'snookerTable' | 'tableFootball' | 'tvPs2' | 'hockeyStick' | 'glassTable' | 'sideTable'
  // outdoors
  | 'gate' | 'pillar' | 'flowerPot' | 'tree' | 'bush' | 'gardenRail' | 'annex' | 'vines' | 'lounger' | 'estateCar';

export interface FurnitureDef {
  kind: FurnitureKind;
  x: number; z: number;   // its middle
  w: number; d: number;   // size along x and z, however it is turned
  h: number;              // what you can stand on (or bump into)
  facing: Facing;
  /** Hanging or lying flat: drawn, but nobody bumps into it. */
  ghost?: boolean;
}

/** The legs of the snooker table (their middles, seen from the middle of a table of w × d): what a ball under it bumps into. */
export const snookerLegs = (w: number, d: number) => [-1, 1].flatMap((s) => [-1, 0, 1].map((k) => ({ x: s * (w / 2 - 0.16), z: k * (d / 2 - 0.2) })));

/** A ceiling, at `y0` on its x0 side and `y1` on its x1 side. */
export interface CeilingDef extends Rect { y0: number; y1: number }

export interface FloorPlan {
  floors: readonly FloorDef[];
  walls: readonly WallDef[];
  ceilings: readonly CeilingDef[];
  furniture: readonly FurnitureDef[];
}

export const WALL_THICKNESS = 0.2;
export const DOOR_HEIGHT = 2.35;

export const within = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** Height of a floor at a spot on it. */
export function levelAt(f: FloorDef, x: number, z: number) {
  if (!f.rise) return f.level;
  const k = f.rise.axis === 'x' ? (x - f.x0) / (f.x1 - f.x0) : (z - f.z0) / (f.z1 - f.z0);
  return f.level + (f.rise.to - f.level) * k;
}

/** The highest floor at a spot, or null outside the house. */
export function groundAt(plan: FloorPlan, x: number, z: number): number | null {
  let y: number | null = null;
  for (const f of plan.floors) if (within(f, x, z)) y = Math.max(y ?? -Infinity, levelAt(f, x, z));
  return y;
}
