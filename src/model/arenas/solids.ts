import { RING } from '../../data/config';
import { groundAt, WALL_THICKNESS, type FloorPlan, type FurnitureDef, type Rect } from '../../data/floorPlan';

/** Something you can't walk through. `top`: its height in the world. */
export interface Solid extends Rect { top: number }

/** Walls and furniture of a building. */
export const solidsOf = (plan: FloorPlan): Solid[] => [...wallSolids(plan), ...furnitureSolids(plan)];

/** How to get something round (`radius`) out of a solid it overlaps: which way and how far. null = it doesn't. */
export function wayOut(s: Rect, x: number, z: number, radius: number): { nx: number; nz: number; by: number } | null {
  const nx = x - Math.min(s.x1, Math.max(s.x0, x)), nz = z - Math.min(s.z1, Math.max(s.z0, z));
  const d = Math.hypot(nx, nz);
  if (d >= radius - 1e-6) return null;
  if (d > 1e-6) return { nx: nx / d, nz: nz / d, by: radius - d };
  // right inside it: through the nearest side
  const sides = [[x - s.x0, -1, 0], [s.x1 - x, 1, 0], [z - s.z0, 0, -1], [s.z1 - z, 0, 1]];
  const [depth, sx, sz] = sides.reduce((a, b) => (b[0] < a[0] ? b : a));
  return { nx: sx, nz: sz, by: depth + radius };
}

/** Every wall, minus its open doorways. */
function wallSolids(plan: FloorPlan): Solid[] {
  const half = WALL_THICKNESS / 2, solids: Solid[] = [];
  for (const w of plan.walls) {
    const gaps = (w.doors ?? []).filter((d) => d.kind === 'open').sort((a, b) => a.at - b.at);
    let start = w.from - half;
    for (const end of [...gaps.map((g) => [g.at - g.width / 2, g.at + g.width / 2]), [w.to + half, 0]]) {
      solids.push(w.along === 'x' ? { x0: start, x1: end[0], z0: w.at - half, z1: w.at + half, top: Infinity }
        : { x0: w.at - half, x1: w.at + half, z0: start, z1: end[0], top: Infinity });
      start = end[1];
    }
  }
  return solids;
}

export const footprint = (f: FurnitureDef): Rect => ({ x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2 });

function furnitureSolids(plan: FloorPlan): Solid[] {
  return plan.furniture.filter((f) => !f.ghost).map((f) => ({
    ...footprint(f),
    top: f.h > 2 ? Infinity : RING.matY + (groundAt(plan, f.x, f.z) ?? 0) + f.h, // shelves reach too close to the ceiling to stand on
  }));
}
