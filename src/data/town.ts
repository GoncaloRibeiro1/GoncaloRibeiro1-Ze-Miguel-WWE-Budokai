import type { BuildingKind } from './townBuildings';

// ============================================================
//  The way to school, traced from art/caminho_casa_escola. Points are
//  pixels of that map; `toWorld` turns them into metres, turned so
//  that the street at the house's gate is the one in the garden
//  (data/garden.ts): along x, with the garden on its right.
//  No street names and no real shop names on purpose: the site is public.
// ============================================================

type Px = readonly [number, number];

const SCALE = 0.72;                                   // metres per pixel
const ANCHOR: Px = [183, 330], AT = { x: 4, z: -21.8 }; // the middle of the street in front of the house, on the map and in the world
const DIR = { x: -49 / 165.42, y: -158 / 165.42 };      // which way the street goes there

export function toWorld([px, py]: Px) {
  const dx = (px - ANCHOR[0]) * SCALE, dy = (py - ANCHOR[1]) * SCALE;
  return { x: AT.x + dx * DIR.x + dy * DIR.y, z: AT.z - dx * DIR.y + dy * DIR.x };
}
const straight = (k: number): Px => [ANCHOR[0] + DIR.x * k, ANCHOR[1] + DIR.y * k];

export interface RoadDef {
  id: string;
  points: readonly Px[];
  /** From the middle to the kerb, and how wide each pavement is. */
  half: number;
  walk: number;
  /** From the middle to where cars drive. */
  lane: number;
  /** Down the middle: half its width, and what grows on it. */
  median?: { half: number; kind: 'hedge' | 'trees' };
  /** Where cars park along both kerbs: from and to, metres from its start (to < 0: from its end). */
  parking?: readonly [number, number];
  /** It gets wider and narrower: how it is that many metres from its start, and in between it changes little by little. */
  widths?: readonly { at: number; half: number; walk: number; lane: number }[];
  /** Stretches (metres) in cobblestones, and with yellow lines along the kerbs. */
  cobbles?: readonly [number, number];
  yellow?: readonly [number, number];
  oneWay?: boolean;
  /** A side street: roadworks this many metres from its start. */
  closed?: number;
  /** What there is on each side, over and over. */
  left: readonly BuildingKind[];
  right: readonly BuildingKind[];
  edge: 'wall' | 'stone' | 'hedge';
  trees?: number; // metres between the ones on the pavement
}

export interface RoundaboutDef { id: string; at: Px; outer: number; island: number; middle: 'park' | 'trees' | 'fountain' | 'shrubs' }

/** In the order they're driven through, one between each road of the way and the next. */
export const ROUNDABOUTS: readonly RoundaboutDef[] = [
  { id: 'big', at: [150, 77], outer: 29, island: 19, middle: 'park' },
  { id: 'grove', at: [325, 92], outer: 18, island: 9, middle: 'trees' },
  { id: 'fountain', at: [518, 538], outer: 16.5, island: 7.5, middle: 'fountain' },
  { id: 'square', at: [605, 740], outer: 15.5, island: 6.5, middle: 'shrubs' },
];

