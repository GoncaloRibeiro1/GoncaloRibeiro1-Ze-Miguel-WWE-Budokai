import type * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import type { ArenaDef, ArenaId } from '../../data/arenas';
import type { MatchEvent } from '../../model/events';
import type { ArenaView } from './ArenaView';
import { GardenArenaView } from './GardenArenaView';
import { HouseArenaView } from './HouseArenaView';
import { RingArenaView } from './RingArenaView';
import { TournamentArenaView } from './TournamentArenaView';

/** A new arena: add its class here. */
const VIEWS: Record<ArenaId, new (scene: THREE.Scene, events: EventBus<MatchEvent>, def: ArenaDef) => ArenaView> = {
  ring: RingArenaView,
  tournament: TournamentArenaView,
  house: HouseArenaView,
  basement: HouseArenaView,
  garden: GardenArenaView,
};

/** Builds the arena in `scene`, with its lights, sky and fog. */
export const createArenaView = (scene: THREE.Scene, events: EventBus<MatchEvent>, def: ArenaDef) =>
  new VIEWS[def.id as ArenaId](scene, events, def);
