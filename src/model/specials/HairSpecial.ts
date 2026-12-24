import type { AttackDef } from '../../data/attacks';
import type { HairDef } from '../../data/specials';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

/**
 * Zé Miguel's special, all of it a cutscene: nobody can resist it.
 *  1. on him: his hair falls over his eyes, and he runs a hand through it, back, in no hurry
 *  2. on the opponent: they swoon, faint, and get hurt when they hit the floor
 * They are still lying there when the fight goes on.
 */
export class HairSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** When his hand starts back, when the camera cuts to the opponent, when they start to fall, and when they hit the floor. */
  readonly sweepAt: number;
  readonly cutAt: number;
  readonly faintAt: number;
  readonly thudAt: number;
  /** What has happened already. */
  private swept = false;
  private swooned = false;
  private fallen = false;
  private readonly faint: AttackDef;

  constructor(readonly def: HairDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.sweepAt = def.messyTime;
    this.cutAt = this.sweepAt + def.sweepTime + def.poseTime;
    this.faintAt = this.cutAt + def.swoonTime;
    this.thudAt = this.faintAt + def.fallTime;
    this.duration = this.thudAt + def.lieTime;
    this.faint = {
      id: 'faint', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'heavy', unblockable: true, pins: true, damage: def.damage,
    };
  }

  readonly cinematic = true;
  readonly takesOver = true;
  get pending() { return !this.fallen; }
  readonly windingUp = false;

  start(me: FighterModel) {
    this.t = 0;
    this.swept = this.swooned = this.fallen = false;
    me.standInArena();
    me.opponent.standInArena(); // you need a floor to faint on
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    const opp = me.opponent;
    if (!this.swept && this.t >= this.sweepAt) {
      this.swept = true;
      host.emit({ type: 'hairSweep', fighter: me });
    }
    if (!this.swooned && this.t >= this.cutAt) {
      this.swooned = true;
      host.emit({ type: 'swoon', fighter: opp });
    }
    if (!this.fallen && this.t >= this.thudAt) {
      this.fallen = true;
      opp.receive(this.faint, me);
      opp.vel.set(0, 0, 0); // even a knock-out: they just drop where they are
    }
    if (this.t < this.duration) return 'running';
    if (opp.state === 'pinned') opp.setState('down'); // coming round, and up as from any other fall
    return 'done';
  }
}
