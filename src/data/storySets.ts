import type { ArenaId } from './arenas';
import { CHASE } from './drive';
import { DRIVEWAY } from './garden';
import type { CastId, ShotId } from './story';

// ============================================================
//  The sets of the story's cutscenes that take place in a room of
//  the house: who is where, and what each camera shot shows.
//  Drawn by view/story/RoomStage.ts. Metres, on the arena's floor plan;
//  heights are above its main floor.
// ============================================================

export type SetId = 'stairs' | 'dinner' | 'frontDoor' | 'car';
type Spot = readonly [x: number, z: number];
type Point = readonly [x: number, y: number, z: number];

export interface Placed {
  who: CastId;
  at: Spot;
  /** Unit vector: where they look. */
  dir: Spot;
  sits?: boolean;
  /** Not to be seen until they first walk. */
  offstage?: boolean;
  wears?: Outfit;
}

/** What someone has on besides the usual. */
export interface Outfit { pants?: string; schoolbag?: boolean }

export interface Framing { pos: Point; look: Point; fov: number }

export interface SetDef {
  arena: ArenaId;
  cast: readonly Placed[];
  shots: Partial<Record<ShotId, Framing>>;
  /** The family's car is there (view/story/StageCar.ts), where the garden's plan has it. */
  car?: boolean;
  /** What is on the dining table. */
  laid?: readonly TableItem[];
}

/** The brown trousers. */
export const FOR_SCHOOL: Outfit = { pants: '#7a4a22', schoolbag: true };

/** What gets carried to the table, and what is on it in the end. */
export type TableItem = 'plates' | 'glasses' | 'cutlery' | 'jug' | 'bread' | 'dinner';

/** Who sits where: the chairs of the dining table in data/house.ts. */
export const SEATS: readonly (Placed & { sits: true })[] = [
  { who: 'zeaugusto', at: [-0.6, 2.98], dir: [0, 1], sits: true },
  { who: 'natalia', at: [-1.5, 3.9], dir: [1, 0], sits: true },
  { who: 'pedro', at: [-1.5, 5.15], dir: [1, 0], sits: true },
  { who: 'ze', at: [0.3, 3.9], dir: [-1, 0], sits: true },
  { who: 'joao', at: [0.3, 5.15], dir: [-1, 0], sits: true },
];

const { car: PARKED } = DRIVEWAY;
const CAR_CAMERA = { pos: [PARKED.x, CHASE.height, PARKED.z + CHASE.back], look: [PARKED.x, CHASE.look, PARKED.z - CHASE.ahead] } as const;

export const SETS: Record<SetId, SetDef> = {
  /** The basement: the open floor between the sofa and the stairs up. */
  stairs: {
    arena: 'basement',
    cast: [
      { who: 'natalia', at: [1, -4.1], dir: [0, 1], offstage: true },
      { who: 'ze', at: [-0.35, 0.35], dir: [1, 0] },
      { who: 'joao', at: [1.3, 0.55], dir: [-1, 0] },
      { who: 'pedro', at: [-1.35, -0.45], dir: [1, 0] },
    ],
    shots: {
      wide: { pos: [-0.3, 2.1, 5.1], look: [0, 0.95, -0.6], fov: 42 },
      stairs: { pos: [0.25, 1.95, 2.9], look: [0.85, 1.05, -2], fov: 34 },
      ze: { pos: [0.75, 1.65, -1.5], look: [-0.35, 1.2, 0.35], fov: 42 },
    },
  },
  dinner: {
    arena: 'house',
    cast: SEATS,
    laid: ['plates', 'glasses', 'cutlery', 'jug', 'bread', 'dinner'],
    shots: {
      wide: { pos: [-0.6, 2.25, 8.3], look: [-0.6, 0.95, 4], fov: 40 },
      ze: { pos: [-1.05, 1.65, 3.95], look: [0.3, 1.2, 3.9], fov: 54 },
      natalia: { pos: [-0.05, 1.65, 3.95], look: [-1.5, 1.3, 3.9], fov: 54 },
      zeaugusto: { pos: [-0.5, 1.65, 5.3], look: [-0.6, 1.3, 2.98], fov: 42 },
    },
  },
  /** The entrance hall, the morning after. */
  frontDoor: {
    arena: 'house',
    cast: [
      { who: 'ze', at: [1.1, -10.3], dir: [0, 1], wears: FOR_SCHOOL },
      { who: 'natalia', at: [1.75, -11.7], dir: [-1, 0] },
      { who: 'zeaugusto', at: [2.3, -10.65], dir: [-1, 0] },
    ],
    shots: {
      wide: { pos: [1.9, 1.9, -7.2], look: [0.6, 0.95, -10.4], fov: 52 },
      trousers: { pos: [1.1, 0.7, -8.4], look: [1.1, 0.32, -10.3], fov: 42 },
      ze: { pos: [1.1, 1.45, -8.3], look: [1.1, 1.25, -10.3], fov: 40 },
      door: { pos: [3.1, 1.7, -8.4], look: [-0.3, 1, -10.4], fov: 42 },
    },
  },
  /** The family's car, in the garden: in they get, and the gate opens. The garden has its own (0, 0), see data/garden.ts.
   *  The last shot (gate) is where the camera is when the driving starts. */
  car: {
    arena: 'garden', car: true,
    cast: [
      { who: 'ze', at: [-0.4, -6.7], dir: [-1, 0], wears: FOR_SCHOOL },
      { who: 'natalia', at: [5.6, -8.6], dir: [-1, 0] },
      { who: 'zeaugusto', at: [5.9, -9.9], dir: [-1, 0], offstage: true },
    ],
    shots: {
      wide: { pos: [2.6, 2.7, -14.7], look: [-1.3, 0.85, -7.2], fov: 42 },
      ze: { pos: [-0.35, 1.55, -9.3], look: [-0.45, 1.15, -6.7], fov: 42 },
      natalia: { pos: [2.6, 1.6, -8.9], look: [5.6, 1.35, -8.6], fov: 42 },
      zeaugusto: { pos: [-2.5, 1.75, -11.5], look: [-2.62, 1.3, -6.9], fov: 26 },
      gate: { pos: CAR_CAMERA.pos, look: CAR_CAMERA.look, fov: CHASE.fov },
    },
  },
};
