// ============================================================
//  The arenas (maps). Sizes, camera limits and what the edge does.
//  `edge` picks the rules (model/arenas), `id` the looks (view/arenas).
//  In every arena you fight at the same height, RING.matY (give or take a step indoors).
// ============================================================

import type { FloorPlan } from './floorPlan';
import { BASEMENT } from './basement';
import { GARDEN } from './garden';
import { HOUSE } from './house';

/** ropes: they throw you back in. ringOut: touch the grass outside and you lose. walls: a building, see `plan`. */
export type ArenaEdge = 'ropes' | 'ringOut' | 'walls';

export interface ArenaDef {
  id: string;
  name: string;
  /** One line about it, on the arena select screen. */
  hint: string;
  edge: ArenaEdge;
  half: number;          // the edge (ropes / end of the platform) is at ±half (world units ≈ metres). walls: the open floor in the middle
  inner: number;         // ropes: how far fighters can walk. ringOut: how far out a teleport or a cutscene may put you
  flyOut: number;        // how far past the edge you can be in the air (0 = not at all)
  cameraMaxDist: number; // furthest zoom (fighters on opposite sides)
  cameraRadius: number;  // keep the camera this close to the centre (in front of the crowd)
  /** walls: the rooms, and all that is in them. */
  plan?: FloorPlan;
  /** Arena select: what the camera goes round, how far out and how high (default: the centre, cameraRadius, 6.5 up). */
  preview?: { x: number; z: number; radius: number; height: number };
}

export const ARENAS = [
  {
    id: 'ring', name: 'Wrestling Arena', hint: 'The ropes throw you back into the ring.',
    edge: 'ropes', half: 5, inner: 4.55, flyOut: 0, cameraMaxDist: 11.5, cameraRadius: 13,
  },
  {
    id: 'tournament', name: 'Torneio de Artes Marciais', hint: 'Ring out! Whoever touches the grass loses.',
    edge: 'ringOut', half: 8, inner: 7.7, flyOut: 2.5, cameraMaxDist: 18, cameraRadius: 18.5,
  },
  {
    id: 'house', name: 'Casa, Piso 0', hint: 'Walls, doors and furniture. You can jump on the table!',
    edge: 'walls', half: 2.4, inner: 2.4, flyOut: 0, cameraMaxDist: 18, cameraRadius: 100, // the walls in the way fade out instead
    plan: HOUSE, preview: { x: 2, z: -1.6, radius: 16, height: 19 },
  },
  {
    id: 'basement', name: 'Casa, Cave', hint: 'Snooker, matraquilhos and the PS2. You can jump on the tables!',
    edge: 'walls', half: 2, inner: 2, flyOut: 0, cameraMaxDist: 18, cameraRadius: 100,
    plan: BASEMENT, preview: { x: -2.2, z: 1.6, radius: 13.5, height: 18 },
  },
  {
    id: 'garden', name: 'Casa, Jardim', hint: 'Grass, the terrace and a parked car. Nobody gets over the walls.',
    edge: 'walls', half: 2.8, inner: 2.8, flyOut: 0, cameraMaxDist: 18, cameraRadius: 100,
    plan: GARDEN, preview: { x: 2, z: -3, radius: 19, height: 13 },
  },
] as const satisfies readonly ArenaDef[];

export type ArenaId = (typeof ARENAS)[number]['id'];

/** An arena as the story finds it: people live there, so no door has a padlock on it. */
export function storyArena(id: ArenaId): ArenaDef {
  const arena: ArenaDef = ARENAS.find((a) => a.id === id)!;
  if (!arena.plan) return arena;
  const walls = arena.plan.walls.map((w) => ({ ...w, doors: w.doors?.map((d) => (d.kind === 'locked' ? { ...d, kind: 'closed' as const } : d)) }));
  return { ...arena, plan: { ...arena.plan, walls } };
}
