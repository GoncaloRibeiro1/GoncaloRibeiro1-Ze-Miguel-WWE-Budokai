import type { StageId } from '../../data/story';
import { SofaStage } from './SofaStage';
import type { Stage } from './Stage';

/** A new set for cutscenes: add its class here. */
const STAGES: Record<StageId, new () => Stage> = { sofa: SofaStage };

export const createStage = (id: StageId) => new STAGES[id]();
