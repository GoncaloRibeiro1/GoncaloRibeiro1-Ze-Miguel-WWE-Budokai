import * as THREE from 'three';
import { RING } from '../../data/config';
import type { AttackDef } from '../../data/attacks';
import type { ArmchairDef } from '../../data/specials';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';
import { placeBeside } from '../arenas/ArenaRules';

const BESIDE = 1.15; // metres from the chair where he stops walking

/**
 * Zé Augusto's special: a beige armchair falls out of the sky.
 *  1. it follows the opponent on the way down, faster than anyone walks: only a dash gets away (or hitting Zé while he is still pointing)
 *  2. if it lands on them, a cutscene: he strolls over, lies back and sleeps on top of them
 *  3. he gets up, and the chair throws them out
 */
export class ArmchairSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  /** Seconds since the start. */
  t = 0;
  landed = false;
  /** It landed on the opponent, who is stuck under it. */
  caught = false;
  over = false;
  /** Where the chair is falling / stands, and the flat direction Zé walks to reach it. */
  readonly chair = new THREE.Vector3();
  readonly dir = new THREE.Vector3(1, 0, 0);
  /** When each part of the nap starts (known once the chair has landed). */
  walkAt = 0; lieAt = 0; sleepAt = 0; wakeAt = 0; endAt = 0;
  private snores = 0;
  private walkSpeed = 0;
  private readonly crush: AttackDef;
  private readonly throwOut: AttackDef;

  constructor(readonly def: ArmchairDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    const base = { startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0, hit: 'heavy' as const, unblockable: true };
    this.crush = { ...base, id: 'armchair', damage: def.crushDamage, pins: true, spares: true }; // nobody is knocked out before the nap
    this.throwOut = { ...base, id: 'armchairOut', damage: def.damage - def.crushDamage };
  }

  get duration() { return (this.caught ? this.endAt : this.def.dropTime) + this.def.recovery; }
  get windingUp() { return this.t < this.def.callTime; }
  get untouchable() { return !this.landed && !this.windingUp; }
  get cinematic() { return this.caught && !this.over; }
  readonly takesOver = false;
  get pending() { return !this.landed || this.cinematic; }
  get dodgeNow() { return !this.landed && this.t >= this.def.dropTime - 0.3; }

  start(me: FighterModel, host: FighterHost) {
    this.t = 0;
    this.landed = this.caught = this.over = false;
    this.snores = 0;
    this.chair.copy(me.opponent.pos).setY(RING.matY);
    host.emit({ type: 'chairFall', fighter: me });
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    if (!this.landed) this.fall(dt, me, host);
    else if (this.caught && !this.over) this.nap(me, host);
    return this.t >= this.duration ? 'done' : 'running';
  }

  private fall(dt: number, me: FighterModel, host: FighterHost) {
    const opp = me.opponent, to = opp.pos.clone().sub(this.chair).setY(0), d = to.length();
    if (this.t < this.def.dropTime - this.def.lockTime) this.chair.addScaledVector(to, d > 1e-6 ? Math.min(1, (this.def.followSpeed * dt) / d) : 0);
    me.arena.clampInside(this.chair); // it needs a floor to land on
    if (this.t < this.def.dropTime) return;

    this.landed = true;
    host.emit({ type: 'crater', pos: this.chair.clone() });
    if (to.copy(opp.pos).sub(this.chair).setY(0).length() > this.def.radius) return;
    if (opp.receive(this.crush, me) !== 'hit') return; // on the floor already, or in a cutscene of their own
    this.caught = true;
    opp.pos.copy(this.chair);
    me.standInArena(); // he walks there
    if (!me.arena.canWalk(me.pos, this.chair)) placeBeside(me.arena, this.chair, me.pos.clone().sub(this.chair), 2.2, me.pos); // from the next room: he's already at the door
    this.dir.subVectors(this.chair, me.pos).setY(0);
    const dist = this.dir.length();
    if (dist > 1e-6) this.dir.divideScalar(dist); else this.dir.set(1, 0, 0);
    const { impactHold, strollSpeed, lieTime, sleepTime, wakeTime } = this.def;
    const way = Math.max(0, dist - BESIDE), walkTime = THREE.MathUtils.clamp(way / strollSpeed, 0.6, 2.6);
    this.walkSpeed = way / walkTime;
    this.walkAt = this.t + impactHold;
    this.lieAt = this.walkAt + walkTime;
    this.sleepAt = this.lieAt + lieTime;
    this.wakeAt = this.sleepAt + sleepTime;
    this.endAt = this.wakeAt + wakeTime;
  }

  private nap(me: FighterModel, host: FighterHost) {
    const { t } = this, speed = t >= this.walkAt && t < this.lieAt ? this.walkSpeed : 0;
    me.vel.x = this.dir.x * speed; me.vel.z = this.dir.z * speed;
    if (t < this.wakeAt && t >= this.sleepAt + this.snores * this.def.snoreEvery) {
      this.snores++;
      host.emit({ type: 'snore', fighter: me });
    }
    if (t < this.endAt) return;
    this.over = true;
    me.opponent.release();
    me.opponent.receive(this.throwOut, me);
  }
}
