import * as THREE from 'three';
import type { AttackDef } from '../../data/attacks';
import type { AirRaidDef } from '../../data/specials';
import type { FighterHost, FighterModel } from '../FighterModel';
import { placeBeside } from '../arenas/ArenaRules';
import type { SpecialMove } from './SpecialMove';

/**
 * João's special, all of it a cutscene: a plane flies in with him at its side door.
 *  1. he throws missiles at the arena; each one hurts the opponent, wherever it lands
 *  2. he jumps out, opens a glider and comes down a few steps away from them
 * For the model he stands on the spot where he'll land all along; the plane and the flight are only drawn.
 */
export class AirRaidSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** Missiles that have left his hand, and missiles that have gone off. */
  thrown = 0;
  landed = 0;
  jumped = false;
  touchedDown = false;
  /** Where each missile lands. */
  readonly targets: THREE.Vector3[];
  private readonly missile: AttackDef;
  private readonly lastMissile: AttackDef;

  constructor(readonly def: AirRaidDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.duration = def.landAt + def.recovery;
    this.targets = def.missiles.map(() => new THREE.Vector3());
    const base = { startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0, unblockable: true, damage: def.damage / def.missiles.length };
    // only the last one can knock out: all five must be seen. `stun` lasts from any missile to the next
    this.missile = { ...base, id: 'missile', hit: 'light', stun: 0.6, push: 0, spares: true };
    this.lastMissile = { ...base, id: 'lastMissile', hit: 'launch' };
  }

  get cinematic() { return this.t < this.def.landAt; }
  readonly takesOver = true;
  get pending() { return this.landed < this.def.missiles.length; }
  readonly windingUp = false; // nobody can reach him up there

  start(me: FighterModel, host: FighterHost) {
    this.t = 0;
    this.thrown = this.landed = 0;
    this.jumped = this.touchedDown = false;
    const opp = me.opponent;
    opp.standInArena(); // shot out of the sky over the grass, a flyer would lose the match because of a cutscene
    me.standInArena();
    placeBeside(me.arena, opp.pos, me.pos.clone().sub(opp.pos), this.def.landDist, me.pos);
    me.pos.y = me.floor;

    const last = this.targets.length - 1;
    this.targets.forEach((at, i) => { // all round the opponent, and the last one on their head
      const a = i * 2.4;
      at.copy(opp.pos);
      if (i === last) return;
      at.x += Math.cos(a) * this.def.spread; at.z += Math.sin(a) * this.def.spread;
      me.arena.clampInside(at);
    });
    host.emit({ type: 'planePass', fighter: me });
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    const { missiles, jumpAt, landAt } = this.def;
    if (this.thrown < missiles.length && this.t >= missiles[this.thrown].throwAt) {
      this.thrown++;
      host.emit({ type: 'missileThrow', fighter: me });
    }
    if (this.landed < missiles.length && this.t >= missiles[this.landed].hitAt) this.explode(me, host);
    if (!this.jumped && this.t >= jumpAt) {
      this.jumped = true;
      host.emit({ type: 'gliderOpen', fighter: me });
    }
    if (!this.touchedDown && this.t >= landAt) {
      this.touchedDown = true;
      host.emit({ type: 'jumpLand', fighter: me });
    }
    return this.t >= this.duration ? 'done' : 'running';
  }

  private explode(me: FighterModel, host: FighterHost) {
    const opp = me.opponent, last = this.landed === this.targets.length - 1;
    host.emit({ type: 'missileHit', pos: this.targets[this.landed].clone() });
    this.landed++;
    opp.receive(last ? this.lastMissile : this.missile, me);
    if (last) { opp.vel.x = 0; opp.vel.z = 0; } // straight up: nobody is thrown out of the arena by something they couldn't avoid
  }
}
