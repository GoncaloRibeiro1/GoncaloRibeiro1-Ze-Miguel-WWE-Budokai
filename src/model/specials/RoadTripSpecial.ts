import { Vector3 } from 'three';
import type { AttackDef } from '../../data/attacks';
import type { RoadTripDef } from '../../data/specials';
import type { ArenaRules } from '../arenas/ArenaRules';
import type { MatchEvent } from '../events';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

const HALF_WIDTH = 0.95; // of the car, in metres

/**
 * Guga's: he turns up in his estate car, picks up a friend, and they run the opponent over. All of it is a cutscene, and nobody can get out of it.
 *  1. the car jumps into the arena and brakes
 *  2. the friend gets in, and they rev the engine
 *  3. off they go; the opponent is thrown up in the air while the car passes underneath
 *  4. he hops out through the roof, and the friend drives the car away
 * For the model he stands on the spot where he'll land all along; the car is only drawn.
 */
export class RoadTripSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** When the car touches down, stops, sets off and hits the opponent, and when he lands on his feet. */
  readonly touchAt: number;
  readonly stopAt: number;
  readonly revAt: number;
  readonly goAt: number;
  readonly hitAt: number;
  readonly landAt: number;
  /** The middle of the car while it waits, and the way it goes (flat): at the opponent. */
  readonly carFrom = new Vector3();
  readonly way = new Vector3(1, 0, 0);
  /** Who gets in. */
  mate = '';
  private readonly beats: { at: number; happen: (me: FighterModel, host: FighterHost) => void }[];
  private done = 0;

  constructor(readonly def: RoadTripDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.touchAt = def.flyInTime;
    this.stopAt = this.touchAt + def.brakeTime;
    this.revAt = this.stopAt + def.boardTime;
    this.goAt = this.revAt + def.revTime;
    this.hitAt = this.goAt + def.runTime;
    this.landAt = this.hitAt + def.hopTime;
    this.duration = this.landAt + def.poseTime;
    const bump: AttackDef = {
      id: 'runOver', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'launch', unblockable: true, damage: def.damage,
    };
    const tell = (at: number, event: (me: FighterModel) => MatchEvent) => ({ at, happen: (me: FighterModel, host: FighterHost) => host.emit(event(me)) });
    this.beats = [
      tell(this.touchAt, () => ({ type: 'carLand', pos: this.carFrom.clone() })),
      tell(this.stopAt + def.doorOpenAt, (me) => ({ type: 'carDoor', fighter: me, open: true })),
      tell(this.stopAt + def.doorShutAt, (me) => ({ type: 'carDoor', fighter: me, open: false })),
      tell(this.revAt, (me) => ({ type: 'carRev', fighter: me })),
      tell(this.goAt, (me) => ({ type: 'carGo', fighter: me })),
      { at: this.hitAt, happen: (me, host) => {
        const opp = me.opponent;
        host.emit({ type: 'carHit', fighter: opp });
        opp.receive(bump, me);
        opp.vel.set(0, def.toss, 0); // straight up, even a knock-out: they come down where they stood, behind the car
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
    const opp = me.opponent;
    // nobody can be in the car and in front of it
    this.mate = this.def.mates.find((id) => ![me, opp].some((f) => f.def.id === id || f.def.id.startsWith(`${id}-`)))!;
    this.way.subVectors(opp.pos, me.pos).setY(0);
    if (this.way.lengthSq() < 1e-6) this.way.set(1, 0, 0);
    this.way.normalize();
    opp.standInArena();
    me.standInArena();
    const run = this.lineUp(me.arena, opp.pos);
    this.carFrom.copy(opp.pos).addScaledVector(this.way, -run);
    me.pos.copy(opp.pos).addScaledVector(this.way, -this.def.landDist);
    me.pos.y = me.floor;
    host.emit({ type: 'carIn', fighter: me });
  }

  /** Finds the longest straight run there's room for: all of the car's width if possible, or else at least its middle.
   *  Turns `way`, and moves the opponent (`them`) along it. Returns how far from them the car starts. */
  private lineUp(arena: ArenaRules, them: Vector3): number {
    const { runUp, carLength } = this.def, straight = Math.atan2(this.way.z, this.way.x);
    const way = new Vector3(), across = new Vector3();
    const free = (from: Vector3, to: Vector3) => arena.standable(from.x, from.z) && arena.standable(to.x, to.z) && arena.canWalk(from, to);
    const shifted = (at: Vector3, along: number, side: number) => at.clone().addScaledVector(way, along).addScaledVector(across, side);
    for (const wide of [true, false]) {
      for (const run of runUp) {
        for (const turn of [0, 0.125, -0.125, 0.25, -0.25, 0.375, -0.375, 0.5, -0.5, 0.625, -0.625, 0.75, -0.75, 0.875, -0.875, 1]) {
          const a = straight + turn * Math.PI;
          way.set(Math.cos(a), 0, Math.sin(a));
          across.set(-way.z, 0, way.x);
          for (const move of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.2, -3.2, 4]) {
            const at = shifted(them, move, 0), back = -run - (wide ? carLength / 2 : 0);
            if (!free(them, at) || !free(at, shifted(at, back, 0))) continue;
            if (wide && ![-HALF_WIDTH, HALF_WIDTH].every((s) => free(shifted(at, -1, s), shifted(at, back, s)))) continue;
            this.way.copy(way);
            them.copy(at);
            them.y = arena.floorAt(them);
            return run;
          }
        }
      }
    }
    return runUp[runUp.length - 1];
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    while (this.done < this.beats.length && this.t >= this.beats[this.done].at) this.beats[this.done++].happen(me, host);
    return this.t >= this.duration ? 'done' : 'running';
  }
}
