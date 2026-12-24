import type { AttackDef } from '../../data/attacks';
import type { LateDef } from '../../data/specials';
import { placeBeside } from '../arenas/ArenaRules';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

/**
 * Zé Miguel is late for dinner, as usual. All of it is a cutscene, and nobody can get out of it.
 *  1. the opponent turns up at the family's table; everyone is there but him
 *  2. the seasons go by, and they all grow old waiting
 *  3. he strolls in, in no hurry, and they drink to it
 *  4. dinner is gone, and the opponent drops from old age
 * They are still lying there when the fight goes on, with him standing at his end of the table.
 */
export class LateSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** When the first season starts, he comes in, the glasses go up, they clink, the table vanishes (and the opponent falls), and they hit the floor. */
  readonly waitAt: number;
  readonly strollAt: number;
  readonly toastAt: number;
  readonly clinkAt: number;
  readonly goneAt: number;
  readonly thudAt: number;
  /** Which season it is (-1 = not started). */
  season = -1;
  /** What has happened already. */
  private strolling = false;
  private clinked = false;
  private gone = false;
  private fallen = false;
  private readonly oldAge: AttackDef;

  constructor(readonly def: LateDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.waitAt = def.arriveTime;
    this.strollAt = this.waitAt + def.seasons.length * def.seasonTime;
    this.toastAt = this.strollAt + def.strollTime;
    this.clinkAt = this.toastAt + def.raiseTime;
    this.goneAt = this.clinkAt + def.cheersTime;
    this.thudAt = this.goneAt + def.fallTime;
    this.duration = this.thudAt + def.lieTime;
    this.oldAge = {
      id: 'oldAge', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'heavy', unblockable: true, pins: true, damage: def.damage,
    };
  }

  readonly cinematic = true;
  readonly takesOver = true;
  readonly unannounced = true;
  get pending() { return !this.fallen; }
  readonly windingUp = false;

  start(me: FighterModel, host: FighterHost) {
    this.t = 0;
    this.season = -1;
    this.strolling = this.clinked = this.gone = this.fallen = false;
    const opp = me.opponent, dir = me.pos.clone().sub(opp.pos);
    opp.standInArena();
    me.standInArena();
    // each at one end of the table: a shorter one where there's no room
    for (const dist of this.def.apart) if (placeBeside(me.arena, opp.pos, dir, dist, me.pos)) break;
    me.pos.y = me.floor;
    host.emit({ type: 'dinner', fighter: opp });
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    const { def } = this, opp = me.opponent;
    if (this.season + 1 < def.seasons.length && this.t >= this.waitAt + (this.season + 1) * def.seasonTime) {
      this.season++;
      host.emit({ type: 'season', fighter: opp, index: this.season });
    }
    if (!this.strolling && this.t >= this.strollAt) {
      this.strolling = true;
      host.emit({ type: 'strollIn', fighter: me });
    }
    if (!this.clinked && this.t >= this.clinkAt) {
      this.clinked = true;
      host.emit({ type: 'clink', fighter: me });
    }
    if (!this.gone && this.t >= this.goneAt) {
      this.gone = true;
      host.emit({ type: 'dinnerGone', fighter: me });
    }
    if (!this.fallen && this.t >= this.thudAt) {
      this.fallen = true;
      opp.receive(this.oldAge, me);
      opp.vel.set(0, 0, 0); // even a knock-out: they just drop where they are
    }
    if (this.t < this.duration) return 'running';
    if (opp.state === 'pinned') opp.setState('down');
    return 'done';
  }
}