/** The way to school. */
export const ROUTE: readonly RoadDef[] = [
  { id: 'home', points: [straight(-150), straight(-60), straight(0), straight(22), straight(45), [161, 250], [158, 215], [156, 165], [153, 125], [150, 77]],
    half: 4.4, walk: 2.3, lane: 2.1, left: ['house', 'houseCream', 'flats', 'house'], right: ['house', 'houseCream', 'house', 'redFlats', 'flats', 'tower'], edge: 'wall', trees: 23 },
  { id: 'climb', points: [[150, 77], [200, 72], [250, 84], [290, 92], [325, 92]],
    half: 5, walk: 2.6, lane: 2.4, left: [], right: ['flats', 'houseCream', 'house'], edge: 'hedge', trees: 13 },
  { id: 'avenue', points: [[325, 92], [345, 125], [370, 175], [398, 232], [427, 302], [455, 375], [482, 445], [507, 510], [518, 538]],
    half: 9.6, walk: 3, lane: 4, median: { half: 0.8, kind: 'hedge' }, parking: [34, -34],
    left: ['house', 'flats', 'houseCream', 'glass', 'house'], right: ['brick', 'shop', 'houseCream', 'house', 'house', 'flats', 'house'], edge: 'stone', trees: 19 },
  { id: 'shops', points: [[518, 538], [540, 590], [562, 645], [585, 700], [605, 740]],
    half: 9, walk: 3.2, lane: 3.8, median: { half: 0.8, kind: 'trees' }, parking: [34, -34],
    left: ['glass', 'shop', 'brick', 'glass'], right: ['brick', 'shop', 'flats', 'brick', 'shop'], edge: 'stone' },
  { id: 'school', points: [[605, 740], [640, 712], [680, 672], [715, 640], [760, 607], [805, 580], [850, 550], [885, 531], [940, 497], [1010, 478], [1090, 470]],
    // cobblestones off the square, then one narrow lane between the stone houses and the pink building; it opens up at the crossing
    half: 5.2, walk: 2.5, lane: 0, oneWay: true, cobbles: [0, 36], yellow: [39, 98], parking: [132, 222],
    widths: [{ at: 0, half: 4.2, walk: 2.4, lane: 1 }, { at: 22, half: 3.2, walk: 2.2, lane: 0 }, { at: 38, half: 2.1, walk: 1.6, lane: 0 }, { at: 98, half: 2.1, walk: 1.6, lane: 0 }, { at: 112, half: 5.2, walk: 2.5, lane: 0 }, { at: 226, half: 5.2, walk: 2.5, lane: 0.3 }, { at: 244, half: 5.2, walk: 2.5, lane: 2.6 }],
    left: ['stone', 'stone', 'stone', 'house'], right: ['pink', 'pink', 'house', 'houseCream'], edge: 'wall', trees: 17 },
];

const side = (id: string, points: readonly Px[], closed: number, half = 4): RoadDef =>
  ({ id, points, half, walk: 2.2, lane: 0, closed, left: ['house', 'houseCream', 'flats'], right: ['houseCream', 'house', 'brick'], edge: 'wall' });

/** The streets it goes past. Closed: roadworks everywhere today. */
export const SIDE_ROADS: readonly RoadDef[] = [
  side('s1', [[159.5, 240], [205, 228], [250, 214]], 13),
  side('s2', [[150, 77], [95, 30], [50, -10]], 40),
  side('s3', [[150, 77], [105, 130], [50, 205]], 40),
  side('s4', [[150, 77], [149, 10], [147, -50]], 40),
  side('s5', [[325, 92], [312, 45], [296, -15]], 29),
  side('s6', [[325, 92], [380, 100], [450, 78]], 29),
  side('s7', [[368, 171], [430, 148], [510, 120]], 21),
  side('s8', [[412, 266], [460, 245], [540, 210]], 21),
  side('s9', [[440, 336], [390, 362], [310, 408]], 21),
  side('s10', [[518, 538], [580, 520], [660, 487]], 27, 5),
  side('s11', [[518, 538], [478, 552], [440, 605]], 27),
  side('s12', [[605, 740], [550, 752], [470, 770]], 26, 4.6),
  { ...side('s13', [[605, 740], [660, 758], [740, 775], [800, 790]], 135, 4.6), lane: 2.2 }, // open: the cars that come the other way start here
  side('s14', [[722, 634], [755, 672], [800, 705]], 14, 3.4),
];

/** The hill: the road climbs from the first roundabout to the second, and goes down along the avenue. Metres. */
export const HILL = {
  top: 'grove', height: 7, flat: 21, // how high, and how far round the top it is flat
  reach: 97,                         // where it ends on every side…
  slow: { towards: 'fountain', reach: 298 }, // …but this way it goes down slowly
};

/** The school's gate, on the right. */
export const SCHOOL_GATE: Px = [885, 531];
/** The wood between the first two roundabouts. */
export const WOOD: readonly [Px, Px] = [[205, -10], [312, 74]];
/** Landmarks from the photos: beside which road, how far along it (0..1), and on which side. */
export const LANDMARKS: readonly { kind: 'fireStation' | 'mural' | 'corner' | 'roundSite'; road: string; along: number; side: 1 | -1 }[] = [
  { kind: 'mural', road: 'shops', along: 0.2, side: 1 },
  { kind: 'fireStation', road: 'shops', along: 0.42, side: 1 },
  { kind: 'corner', road: 'school', along: 0.065, side: -1 },
  { kind: 'roundSite', road: 'school', along: 0.44, side: -1 },
];
