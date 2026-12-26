import type * as THREE from 'three';
import { SPECIALS, type SpecialDef, type SpecialId } from '../../data/specials';
import type { FighterModel } from '../../model/FighterModel';
import type { SpecialMove } from '../../model/specials/SpecialMove';
import type { AirRaidSpecial } from '../../model/specials/AirRaidSpecial';
import type { ArmchairSpecial } from '../../model/specials/ArmchairSpecial';
import type { BeamSpecial } from '../../model/specials/BeamSpecial';
import type { DanceSpecial } from '../../model/specials/DanceSpecial';
import type { DunkSpecial } from '../../model/specials/DunkSpecial';
import type { FieldSpecial } from '../../model/specials/FieldSpecial';
import type { HairSpecial } from '../../model/specials/HairSpecial';
import type { LateSpecial } from '../../model/specials/LateSpecial';
import type { PenaltySpecial } from '../../model/specials/PenaltySpecial';
import type { PhotoSpecial } from '../../model/specials/PhotoSpecial';
import type { PiuPiuSpecial } from '../../model/specials/PiuPiuSpecial';
import type { SoreLoserSpecial } from '../../model/specials/SoreLoserSpecial';
import type { RoadTripSpecial } from '../../model/specials/RoadTripSpecial';
import type { ToastSpecial } from '../../model/specials/ToastSpecial';
import type { WarmupSpecial } from '../../model/specials/WarmupSpecial';
import { AirRaidSpecialView } from './AirRaidSpecialView';
import { ArmchairSpecialView } from './ArmchairSpecialView';
import { BeamSpecialView } from './BeamSpecialView';
import { DanceSpecialView } from './DanceSpecialView';
import { DunkSpecialView } from './DunkSpecialView';
import { FieldSpecialView } from './FieldSpecialView';
import { HairSpecialView } from './HairSpecialView';
import { LateSpecialView } from './LateSpecialView';
import { PenaltySpecialView } from './PenaltySpecialView';
import { PhotoSpecialView } from './PhotoSpecialView';
import { PiuPiuSpecialView } from './PiuPiuSpecialView';
import { SoreLoserSpecialView } from './SoreLoserSpecialView';
import type { SpecialView } from './SpecialView';
import { RoadTripSpecialView } from './RoadTripSpecialView';
import { ToastSpecialView } from './ToastSpecialView';
import { WarmupSpecialView } from './WarmupSpecialView';

/** Looks for each kind of special: the twin of model/specials/index.ts, which guarantees the casts here. */
const KINDS: Record<SpecialDef['kind'], (f: FighterModel, special: SpecialMove, scene: THREE.Scene) => SpecialView> = {
  beam: (f, s, scene) => new BeamSpecialView(f, s as BeamSpecial, scene),
  piupiu: (f, s, scene) => new PiuPiuSpecialView(f, s as PiuPiuSpecial, scene),
  armchair: (f, s, scene) => new ArmchairSpecialView(f, s as ArmchairSpecial, scene),
  field: (f, s, scene) => new FieldSpecialView(f, s as FieldSpecial, scene),
  toast: (f, s, scene) => new ToastSpecialView(f, s as ToastSpecial, scene),
  warmup: (f, s, scene) => new WarmupSpecialView(f, s as WarmupSpecial, scene),
  airRaid: (f, s, scene) => new AirRaidSpecialView(f, s as AirRaidSpecial, scene),
  hair: (f, s, scene) => new HairSpecialView(f, s as HairSpecial, scene),
  late: (f, s, scene) => new LateSpecialView(f, s as LateSpecial, scene),
  roadTrip: (f, s, scene) => new RoadTripSpecialView(f, s as RoadTripSpecial, scene),
  dunk: (f, s, scene) => new DunkSpecialView(f, s as DunkSpecial, scene),
  soreLoser: (f, s, scene) => new SoreLoserSpecialView(f, s as SoreLoserSpecial, scene),
  penalty: (f, s, scene) => new PenaltySpecialView(f, s as PenaltySpecial, scene),
  photo: (f, s, scene) => new PhotoSpecialView(f, s as PhotoSpecial, scene),
  dance: (f, s, scene) => new DanceSpecialView(f, s as DanceSpecial, scene),
};

/** `of`: one of the fighter's specials, for the form that has it. */
export const createSpecialView = (f: FighterModel, scene: THREE.Scene, of: { id: SpecialId; special: SpecialMove } = { id: f.def.special, special: f.special }): SpecialView =>
  KINDS[SPECIALS[of.id].kind](f, of.special, scene);
