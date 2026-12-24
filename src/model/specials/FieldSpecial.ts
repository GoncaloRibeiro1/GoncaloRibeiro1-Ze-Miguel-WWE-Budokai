import type { FieldDef } from '../../data/specials';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { KiFieldModel } from '../KiFieldModel';
import type { SpecialMove } from './SpecialMove';

/**
 * Maurício's special: a cutscene (he puts his military beret on), and the middle of the ring
 * goes up in energy rays for a while. Nothing calls it off, but it only hurts who is in there.
 * He is free to fight as soon as the cutscene ends; the rest is up to KiFieldModel.
 */
export class FieldSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  readonly windingUp = false;
  /** Seconds since the start. */
  t = 0;
  /** The last one lit (it may be `dead`). */
  field: KiFieldModel | null = null;

  constructor(readonly def: FieldDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.duration = def.cutsceneTime;
  }

  readonly cinematic = true;
  readonly takesOver = true;
  readonly pending = true;

  start() { this.t = 0; }

  update(dt: number, me: FighterModel, host: FighterHost) {
    const wasOn = this.t >= this.def.hatTime;
    this.t += dt;
    if (!wasOn && this.t >= this.def.hatTime) host.emit({ type: 'hatOn', fighter: me });
    if (this.t < this.duration) return 'running';
    this.field = host.spawnField(me, this.def);
    return 'done';
  }
}
