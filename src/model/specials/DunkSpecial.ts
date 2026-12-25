import { Vector3 } from 'three';
import type { AttackDef } from '../../data/attacks';
import type { DunkDef } from '../../data/specials';
import type { ArenaRules } from '../arenas/ArenaRules';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { MatchEvent } from '../events';
import type { SpecialMove } from './SpecialMove';

/**
 * Tiago's: he dunks on the opponent. All of it is a cutscene, and nobody can get out of it.
 *  1. a basketball drops into his hands
 *  2. a hoop comes down behind the opponent
 *  3. he dribbles up to them, takes off and slams the ball through it, onto their head
 *  4. he swings on the rim and lets go
 * For the model he stands on the spot where he'll land all along; the run and the jump are only drawn.
 */
export class DunkSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** When the hoop hits the floor, he starts running, he takes off, the ball goes in, it hits the opponent, he lets go of the rim, and he lands. */
  readonly hoopAt: number;
  readonly runAt: number;
  readonly leapAt: number;
  readonly dunkAt: number;
  readonly hitAt: number;
  readonly letGoAt: number;
  readonly landAt: number;
  /** Where he starts running, and the foot of the hoop, with the opponent in a straight line between them. */
  readonly runFrom = new Vector3();
  readonly hoop = new Vector3();
  /** What happens when, in order, and how much of it has. */
  private readonly beats: { at: number; happen: (me: FighterModel, host: FighterHost) => void }[];
  private done = 0;

  constructor(readonly def: DunkDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.hoopAt = def.ballTime + def.hoopFallTime;
    this.runAt = this.hoopAt + def.lookTime;
    this.leapAt = this.runAt + def.runTime;
    this.dunkAt = this.leapAt + def.flyTime;
    this.hitAt = this.dunkAt + def.ballDropTime;
    this.letGoAt = this.dunkAt + def.hangTime;
    this.landAt = this.letGoAt + def.dropTime;
    this.duration = this.landAt + def.poseTime;
    const slam: AttackDef = {
      id: 'dunk', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'heavy', unblockable: true, pins: true, damage: def.damage,
    };
    const tell = (at: number, event: (me: FighterModel) => MatchEvent) => ({ at, happen: (me: FighterModel, host: FighterHost) => host.emit(event(me)) });
    const bounce = (at: number) => tell(at, (me) => ({ type: 'ballBounce', fighter: me }));
    this.beats = [
      bounce(def.bounceAt),
      tell(def.ballTime, (me) => ({ type: 'hoopFall', fighter: me })),
      tell(this.hoopAt, () => ({ type: 'hoopLand', pos: this.hoop.clone() })),
      ...Array.from({ length: def.dribbles }, (_, i) => bounce(this.runAt + ((i + 0.5) * def.runTime) / def.dribbles)),
      tell(this.leapAt, (me) => ({ type: 'dunkLeap', fighter: me })),
      tell(this.dunkAt, (me) => ({ type: 'dunk', fighter: me })),
      { at: this.hitAt, happen: (me, host) => {
        const opp = me.opponent;
        opp.receive(slam, me);
        opp.vel.set(0, 0, 0); // even a knock-out: straight into the floor
        host.emit({ type: 'crater', pos: opp.pos.clone() });
      } },
      tell(this.landAt, (me) => ({ type: 'jumpLand', fighter: me })),
    ];
  }

  readonly cinematic = true;
  readonly takesOver = true;
  get pending() { return this.t < this.hitAt; }
  readonly windingUp = false;

  start(me: FighterModel, host: FighterHost) {
    this.t = this.done = 0;
    const opp = me.opponent, dir = me.pos.clone().sub(opp.pos).negate();
    opp.standInArena();
    me.standInArena();
    const run = this.lineUp(me.arena, opp.pos, dir);
    this.hoop.copy(opp.pos).addScaledVector(dir, this.def.hoopBehind);
    this.runFrom.copy(opp.pos).addScaledVector(dir, -run);
    this.hoop.y = me.arena.floorAt(this.hoop);
    this.runFrom.y = me.arena.floorAt(this.runFrom);
    me.pos.copy(opp.pos).addScaledVector(dir, -this.def.landDist);
    me.pos.y = me.floor;
    host.emit({ type: 'ballDrop', fighter: me });
  }

  /** Finds a straight line with room for the run-up, the opponent and the hoop: the longest run there is, the nearest to how they stood.
   *  Turns `dir` (from him to them), and moves them away from an edge if they have no room behind. Returns how long the run is. */
  private lineUp(arena: ArenaRules, them: Vector3, dir: Vector3): number {
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    dir.normalize();
    const { runUp, hoopBehind } = this.def, straight = Math.atan2(dir.z, dir.x);
    const free = (from: Vector3, to: Vector3) => arena.standable(to.x, to.z) && arena.canWalk(from, to);
    const inwards = them.clone().setY(0).negate();
    const far = inwards.length();
    if (far > 1e-6) inwards.divideScalar(far);
    const spots = [0, 0.8, 1.6, 2.4].filter((d) => d <= far).map((d) => them.clone().addScaledVector(inwards, d)).filter((at, i) => !i || free(them, at));
    const way = new Vector3();
    for (const run of runUp) {
      for (const at of spots) {
        for (const turn of [0, 0.125, -0.125, 0.25, -0.25, 0.375, -0.375, 0.5, -0.5, 0.75, -0.75, 1]) {
          const a = straight + turn * Math.PI;
          way.set(Math.cos(a), 0, Math.sin(a));
          if (!free(at, at.clone().addScaledVector(way, hoopBehind)) || !free(at, at.clone().addScaledVector(way, -run))) continue;
          dir.copy(way);
          them.copy(at);
          them.y = arena.floorAt(them);
          return run;
        }
      }
    }
    return runUp[runUp.length - 1];
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    while (this.done < this.beats.length && this.t >= this.beats[this.done].at) this.beats[this.done++].happen(me, host);
    if (this.t < this.duration) return 'running';
    if (me.opponent.state === 'pinned') me.opponent.setState('down');
    return 'done';
  }
}
