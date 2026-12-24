import type { WarmupDef } from '../../data/specials';
import type { FighterHost, FighterModel } from '../FighterModel';
import { BeamSpecial } from './BeamSpecial';
import type { SpecialMove } from './SpecialMove';

/**
 * Pedro's special: he gets himself going first.
 *  1. cutscene, on him, hopping all the while: loose arms, then snapping his fingers,
 *     then rubbing his hands, until he throws his arms open round a ball of energy
 *  2. back in the fight: a short window to hit him and call it off
 *  3. the default beam (BeamSpecial), whose wind-up IS that window
 */
export class WarmupSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  readonly beam: BeamSpecial;
  /** Seconds since the start. */
  t = 0;
  /** When each part of the cutscene starts, and when it ends. */
  readonly snapAt: number;
  readonly rubAt: number;
  readonly openAt: number;
  readonly cutsceneEnd: number;
  private hops = 0;
  private opened = false;

  constructor(readonly def: WarmupDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.beam = new BeamSpecial({ ...def.beam, kind: 'beam', name: def.name, kiCost: def.kiCost, chargeTime: def.window, damage: def.damage });
    this.snapAt = def.looseHops * def.hopTime;
    this.rubAt = this.snapAt + def.snapHops * def.hopTime;
    this.openAt = this.rubAt + def.rubHops * def.hopTime;
    this.cutsceneEnd = this.openAt + def.openTime;
    this.duration = this.cutsceneEnd + this.beam.duration;
  }

  get cinematic() { return this.t < this.cutsceneEnd; }
  readonly takesOver = true;
  get pending() { return this.cinematic || this.beam.pending; }
  /** The window: a hit now calls off the beam. */
  get windingUp() { return !this.cinematic && this.beam.windingUp; }
  get dodgeNow() { return !this.cinematic && this.beam.dodgeNow; }

  start() { this.t = 0; this.hops = 0; this.opened = false; this.beam.t = 0; }

  update(dt: number, me: FighterModel, host: FighterHost) {
    if (!this.cinematic) return this.beam.update(dt, me, host);
    this.t += dt;
    const { hopTime, looseHops, snapHops, rubHops } = this.def;
    // he snaps his fingers as he lands
    if (this.hops < looseHops + snapHops + rubHops && this.t >= (this.hops + 1) * hopTime - 1e-6) {
      this.hops++;
      if (me.grounded) host.emit({ type: 'jumpLand', fighter: me });
      if (this.hops > looseHops && this.hops <= looseHops + snapHops) host.emit({ type: 'fingerSnap', fighter: me });
      else if (this.hops > looseHops + snapHops) host.emit({ type: 'handRub', fighter: me });
    }
    if (!this.opened && this.t >= this.openAt) {
      this.opened = true;
      this.beam.start(me, host); // the ball is there; it only starts counting after the cutscene
    }
    return 'running';
  }
}
