import type { StageId } from '../../data/story';
import { SETS } from '../../data/storySets';
import { RoomStage } from './RoomStage';
import { SofaStage } from './SofaStage';
import type { Stage } from './Stage';

/** The sets of the cutscenes: the sofa has a class of its own, a room of the house only needs an entry in data/storySets.ts. */
export const createStage = (id: StageId): Stage => (id === 'sofa' ? new SofaStage() : new RoomStage(SETS[id]));
