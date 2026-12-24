// ============================================================
//  The arenas (maps). Sizes, camera limits and what the edge does.
//  `edge` picks the rules (model/arenas), `id` the looks (view/arenas).
//  In every arena you fight at the same height: RING.matY.
// ============================================================

/** ropes: they throw you back in. ringOut: touch the grass outside and you lose. */
export type ArenaEdge = 'ropes' | 'ringOut';

export interface ArenaDef {
  id: string;
  name: string;
  /** One line about it, on the arena select screen. */
  hint: string;
  edge: ArenaEdge;
  half: number;          // the edge (ropes / end of the platform) is at ±half (world units ≈ metres)
  inner: number;         // ropes: how far fighters can walk. ringOut: how far out a teleport or a cutscene may put you
  flyOut: number;        // how far past the edge you can be in the air (0 = not at all)
  cameraMaxDist: number; // furthest zoom (fighters on opposite sides)
  cameraRadius: number;  // keep the camera this close to the centre (in front of the crowd)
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
] as const satisfies readonly ArenaDef[];

export type ArenaId = (typeof ARENAS)[number]['id'];
