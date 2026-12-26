import type { FloorPlan } from './floorPlan';

// ============================================================
//  The garden, from the photos in art/planta_casa/jardim. Written in
//  the coordinates of the ground floor (data/house.ts): its front door
//  opens onto the porch here. The street is up (-z), the back of the
//  garden down, the house on the right.
//  The arena's (0, 0) is the middle of the grass, though, because
//  fights start there: ORIGIN is where the house's (0, 0) is, then.
// ============================================================

export const ORIGIN = { x: 8, z: 1 };

/** Where the family's car is parked and how it gets out, in the arena's coordinates. Its nose points at the street (-z). */
export const DRIVEWAY = { car: { x: -2.6, z: -6.6 }, gate: { x: 1.3, z: -15, width: 4 }, passengerDoor: [-1.6, -7.1] } as const;

/** Outside walls without a height are the house itself: only what bodies bump into, drawn by view/arenas/GardenArenaView.ts. */
const AT_THE_HOUSE: FloorPlan = {
  floors: [
    { kind: 'grass', level: 0, x0: -12.5, x1: -3, z0: -16, z1: 9.9 },
    { kind: 'grass', level: 0, x0: -3, x1: 7.2, z0: -16, z1: -13.1 },         // the strip in front of the house
    { kind: 'paving', level: 0, x0: -3, x1: -0.56, z0: -13.1, z1: -7.54 },    // porch
    { kind: 'paving', level: 0.15, x0: -4.8, x1: -3, z0: -4, z1: 9.9 },       // terrace along the house
    { kind: 'paving', level: 0, x0: -12.5, x1: -3, z0: 9.9, z1: 14 },         // patio at the back
  ],
  walls: [
    { along: 'x', at: -16, from: -12.5, to: 7.2, height: 1.25, doors: [{ at: -6.7, width: 4, kind: 'open' }, { at: -3.7, width: 1.2, kind: 'open' }] }, // the gates are furniture
    { along: 'z', at: -12.5, from: -16, to: 14, height: 1.4 },
    { along: 'x', at: 14, from: -12.5, to: -3, height: 2.3 },
    { along: 'z', at: 7.2, from: -16, to: -13.1, height: 1.25 },
    // the house
    { along: 'x', at: -13.1, from: -0.56, to: 7.2 },
    { along: 'z', at: -0.56, from: -13.1, to: -7.54, doors: [{ at: -10.3, width: 1.5, kind: 'front' }] },
    { along: 'x', at: -7.54, from: -3, to: -0.56 },
    { along: 'z', at: -3, from: -7.54, to: 14 },
  ],
  ceilings: [{ x0: -3, x1: -0.56, z0: -13.1, z1: -7.54, y0: 2.9, y1: 2.9 }],
  furniture: [
    { kind: 'gate', x: -3.7, z: -16, w: 1.2, d: 0.12, h: 1.25, facing: 'n' },
    { kind: 'gate', x: -6.7, z: -16, w: 4, d: 0.12, h: 1.25, facing: 'n' },
    { kind: 'pillar', x: -2.8, z: -12.9, w: 0.4, d: 0.4, h: 2.9, facing: 'n' },
    { kind: 'flowerPot', x: -2.45, z: -8.05, w: 0.66, d: 0.66, h: 0.7, facing: 'n' },
    { kind: 'flowerPot', x: -1.6, z: -8, w: 0.6, d: 0.6, h: 0.62, facing: 'n' },
    { kind: 'estateCar', x: -10.6, z: -7.6, w: 2, d: 5, h: 1.75, facing: 'n' },
    { kind: 'tree', x: 1.9, z: -14.6, w: 0.3, d: 0.3, h: 3.4, facing: 'n' },
    { kind: 'tree', x: -11.4, z: 1.2, w: 0.34, d: 0.34, h: 4.2, facing: 'n' },
    { kind: 'bush', x: -11.8, z: -13.6, w: 1, d: 2.4, h: 1.2, facing: 'e' },
    { kind: 'bush', x: -11.7, z: 7.6, w: 1.1, d: 1.8, h: 1.1, facing: 'e' },
    { kind: 'gardenRail', x: -4.75, z: 5, w: 0.1, d: 6, h: 0.95, facing: 'w' },
    { kind: 'annex', x: -7.6, z: 13.1, w: 4, d: 1.6, h: 2.7, facing: 'n' },
    { kind: 'vines', x: -11.05, z: 13.7, w: 2.7, d: 0.4, h: 2.4, facing: 'n' },
    { kind: 'lounger', x: -4.3, z: 12.6, w: 0.7, d: 1.6, h: 0.4, facing: 'n' },
    { kind: 'lounger', x: -3.9, z: 10.9, w: 0.7, d: 1.6, h: 0.4, facing: 'n' },
  ],
};

const { x: DX, z: DZ } = ORIGIN;
const moved = <T extends { x0: number; x1: number; z0: number; z1: number }>(r: T): T => ({ ...r, x0: r.x0 + DX, x1: r.x1 + DX, z0: r.z0 + DZ, z1: r.z1 + DZ });

export const GARDEN: FloorPlan = {
  floors: AT_THE_HOUSE.floors.map(moved),
  ceilings: AT_THE_HOUSE.ceilings.map(moved),
  walls: AT_THE_HOUSE.walls.map((w) => {
    const across = w.along === 'x' ? DZ : DX, along = w.along === 'x' ? DX : DZ;
    return { ...w, at: w.at + across, from: w.from + along, to: w.to + along, doors: w.doors?.map((d) => ({ ...d, at: d.at + along })) };
  }),
  furniture: AT_THE_HOUSE.furniture.map((f) => ({ ...f, x: f.x + DX, z: f.z + DZ })),
};
