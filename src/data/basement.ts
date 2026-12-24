import type { FloorPlan, FurnitureDef } from './floorPlan';

// ============================================================
//  The house, basement. Traced from art/planta_casa/planta_cave.jpeg
//  at 65 px per metre: x = (px - 560) / 65, z = (py - 385) / 65.
//  (0, 0) is the open floor between the sofa corner, the door and
//  the snooker table: fights start there.
// ============================================================

const CEILING = 3.5;
const STAIRS_TOP = 1; // as far as they go: the dark opening is drawn from here up

const shelf = (x: number, z: number, w: number, d: number, facing: FurnitureDef['facing']): FurnitureDef => ({ kind: 'shelf', x, z, w, d, h: 2.2, facing });

export const BASEMENT: FloorPlan = {
  floors: [
    { kind: 'tile', level: 0, x0: -7.4, x1: -2.1, z0: -5.4, z1: 1.72 },  // table football, sofa and TV
    { kind: 'tile', level: 0, x0: -2.1, x1: 2.9, z0: -1.9, z1: 8 },      // snooker
    { kind: 'tile', level: 0, x0: 0.35, x1: 1.65, z0: -2.2, z1: -1.8 },    // doorway
    { kind: 'stairs', level: STAIRS_TOP, rise: { axis: 'z', to: 0 }, x0: 0.35, x1: 1.65, z0: -4.3, z1: -2.1 }, // up to the kitchen
  ],

  walls: [
    { along: 'z', at: -7.4, from: -5.4, to: 1.72 },
    { along: 'x', at: -5.4, from: -7.4, to: -2.1 },
    { along: 'z', at: -2.1, from: -5.4, to: -1.9 },
    { along: 'x', at: -1.9, from: -2.1, to: 2.9, doors: [{ at: 1, width: 1.1, kind: 'open' }] },
    { along: 'z', at: 2.9, from: -1.9, to: 8 },
    { along: 'x', at: 8, from: -2.1, to: 2.9 },
    { along: 'z', at: -2.1, from: 1.72, to: 8 },
    { along: 'x', at: 1.72, from: -7.4, to: -2.1 },
    // both sides of the stairs
    { along: 'z', at: 0.35, from: -4.5, to: -1.9 },
    { along: 'z', at: 1.65, from: -4.5, to: -1.9 },
  ],

  ceilings: [
    { x0: -7.4, x1: -2.1, z0: -5.4, z1: 1.72, y0: CEILING, y1: CEILING },
    { x0: -2.1, x1: 2.9, z0: -1.9, z1: 8, y0: CEILING, y1: CEILING },
    { x0: 0.35, x1: 1.65, z0: -4.5, z1: -1.9, y0: CEILING, y1: CEILING },
  ],

  furniture: [
    // shelves on three sides. Each one a little wider or narrower: the width decides which books are in it
    shelf(-7.1, -4.43, 0.4, 1.74, 'e'), shelf(-7.1, -2.7, 0.4, 1.7, 'e'), shelf(-7.1, -0.96, 0.4, 1.76, 'e'), shelf(-7.1, 0.77, 0.4, 1.68, 'e'),
    shelf(-6.11, -5.1, 1.54, 0.4, 's'), shelf(-4.55, -5.1, 1.56, 0.4, 's'), shelf(-2.98, -5.1, 1.55, 0.4, 's'),
    shelf(-2.4, -4.15, 0.4, 1.47, 'w'), shelf(-2.4, -2.68, 0.4, 1.45, 'w'),
    { kind: 'tableFootball', x: -4.66, z: -3.05, w: 1.5, d: 0.85, h: 0.9, facing: 's' },
    { kind: 'sofa', x: -4.74, z: -0.9, w: 2.3, d: 0.95, h: 0.45, facing: 's' },
    { kind: 'tvPs2', x: -4.8, z: 1.39, w: 1.9, d: 0.46, h: 0.55, facing: 'n' },
    // glass in the corner, almost up to the door. Wood by the hockey stick's wall, a third of the way along it from the right on the plan
    { kind: 'glassTable', x: 2.28, z: -1.5, w: 1, d: 0.56, h: 0.65, facing: 's' },
    { kind: 'sideTable', x: 1.10, z: 7.63, w: 1.3, d: 0.5, h: 0.62, facing: 'n' },
    // snooker
    { kind: 'snookerTable', x: 0.4, z: 3.6, w: 1.7, d: 3.6, h: 0.82, facing: 's' },
    { kind: 'lamp', x: 0.4, z: 3.6, w: 0.5, d: 1.9, h: 0, facing: 's', ghost: true },
    { kind: 'hockeyStick', x: -0.6, z: 7.87, w: 1.25, d: 0.06, h: 0, facing: 'n', ghost: true },
    // the rest of the stairs isn't built
    { kind: 'stairwell', x: 1, z: -4.4, w: 1.3, d: 0.2, h: CEILING, facing: 's' },
  ],
};
