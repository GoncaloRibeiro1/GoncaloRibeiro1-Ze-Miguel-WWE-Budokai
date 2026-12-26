import { Vector3 } from 'three';
import type { AttackDef } from '../../data/attacks';
import type { PenaltyDef } from '../../data/specials';
import type { ArenaRules } from '../arenas/ArenaRules';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

const NARROWEST = 0.6; // below this `scale`, never mind whether the whole width of the goal has room

/**
 * Dinis's: he takes a penalty, with the opponent in goal. All of it is a cutscene, and nobody can get out of it.
 *  1. he puts the ball on the spot, and a goal comes down behind the opponent
 *  2. he runs up and shoots; the opponent catches it…
 *  3. …but the ball goes on pushing them backwards, into the net and out through it
 *  4. they hit the floor behind the goal: that's what hurts
 * For the model both stand all along where they'll end up; the rest is only drawn.
 */
export class PenaltySpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** When the goal starts to fall and lands, the whistle, he sets off, shoots, it's caught, they reach the net, it rips, and they hit the floor. */
  readonly goalFallAt: number;
  readonly goalAt: number;
  readonly readyAt: number;
  readonly runAt: number;
  readonly kickAt: number;
  readonly saveAt: number;
  readonly netAt: number;
  readonly ripAt: number;
  readonly hitAt: number;
  /** All in one straight line, going `way` (flat): where he starts running, the ball, the opponent in goal, the middle of the goal line, and where they fall. */
  readonly way = new Vector3(1, 0, 0);
  readonly runFrom = new Vector3();
  readonly spot = new Vector3();
  readonly keeper = new Vector3();
  readonly goal = new Vector3();
  readonly landing = new Vector3();
  /** What happens when, in order, and how much of it has. */
  private readonly beats: { at: number; happen: (me: FighterModel, host: FighterHost) => void }[];
  private done = 0;

  constructor(readonly def: PenaltyDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.goalFallAt = def.placeTime;
    this.goalAt = this.goalFallAt + def.goalFallTime;
    this.readyAt = this.goalAt + def.lookTime;
    this.runAt = this.readyAt + def.readyTime;
    this.kickAt = this.runAt + def.runTime;
    this.saveAt = this.kickAt + def.flyTime;
    this.netAt = this.saveAt + def.slideTime;
    this.ripAt = this.netAt + def.netTime;
    this.hitAt = this.ripAt + def.fallTime;
    this.duration = this.hitAt + def.poseTime;
    const thud: AttackDef = {
      id: 'penalty', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'heavy', unblockable: true, pins: true, damage: def.damage,
    };
    this.beats = [
      { at: this.goalFallAt, happen: (me, host) => host.emit({ type: 'hoopFall', fighter: me }) },
      { at: this.goalAt, happen: (_, host) => host.emit({ type: 'hoopLand', pos: this.goal.clone() }) },
      { at: this.readyAt + 0.15, happen: (me, host) => host.emit({ type: 'penaltyWhistle', fighter: me }) },
      { at: this.kickAt, happen: (me, host) => host.emit({ type: 'penaltyKick', fighter: me, pos: this.spot.clone() }) },
      { at: this.saveAt, happen: (me, host) => host.emit({ type: 'penaltySave', fighter: me.opponent, pos: this.keeper.clone() }) },
      { at: this.ripAt, happen: (me, host) => host.emit({ type: 'netRip', fighter: me, pos: this.goal.clone().addScaledVector(this.way, def.goalDepth) }) },
      { at: this.hitAt, happen: (me, host) => {
        const opp = me.opponent;
        opp.receive(thud, me);
        opp.vel.set(0, 0, 0); // even a knock-out: they are on the floor already
        host.emit({ type: 'land', fighter: opp, hard: true });
      } },
    ];
  }

  readonly cinematic = true;
  readonly takesOver = true;
  get pending() { return this.t < this.hitAt; }
  readonly windingUp = false;

  start(me: FighterModel, _host: FighterHost) {
    this.t = this.done = 0;
    const opp = me.opponent;
    this.way.subVectors(opp.pos, me.pos).setY(0);
    if (this.way.lengthSq() < 1e-6) this.way.set(1, 0, 0);
    this.way.normalize();
    opp.standInArena();
    me.standInArena();
    this.lineUp(me.arena, opp.pos);
    opp.pos.copy(this.landing);
    opp.standInArena(); // had there been no room anywhere, at least not inside a wall
    this.landing.copy(opp.pos);
    me.pos.copy(this.goal).addScaledVector(this.way, -this.def.endDist);
    me.standInArena();
  }

  /** Finds a straight line with room for all of it: as long as possible, then as near as possible to how they stood. Sets `way` and every spot on it. */
  private lineUp(arena: ArenaRules, them: Vector3) {
    const { def } = this, straight = Math.atan2(this.way.z, this.way.x);
    const way = new Vector3(), across = new Vector3();
    const at = (from: Vector3, along: number, side = 0) => from.clone().addScaledVector(way, along).addScaledVector(across, side);
    const free = (from: Vector3, to: Vector3) => arena.standable(from.x, from.z) && arena.standable(to.x, to.z) && arena.canWalk(from, to);
    const inwards = them.clone().setY(0).negate(), far = inwards.length();
    if (far > 1e-6) inwards.divideScalar(far);
    const bases = [0, 1.2, 2.4, 3.6].filter((d) => d <= far).map((d) => them.clone().addScaledVector(inwards, d)).filter((b, i) => !i || free(them, b));

    const settle = (keeper: Vector3, k: number) => {
      this.way.copy(way);
      this.keeper.copy(keeper);
      this.spot.copy(at(keeper, -def.shotDist * k));
      this.runFrom.copy(at(keeper, -(def.shotDist + def.runUp) * k));
      this.goal.copy(at(keeper, def.slideDist * k));
      this.landing.copy(at(keeper, (def.slideDist + def.fallDist) * k + def.goalDepth));
      for (const p of [this.keeper, this.spot, this.runFrom, this.goal, this.landing]) p.y = arena.floorAt(p);
    };
    for (const wide of [true, false]) {
      for (const k of def.scales) {
        if (wide && k < NARROWEST) continue;
        const back = -(def.shotDist + def.runUp) * k, line = def.slideDist * k, end = line + def.fallDist * k + def.goalDepth;
        for (const base of bases) {
          for (const turn of [0, 0.125, -0.125, 0.25, -0.25, 0.375, -0.375, 0.5, -0.5, 0.625, -0.625, 0.75, -0.75, 0.875, -0.875, 1]) {
            const a = straight + turn * Math.PI;
            way.set(Math.cos(a), 0, Math.sin(a));
            across.set(-way.z, 0, way.x);
            for (const move of [0, -0.8, 0.8, -1.6, 1.6, -2.4, 2.4, -3.2, 3.2, -4, 4]) {
              const keeper = at(base, move);
              if (!free(at(keeper, back), at(keeper, end)) || !free(base, keeper)) continue;
              if (wide && ![-1, 1].every((s) => free(at(keeper, line), at(keeper, line, (s * def.goalWidth) / 2)))) continue;
              return settle(keeper, k);
            }
          }
        }
      }
    }
    way.copy(this.way);
    settle(them, def.scales[def.scales.length - 1]);
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    while (this.done < this.beats.length && this.t >= this.beats[this.done].at) this.beats[this.done++].happen(me, host);
    if (this.t < this.duration) return 'running';
    if (me.opponent.state === 'pinned') me.opponent.setState('down');
    return 'done';
  }
}
