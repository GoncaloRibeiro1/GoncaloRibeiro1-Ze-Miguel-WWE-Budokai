import type { ArenaDef, ArenaEdge } from '../../data/arenas';
import type { ArenaRules } from './ArenaRules';
import { RingOutRules } from './RingOutRules';
import { RopesRules } from './RopesRules';
import { WallsRules } from './WallsRules';

/** A new kind of edge: add its class here. */
const RULES: Record<ArenaEdge, new (def: ArenaDef) => ArenaRules> = { ropes: RopesRules, ringOut: RingOutRules, walls: WallsRules };

export const createArenaRules = (def: ArenaDef) => new RULES[def.edge](def);
