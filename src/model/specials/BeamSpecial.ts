import * as THREE from 'three';
import { RING } from '../../data/config';
import type { AttackDef } from '../../data/attacks';
import type { BeamDef } from '../../data/specials';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

const MAX_LENGTH = 14;    // metres: past the ropes from anywhere in the ring
const HAND_HEIGHT = 1.3;  // where it leaves the body (same as a ki blast)
const REACH = 0.7;        // …and how far in front
const BODY = 0.35;        // half a body's width, added to the beam's own
const FINAL_SHARE = 0.4;  // part of the damage in the last hit

/** The default special: wind up, then a long beam that hits several times and knocks away. */
export class BeamSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** The beam: from `origin`, along `dir`, `length` metres so far. Follows the opponent until it fires. */
  readonly origin = new THREE.Vector3();
  readonly dir = new THREE.Vector3(1, 0, 0);
  length = 0;
  private hitsDone = 0;
  private maxLength = MAX_LENGTH;
  private readonly tick: AttackDef;
  private readonly final: AttackDef;

  constructor(readonly def: BeamDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.duration = def.chargeTime + def.fireTime + def.recovery;
    const base = { startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0, rapid: true, unblockable: true };
    this.tick = { ...base, id: 'beam', hit: 'light', stun: 0.35, push: 1.5, damage: (def.damage * (1 - FINAL_SHARE)) / (def.hits - 1) };
    this.final = { ...base, id: 'beamFinal', hit: 'heavy', rapid: false, damage: def.damage * FINAL_SHARE };
  }

  readonly cinematic = false;
  readonly takesOver = false;
  get pending() { return this.windingUp || this.firing; }
  get windingUp() { return this.t < this.def.chargeTime; }
  get firing() { return !this.windingUp && this.t < this.def.chargeTime + this.def.fireTime; }

  /** Its direction locks when it fires: a dash right then gets clear. */
  get dodgeNow() { return this.t >= this.def.chargeTime - 0.03 && this.t < this.def.chargeTime + 0.1; }

  start(me: FighterModel, host: FighterHost) {
    this.t = 0;
    this.length = 0;
    this.hitsDone = 0;
    this.aim(me);
    host.emit({ type: 'beamCharge', fighter: me });
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    const wasWindingUp = this.windingUp;
    this.t += dt;
    if (this.windingUp) { this.aim(me); return 'running'; }
    if (wasWindingUp) {
      this.aim(me); // locked from here on
      // shot downwards, it stops at the mat
      this.maxLength = this.dir.y < 0 ? Math.min(MAX_LENGTH, (this.origin.y - RING.matY) / -this.dir.y) : MAX_LENGTH;
      const body = this.origin.clone().addScaledVector(this.dir, -REACH), tip = this.origin.clone().addScaledVector(this.dir, this.maxLength);
      this.maxLength = Math.max(0, me.arena.reach(body, tip) * (this.maxLength + REACH) - REACH); // …or at a wall
      host.emit({ type: 'beamFire', fighter: me });
    }

    const { chargeTime, fireTime, hits, speed } = this.def;
    this.length = Math.min(this.maxLength, this.length + speed * dt);
    // hits are evenly spaced, the last one right at the end
    while (this.hitsDone < hits && this.t >= chargeTime + ((this.hitsDone + 1) * fireTime) / hits - 1e-6) {
      this.hitsDone++;
      if (this.touches(me.opponent)) me.opponent.receive(this.hitsDone === hits ? this.final : this.tick, me);
    }
    return this.t >= this.duration ? 'done' : 'running';
  }

  private aim(me: FighterModel) {
    this.origin.copy(me.pos); this.origin.y += HAND_HEIGHT;
    this.dir.copy(me.opponent.pos).sub(this.origin); this.dir.y += 1.1;
    if (this.dir.lengthSq() < 1e-6) this.dir.set(1, 0, 0);
    this.dir.normalize();
    this.origin.addScaledVector(this.dir, REACH);
  }

  private touches(f: FighterModel) {
    const to = f.pos.clone().sub(this.origin); to.y += 1.1;
    // from just behind the hands (someone right up against us) to the tip
    const along = THREE.MathUtils.clamp(to.dot(this.dir), -REACH, this.length);
    return to.addScaledVector(this.dir, -along).length() < this.def.width / 2 + BODY;
  }
}
