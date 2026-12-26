import type * as THREE from 'three';
import { SPECIALS, type SpecialDef } from '../../data/specials';
import type { FighterModel } from '../../model/FighterModel';
import type { AirRaidSpecial } from '../../model/specials/AirRaidSpecial';
import type { ArmchairSpecial } from '../../model/specials/ArmchairSpecial';
import type { BeamSpecial } from '../../model/specials/BeamSpecial';
import type { DunkSpecial } from '../../model/specials/DunkSpecial';
import type { FieldSpecial } from '../../model/specials/FieldSpecial';
import type { HairSpecial } from '../../model/specials/HairSpecial';
import type { LateSpecial } from '../../model/specials/LateSpecial';
import type { PenaltySpecial } from '../../model/specials/PenaltySpecial';
import type { PiuPiuSpecial } from '../../model/specials/PiuPiuSpecial';
import type { SoreLoserSpecial } from '../../model/specials/SoreLoserSpecial';
import type { RoadTripSpecial } from '../../model/specials/RoadTripSpecial';
import type { ToastSpecial } from '../../model/specials/ToastSpecial';
import type { WarmupSpecial } from '../../model/specials/WarmupSpecial';
import { AirRaidSpecialView } from './AirRaidSpecialView';
import { ArmchairSpecialView } from './ArmchairSpecialView';
import { BeamSpecialView } from './BeamSpecialView';
import { DunkSpecialView } from './DunkSpecialView';
import { FieldSpecialView } from './FieldSpecialView';
import { HairSpecialView } from './HairSpecialView';
import { LateSpecialView } from './LateSpecialView';
import { PenaltySpecialView } from './PenaltySpecialView';
import { PiuPiuSpecialView } from './PiuPiuSpecialView';
import { SoreLoserSpecialView } from './SoreLoserSpecialView';
import type { SpecialView } from './SpecialView';
import { RoadTripSpecialView } from './RoadTripSpecialView';
import { ToastSpecialView } from './ToastSpecialView';
import { WarmupSpecialView } from './WarmupSpecialView';

/** Looks for each kind of special: the twin of model/specials/index.ts, which guarantees the casts here. */
const KINDS: Record<SpecialDef['kind'], (f: FighterModel, scene: THREE.Scene) => SpecialView> = {
  beam: (f, scene) => new BeamSpecialView(f, f.special as BeamSpecial, scene),
  piupiu: (f, scene) => new PiuPiuSpecialView(f, f.special as PiuPiuSpecial, scene),
  armchair: (f, scene) => new ArmchairSpecialView(f, f.special as ArmchairSpecial, scene),
  field: (f, scene) => new FieldSpecialView(f, f.special as FieldSpecial, scene),
  toast: (f, scene) => new ToastSpecialView(f, f.special as ToastSpecial, scene),
  warmup: (f, scene) => new WarmupSpecialView(f, f.special as WarmupSpecial, scene),
  airRaid: (f, scene) => new AirRaidSpecialView(f, f.special as AirRaidSpecial, scene),
  hair: (f, scene) => new HairSpecialView(f, f.special as HairSpecial, scene),
  late: (f, scene) => new LateSpecialView(f, f.special as LateSpecial, scene),
  roadTrip: (f, scene) => new RoadTripSpecialView(f, f.special as RoadTripSpecial, scene),
  dunk: (f, scene) => new DunkSpecialView(f, f.special as DunkSpecial, scene),
  soreLoser: (f, scene) => new SoreLoserSpecialView(f, f.special as SoreLoserSpecial, scene),
  penalty: (f, scene) => new PenaltySpecialView(f, f.special as PenaltySpecial, scene),
};

export const createSpecialView = (f: FighterModel, scene: THREE.Scene): SpecialView =>
  KINDS[SPECIALS[f.def.special].kind](f, scene);
