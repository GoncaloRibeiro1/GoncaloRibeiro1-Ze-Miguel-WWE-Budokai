import { SPECIALS, type SpecialDef, type SpecialId } from '../../data/specials';
import { AirRaidSpecial } from './AirRaidSpecial';
import { ArmchairSpecial } from './ArmchairSpecial';
import { BeamSpecial } from './BeamSpecial';
import { DanceSpecial } from './DanceSpecial';
import { DunkSpecial } from './DunkSpecial';
import { FieldSpecial } from './FieldSpecial';
import { HairSpecial } from './HairSpecial';
import { LateSpecial } from './LateSpecial';
import { PenaltySpecial } from './PenaltySpecial';
import { PhotoSpecial } from './PhotoSpecial';
import { PiuPiuSpecial } from './PiuPiuSpecial';
import { SoreLoserSpecial } from './SoreLoserSpecial';
import { RoadTripSpecial } from './RoadTripSpecial';
import type { SpecialMove } from './SpecialMove';
import { ToastSpecial } from './ToastSpecial';
import { WarmupSpecial } from './WarmupSpecial';

/** Rules for each kind of special. A new kind without an entry is a compile error. */
const KINDS: { [K in SpecialDef['kind']]: (def: Extract<SpecialDef, { kind: K }>) => SpecialMove } = {
  beam: (def) => new BeamSpecial(def),
  piupiu: (def) => new PiuPiuSpecial(def),
  armchair: (def) => new ArmchairSpecial(def),
  field: (def) => new FieldSpecial(def),
  toast: (def) => new ToastSpecial(def),
  warmup: (def) => new WarmupSpecial(def),
  airRaid: (def) => new AirRaidSpecial(def),
  hair: (def) => new HairSpecial(def),
  late: (def) => new LateSpecial(def),
  roadTrip: (def) => new RoadTripSpecial(def),
  dunk: (def) => new DunkSpecial(def),
  soreLoser: (def) => new SoreLoserSpecial(def),
  penalty: (def) => new PenaltySpecial(def),
  photo: (def) => new PhotoSpecial(def),
  dance: (def) => new DanceSpecial(def),
};

export function createSpecial(id: SpecialId): SpecialMove {
  const def: SpecialDef = SPECIALS[id];
  return (KINDS[def.kind] as (def: SpecialDef) => SpecialMove)(def); // KINDS pairs each kind with its own def
}
