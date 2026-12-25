import type { AttackDef } from '../../data/attacks';
import type { SoreLoserDef } from '../../data/specials';
import { placeBeside } from '../arenas/ArenaRules';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { MatchEvent } from '../events';
import type { SpecialMove } from './SpecialMove';

/**
 * Tomás can't lose at table football. All of it is a cutscene, and nobody can get out of it.
 *  1. four of them are playing, and the last ball goes into the goal he defends
 *  2. he is sad, then he throws a tantrum, so loud that the other three jump
 *  3. they all vanish, and the scream reaches the opponent
 * The opponent is still lying there when the fight goes on. The table and his friends are only drawn.
 */
export class SoreLoserSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** When the last ball is shot, goes in, he turns to the camera, he screams, everyone vanishes, the opponent is on screen, and gets hurt. */
  readonly shotAt: number;
  readonly goalAt: number;
  readonly sadAt: number;
  readonly screamAt: number;
  readonly goneAt: number;
  readonly cutAt: number;
  readonly hitAt: number;
  /** What happens when, in order, and how much of it already has. */
  private readonly script: { at: number; type: 'tableKnock' | 'tableGoal' | 'sob' | 'tantrum' | 'friendsGone' }[];
  private next = 0;
  private hurt = false;
  private readonly scream: AttackDef;

  constructor(readonly def: SoreLoserDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.shotAt = def.playTime + def.aimTime;
    this.goalAt = this.shotAt + def.ballTime;
    this.sadAt = this.goalAt + def.goalHold;
    this.screamAt = this.sadAt + def.sadTime;
    this.goneAt = this.screamAt + def.screamTime;
    this.cutAt = this.goneAt + def.goneTime;
    this.hitAt = this.cutAt + def.echoTime;
    this.duration = this.hitAt + def.lieTime;
    this.script = [
      ...Array.from({ length: def.knocks }, (_, k) => ({ at: this.knockAt(k), type: 'tableKnock' as const })),
      { at: this.shotAt, type: 'tableKnock' }, { at: this.goalAt, type: 'tableGoal' }, { at: this.sadAt, type: 'sob' },
      { at: this.screamAt, type: 'tantrum' }, { at: this.goneAt, type: 'friendsGone' },
    ];
    this.scream = {
      id: 'scream', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'heavy', unblockable: true, pins: true, damage: def.damage,
    };
  }

  readonly cinematic = true;
  readonly takesOver = true;
  get pending() { return !this.hurt; }
  readonly windingUp = false;

  /** When the ball is hit for the `k`th time (0 = the first). */
  knockAt(k: number) { return (k * this.def.playTime) / this.def.knocks; }

  start(me: FighterModel) {
    this.t = 0;
    this.next = 0;
    this.hurt = false;
    const opp = me.opponent, dir = me.pos.clone().sub(opp.pos);
    opp.standInArena();
    me.standInArena();
    // room for the table between them: less where there's none
    for (const dist of this.def.apart) if (placeBeside(me.arena, opp.pos, dir, dist, me.pos)) break;
    me.pos.y = me.floor;
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    const opp = me.opponent;
    while (this.next < this.script.length && this.t >= this.script[this.next].at) {
      const event: MatchEvent = { type: this.script[this.next++].type, fighter: me };
      host.emit(event);
    }
    if (!this.hurt && this.t >= this.hitAt) {
      this.hurt = true;
      opp.receive(this.scream, me);
      opp.vel.set(0, 0, 0); // even a knock-out: they just drop where they are
    }
    if (this.t < this.duration) return 'running';
    if (opp.state === 'pinned') opp.setState('down');
    return 'done';
  }
}
