import { Vector3 } from 'three';
import type { AttackDef } from '../../data/attacks';
import type { DanceDef } from '../../data/specials';
import { placeBeside } from '../arenas/ArenaRules';
import type { MatchEvent } from '../events';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

const BEAT = 0.365; // seconds: the pace of the video the dance comes from

/**
 * Rita films a dance with the opponent. All of it is a cutscene, and nobody can get out of it.
 *  1. she leans her phone on the floor, recording, and it counts down
 *  2. the two of them dance side by side, then one lap round each other (only the view moves them)
 *  3. back where she started, the last step is her behind, sideways into them
 * The opponent is still lying there when the fight goes on.
 */
export class DanceSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** The phone is recording, the dance starts, its last step starts, it hits them (the damage), and the thud. */
  readonly countAt: number;
  readonly danceAt: number;
  readonly bumpAt: number;
  readonly hitAt: number;
  readonly thudAt: number;
  /** Where the opponent danced: they land further away. */
  readonly spot = new Vector3();
  /** What happens when, in order, and how much of it already has. */
  private readonly script: { at: number; event: (fighter: FighterModel) => MatchEvent }[];
  private next = 0;
  private hurt = false;
  private fallen = false;
  private readonly bump: AttackDef;

  constructor(readonly def: DanceDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.countAt = def.placeTime;
    this.danceAt = this.countAt + def.countTime;
    this.bumpAt = this.danceAt + def.danceTime;
    this.hitAt = this.bumpAt + def.bumpTime;
    this.thudAt = this.hitAt + def.fallTime;
    this.duration = this.thudAt + def.lieTime;
    this.script = [
      { at: def.placeTime * 0.55, event: (fighter) => ({ type: 'phoneDown', fighter }) },
      ...[0, 1, 2].map((k) => ({ at: this.countAt + (def.countTime * k) / 3, event: (fighter: FighterModel): MatchEvent => ({ type: 'danceCount', fighter }) })),
      ...Array.from({ length: Math.floor((def.danceTime + def.bumpTime) / BEAT) }, (_, index) => ({ at: this.danceAt + index * BEAT, event: (fighter: FighterModel): MatchEvent => ({ type: 'danceBeat', fighter, index }) })),
    ];
    this.bump = {
      id: 'bump', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'heavy', unblockable: true, pins: true, damage: def.damage,
    };
  }

  readonly cinematic = true;
  readonly takesOver = true;
  get pending() { return !this.hurt; }
  readonly windingUp = false;

  start(me: FighterModel) {
    this.t = 0;
    this.next = 0;
    this.hurt = this.fallen = false;
    const opp = me.opponent, dir = me.pos.clone().sub(opp.pos);
    opp.standInArena();
    me.standInArena();
    for (const dist of this.def.apart) if (placeBeside(me.arena, opp.pos, dir, dist, me.pos)) break;
    me.pos.y = me.floor;
    this.spot.copy(opp.pos);
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    const opp = me.opponent;
    while (this.next < this.script.length && this.t >= this.script[this.next].at) host.emit(this.script[this.next++].event(me));
    if (!this.hurt && this.t >= this.hitAt) {
      this.hurt = true;
      host.emit({ type: 'hipBump', fighter: me });
      opp.receive(this.bump, me);
      opp.vel.set(0, 0, 0);
      this.knockAway(me, opp);
    }
    if (!this.fallen && this.t >= this.thudAt) {
      this.fallen = true;
      host.emit({ type: 'land', fighter: opp, hard: true });
    }
    if (this.t < this.duration) return 'running';
    if (opp.state === 'pinned') opp.setState('down');
    return 'done';
  }

  /** Straight away from her, as far as there's floor. */
  private knockAway(me: FighterModel, opp: FighterModel) {
    const dir = opp.pos.clone().sub(me.pos).setY(0).normalize(), to = new Vector3();
    for (const dist of this.def.knock) {
      to.copy(opp.pos).addScaledVector(dir, dist);
      if (!me.arena.standable(to.x, to.z) || !me.arena.canWalk(opp.pos, to)) continue;
      opp.pos.copy(to).y = me.arena.floorAt(to);
      return;
    }
  }
}
