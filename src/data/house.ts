import type { FloorPlan } from './floorPlan';

// ============================================================
//  The house, ground floor. Traced from art/planta_casa/planta_piso0.jpeg
//  at 50 px per metre: x = (px - 290) / 50, z = (py - 722) / 50.
//  (0, 0) is the open floor between the sofas, the corridor and
//  the dining table: fights start there.
// ============================================================

/** The sofa corner lies a palm and a half below the rest. */
const SUNK = -0.33;
const CEILING = 3.5;
const LANDING = 1;

export const HOUSE: FloorPlan = {
  floors: [
    { kind: 'darkWood', level: 0, x0: -0.56, x1: 7, z0: -13.1, z1: -7.54 },    // entrance hall
    { kind: 'stairs', level: 0, rise: { axis: 'x', to: LANDING }, x0: 2.7, x1: 5.2, z0: -13.1, z1: -10.9 },
    { kind: 'darkWood', level: LANDING, x0: 5.2, x1: 7, z0: -13.1, z1: -10.9 }, // half way up: the map ends here
    { kind: 'darkWood', level: 0, x0: 3, x1: 7, z0: -7.54, z1: -5.24 },        // WC
    { kind: 'darkWood', level: 0, x0: 0.7, x1: 3, z0: -7.54, z1: 0.36 },       // corridor
    { kind: 'wood', level: SUNK, x0: -3, x1: 0.7, z0: -7.54, z1: -1.54 },      // sofas and chess
    { kind: 'step', level: SUNK, rise: { axis: 'x', to: 0 }, x0: 0.3, x1: 0.7, z0: -7.54, z1: -1.54 },
    { kind: 'step', level: SUNK, rise: { axis: 'z', to: 0 }, x0: -3, x1: 0.7, z0: -1.94, z1: -1.54 },
    { kind: 'darkWood', level: 0, x0: -3, x1: 0.7, z0: -1.54, z1: 0.36 },
    { kind: 'darkWood', level: 0, x0: -3, x1: 1.76, z0: 0.36, z1: 9.86 },      // dining table
    { kind: 'darkWood', level: 0, x0: 1.76, x1: 6.26, z0: 5.26, z1: 9.86 },    // TV
    { kind: 'marble', level: 0, x0: 1.76, x1: 6.26, z0: 0.36, z1: 5.26 },      // kitchen
  ],

  walls: [
    { along: 'z', at: -3, from: -7.54, to: 9.86, windows: [-4.9, 2.8, 7.4], pictures: [{ at: 5.1, side: 1 }] },
    { along: 'x', at: -7.54, from: -3, to: 7, doors: [{ at: 1.85, width: 1.3, kind: 'open' }, { at: 4.6, width: 1.1, kind: 'open' }], pictures: [{ at: -1.1, side: 1 }] },
    { along: 'z', at: -0.56, from: -13.1, to: -7.54, doors: [{ at: -10.3, width: 1.5, kind: 'front' }] },
    { along: 'x', at: -13.1, from: -0.56, to: 7, pictures: [{ at: 1.1, side: 1 }] },
    { along: 'z', at: 7, from: -13.1, to: -5.24 },
    { along: 'z', at: 3, from: -7.54, to: 0.36, pictures: [{ at: -3.3, side: -1 }] },
    { along: 'x', at: -5.24, from: 3, to: 7 },
    { along: 'x', at: 0.36, from: 1.76, to: 6.26, doors: [{ at: 2.4, width: 1, kind: 'open' }, { at: 4.2, width: 1, kind: 'locked' }] }, // locked: down to the basement
    { along: 'z', at: 1.76, from: 0.36, to: 5.26, pictures: [{ at: 2.9, side: -1 }] },
    { along: 'x', at: 5.26, from: 1.76, to: 6.26, doors: [{ at: 2.4, width: 1, kind: 'open' }] }, // beside the hob: through to the TV sofas
    { along: 'z', at: 6.26, from: 0.36, to: 9.86, windows: [2.1] },
    { along: 'x', at: 9.86, from: -3, to: 6.26, windows: [-0.6], pictures: [{ at: 3.1, side: -1 }] },
  ],

  ceilings: [
    { x0: -0.56, x1: 7, z0: -13.1, z1: -7.54, y0: CEILING, y1: CEILING },
    { x0: 3, x1: 7, z0: -7.54, z1: -5.24, y0: 3.4, y1: 2.25 }, // WC, under the stairs: lower on the right
    { x0: -3, x1: 3, z0: -7.54, z1: 0.36, y0: CEILING, y1: CEILING },
    { x0: -3, x1: 6.26, z0: 0.36, z1: 9.86, y0: CEILING, y1: CEILING },
  ],

  furniture: [
    // sofas round the chess table
    { kind: 'chessTable', x: -1.06, z: -4.88, w: 1, d: 1, h: 0.45, facing: 'n' },
    { kind: 'sofa', x: -1.03, z: -6.15, w: 1.05, d: 0.95, h: 0.45, facing: 's' },
    { kind: 'sofa', x: -2.35, z: -4.8, w: 0.95, d: 1.7, h: 0.45, facing: 'e' },
    { kind: 'sofa', x: -1, z: -3.55, w: 1.05, d: 0.95, h: 0.45, facing: 'n' },
    { kind: 'dresser', x: -1.08, z: -2.21, w: 2.2, d: 0.5, h: 0.9, facing: 'n' },
    // corridor
    { kind: 'dresser', x: 2.65, z: -3.3, w: 0.5, d: 2.4, h: 0.9, facing: 'w' },
    // dining table for 8
    { kind: 'diningTable', x: -0.6, z: 5.15, w: 1.4, d: 4, h: 0.76, facing: 'n' },
    { kind: 'chair', x: -0.6, z: 2.98, w: 0.46, d: 0.46, h: 0.47, facing: 's' },
    { kind: 'chair', x: -0.6, z: 7.32, w: 0.46, d: 0.46, h: 0.47, facing: 'n' },
    ...[3.9, 5.15, 6.4].flatMap((z) => [
      { kind: 'chair', x: -1.5, z, w: 0.46, d: 0.46, h: 0.47, facing: 'e' } as const,
      { kind: 'chair', x: 0.3, z, w: 0.46, d: 0.46, h: 0.47, facing: 'w' } as const,
    ]),
    { kind: 'lamp', x: -0.6, z: 5.15, w: 0.5, d: 1.6, h: 0, facing: 'n', ghost: true },
    // TV corner
    { kind: 'shelf', x: 5.1, z: 5.56, w: 1.3, d: 0.4, h: 2.2, facing: 's' },
    { kind: 'shelf', x: 5.96, z: 6.28, w: 0.4, d: 1.84, h: 2.2, facing: 'w' },
    { kind: 'tv', x: 5.93, z: 7.95, w: 0.46, d: 1.4, h: 0.55, facing: 'w' },
    { kind: 'rifle', x: 6.13, z: 9.24, w: 0.06, d: 1.05, h: 0, facing: 'w', ghost: true },
    { kind: 'rug', x: 4.85, z: 7.2, w: 1.5, d: 2.5, h: 0, facing: 'n', ghost: true },
    { kind: 'sofa', x: 3.65, z: 6.6, w: 0.95, d: 2.3, h: 0.45, facing: 'e' },
    { kind: 'sofa', x: 4.75, z: 9.2, w: 1.05, d: 0.95, h: 0.45, facing: 'n' },
    { kind: 'dresser', x: 3.1, z: 9.5, w: 1.4, d: 0.5, h: 0.9, facing: 'n' },
    // kitchen: the counter goes round in a U
    { kind: 'sinkCounter', x: 5.81, z: 2.81, w: 0.7, d: 4.7, h: 0.9, facing: 'w' },
    { kind: 'hobCounter', x: 4.23, z: 4.81, w: 2.46, d: 0.7, h: 0.9, facing: 'n' },
    { kind: 'counter', x: 3.4, z: 3.44, w: 0.8, d: 2.04, h: 0.9, facing: 'e' },
    // WC
    { kind: 'toilet', x: 6.52, z: -6.45, w: 0.7, d: 0.46, h: 0.42, facing: 'w' },
    { kind: 'basin', x: 4.4, z: -5.56, w: 0.95, d: 0.44, h: 0.85, facing: 'n' },
    // entrance hall. The stairs have a closed side, and the second flight isn't built
    { kind: 'doormat', x: 0.1, z: -10.3, w: 0.7, d: 1.3, h: 0, facing: 'e', ghost: true },
    { kind: 'railing', x: 3.95, z: -10.9, w: 2.5, d: 0.14, h: 2.05, facing: 's' },
    { kind: 'stairwell', x: 6.1, z: -9.22, w: 1.8, d: 3.36, h: CEILING, facing: 'n' },
  ],
};
