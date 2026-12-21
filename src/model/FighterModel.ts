import * as THREE from 'three';
import { FLY, KI, MOVE, RING } from '../data/config';
import { ATTACKS, type AttackDef, type HitKind } from '../data/attacks';
import type { CharacterDef } from '../data/characters';
import type { FighterInput } from './FighterInput';
import { resolveStats, type FighterStats } from './FighterStats';
import type { MatchEvent } from './events';

// ============================================================
//  Fighter rules: state machine, physics, attacks, hits, ropes.
//  No drawing, no sound, no camera: it only emits events.
//  Drawing is view/FighterView.ts.
// ============================================================

export type State =
  | 'idle' | 'walk' | 'dash' | 'jump' | 'fly' | 'attack' | 'hitstun' | 'blockstun' | 'launched'
  | 'down' | 'getup' | 'block' | 'charge' | 'blast' | 'ko' | 'victory';

/** 'homing': flies at the opponent and stops in reach. 'evade': short burst sideways / away. */
export type DashKind = 'homing' | 'evade';

/** States in which a flyer stays up (no gravity) while `flying`. */
const HOVER_STATES = new Set<State>(['fly', 'dash', 'attack', 'blast', 'block', 'blockstun', 'charge']);

/** What a fighter can ask of the match it is in. */
export interface FighterHost {
  emit(e: MatchEvent): void;
  spawnBlast(owner: FighterModel): void;
}

const tmpV = new THREE.Vector3();
const tmpTo = new THREE.Vector3();

export class FighterModel {
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  /** Base numbers × this character's multipliers (see FighterStats.ts). */
  readonly stats: FighterStats;
  hp: number;
  ki = KI.start;
  state: State = 'idle';
  t = 0;
  attack: AttackDef | null = null;
  attackHit = false;
  queued: string | null = null;
  stun = 0;
  bounced = 0;
  ropeCooldown = 0;
  blastFired = false;
  /** In the air by choice (a flyer that took off). Cleared on landing or when hit. */
  flying = false;
  dashKind: DashKind = 'evade';
  private dashTravel = 0;
  opponent!: FighterModel;

  /** `index`: 0 = player 1, 1 = player 2. */
  constructor(readonly def: CharacterDef, readonly index: number, private host: FighterHost) {
    this.stats = resolveStats(def);
    this.hp = this.stats.maxHp;
  }

  get grounded() { return this.pos.y <= RING.matY + 0.0001; }
  get canAct() { return this.state === 'idle' || this.state === 'walk' || this.state === 'fly'; }
  get invulnerable() { return ['down', 'getup', 'ko', 'victory'].includes(this.state); }
  /** Gravity is off: flying, in a state that keeps a flyer up. */
  get hovering() { return this.flying && HOVER_STATES.has(this.state); }

  reset(x: number, z: number) {
    this.pos.set(x, RING.matY, z);
    this.vel.set(0, 0, 0);
    this.hp = this.stats.maxHp; this.ki = KI.start;
    this.flying = false;
    this.setState('idle');
  }

  setState(s: State) { this.state = s; this.t = 0; }

  /** Back to neutral after an action: standing, flying or falling. */
  private settle() { this.setState(this.grounded ? 'idle' : this.flying ? 'fly' : 'jump'); }

  private takeOff() {
    this.flying = true;
    this.setState('fly');
    this.host.emit({ type: 'takeoff', fighter: this });
  }

  private approach(target: THREE.Vector3, rate: number, dt: number) {
    const k = 1 - Math.exp(-rate * dt);
    this.vel.x += (target.x - this.vel.x) * k;
    this.vel.z += (target.z - this.vel.z) * k;
  }
  private friction(rate: number, dt: number) {
    const k = Math.exp(-rate * dt);
    this.vel.x *= k; this.vel.z *= k;
    if (this.flying) this.vel.y *= k; // in the air, flyers brake vertically too
  }

  startAttack(id: string) {
    this.attack = ATTACKS[id];
    this.attackHit = false;
    this.queued = null;
    this.setState('attack');
  }

  update(dt: number, inp: FighterInput) {
    this.t += dt;
    this.ropeCooldown -= dt;

    const opp = this.opponent;
    const toOpp = tmpV.subVectors(opp.pos, this.pos).setY(0);
    const dist = toOpp.length();
    const dirOpp = dist > 1e-4 ? toOpp.clone().divideScalar(dist) : new THREE.Vector3(1, 0, 0);

    const wish = new THREE.Vector3(inp.moveX, 0, inp.moveZ);
    if (wish.lengthSq() > 1) wish.normalize();
    const st = this.stats;

    switch (this.state) {
      case 'idle':
      case 'walk': {
        if (this.tryAct(inp, wish, dirOpp)) break;
        if (inp.jump) { this.vel.y = st.jumpVel; this.setState('jump'); this.host.emit({ type: 'jump', fighter: this }); break; }
        const moving = wish.lengthSq() > 0.01;
        this.approach(wish.clone().multiplyScalar(st.walkSpeed), moving ? MOVE.accel : MOVE.friction, dt);
        this.state = moving ? 'walk' : 'idle';
        break;
      }
      case 'fly': {
        if (this.tryAct(inp, wish, dirOpp)) break;
        const moving = wish.lengthSq() > 0.01;
        this.approach(wish.clone().multiplyScalar(st.flySpeed), moving ? MOVE.accel : MOVE.friction, dt);
        const vy = inp.ascend ? st.riseSpeed : inp.descend ? -st.fallSpeed : 0;
        this.vel.y += (vy - this.vel.y) * (1 - Math.exp(-FLY.vAccel * dt));
        break; // touching the mat lands (see land())
      }
      case 'dash':
        if (this.dashKind === 'homing') { this.updateHoming(inp, dt); break; }
        this.friction(2, dt);
        if (inp.punch) { this.startAttack('jab'); break; }
        if (inp.kick) { this.startAttack('kick'); break; }
        if (this.t > MOVE.dashTime) this.settle();
        break;
      case 'jump':
        this.vel.x += wish.x * MOVE.airControl * dt;
        this.vel.z += wish.z * MOVE.airControl * dt;
        if (inp.punch) this.startAttack('jab');
        else if (inp.kick) this.startAttack('kick');
        else if (this.def.canFly) {
          // flyers: keep holding jump (once the jump slows to rise speed) or tap it again → fly
          if (inp.dash) { this.flying = true; this.startDash(wish, dirOpp); }
          else if (inp.jump || (inp.ascend && this.vel.y <= st.riseSpeed)) this.takeOff();
        }
        break;
      case 'block':
        this.friction(14, dt);
        if (!inp.block) this.settle();
        break;
      case 'charge':
        this.friction(14, dt);
        this.ki = Math.min(KI.max, this.ki + st.kiChargeRate * dt);
        if (!inp.charge) this.settle();
        break;
      case 'blast':
        this.friction(12, dt);
        if (this.t > 0.16 && !this.blastFired) { this.blastFired = true; this.host.spawnBlast(this); }
        if (this.t > 0.45) this.settle();
        break;
      case 'attack':
        this.updateAttack(dt, inp, dist, dirOpp);
        break;
      case 'hitstun':
      case 'blockstun':
        this.friction(6, dt);
        if (this.t > this.stun && (this.grounded || this.flying)) this.settle();
        break;
      case 'launched':
        if (this.grounded) this.friction(8, dt);
        break;
      case 'down':
        this.friction(9, dt);
        if (this.t > 0.7) this.setState('getup');
        break;
      case 'getup':
        if (this.t > 0.32) this.setState('idle');
        break;
      case 'ko':
        if (this.grounded) this.friction(6, dt);
        break;
      case 'victory':
        this.friction(10, dt);
        break;
    }

    // --- physics (hovering flyers steer vel.y themselves: no gravity)
    if (!this.hovering && (!this.grounded || this.vel.y > 0)) this.vel.y -= MOVE.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.flying && this.pos.y > RING.matY + FLY.maxHeight) {
      this.pos.y = RING.matY + FLY.maxHeight;
      if (this.vel.y > 0) this.vel.y = 0;
    }
    if (this.pos.y < RING.matY) this.land();

    this.ropes();

    // ki trickles in slowly
    this.ki = Math.min(KI.max, this.ki + dt * 1.2);
  }

  private land() {
    const impact = -this.vel.y;
    this.pos.y = RING.matY;
    if (this.state === 'launched' || this.state === 'ko') {
      if (impact > 5 && this.bounced < 1) {
        this.vel.y = impact * 0.32;
        this.vel.x *= 0.6; this.vel.z *= 0.6;
        this.bounced++;
        this.host.emit({ type: 'land', fighter: this, hard: true });
      } else {
        this.vel.y = 0;
        if (this.state === 'launched') this.setState('down');
        this.host.emit({ type: 'land', fighter: this, hard: false });
      }
    } else {
      this.vel.y = 0;
      this.flying = false; // touching down ends flight (an attack or dash carries on, on the ground)
      if (this.state === 'jump' || this.state === 'fly') { this.setState('idle'); this.host.emit({ type: 'jumpLand', fighter: this }); }
    }
  }

  /** Buttons that start an action from neutral (standing, walking or flying). */
  private tryAct(inp: FighterInput, wish: THREE.Vector3, dirOpp: THREE.Vector3): boolean {
    if (inp.punch) { this.startAttack('jab'); return true; }
    if (inp.kick) { this.startAttack('kick'); return true; }
    if (inp.ki && this.ki >= KI.blastCost) { this.ki -= KI.blastCost; this.blastFired = false; this.setState('blast'); return true; }
    if (inp.dash) { this.startDash(wish, dirOpp); return true; }
    if (inp.block) { this.setState('block'); return true; }
    if (inp.charge) { this.setState('charge'); return true; }
    return false;
  }

  /** No direction or toward the opponent → homing dash. Sideways / away → evasive burst. */
  private startDash(wish: THREE.Vector3, dirOpp: THREE.Vector3) {
    const len = wish.length();
    const homing = len < 0.2 || wish.dot(dirOpp) / len > MOVE.homingCone;
    this.dashKind = homing ? 'homing' : 'evade';
    this.dashTravel = 0;
    this.queued = null;
    this.setState('dash');
    if (homing) {
      // a flyer chases an airborne opponent up into the air
      if (this.def.canFly && !this.opponent.grounded) this.flying = true;
      if (this.aimHoming() <= 0) this.vel.multiplyScalar(0.12); // already in reach
    } else {
      this.vel.x = (wish.x / len) * this.stats.dashSpeed; this.vel.z = (wish.z / len) * this.stats.dashSpeed;
      if (this.flying) this.vel.y = 0;
    }
    this.host.emit({ type: 'dash', fighter: this, homing });
  }

  /** Point the homing dash at the opponent. Returns how far is left before it should stop. */
  private aimHoming(): number {
    const to = tmpTo.subVectors(this.opponent.pos, this.pos);
    if (!this.flying) to.y = 0; // on foot: stay on the mat
    const left = Math.min(to.length() - MOVE.homingStopDist, MOVE.homingMaxDist - this.dashTravel);
    this.vel.copy(to.normalize()).multiplyScalar(this.stats.homingSpeed);
    return left;
  }

  private updateHoming(inp: FighterInput, dt: number) {
    // an attack pressed mid-flight comes out on arrival (dash → punch, like Budokai)
    if (inp.punch) this.queued = 'jab';
    else if (inp.kick) this.queued = 'kick';

    const left = this.aimHoming(); // re-aim every step: it follows a moving opponent
    const stepLen = this.stats.homingSpeed * dt;
    if (left > stepLen) { this.dashTravel += stepLen; return; }

    // arrived (or out of range): stop dead with a little carry, ready to hit
    this.vel.multiplyScalar(0.12);
    if (this.flying) this.vel.y = 0;
    const q = this.queued;
    if (q) this.startAttack(q); else this.settle();
  }

  private ropes() {
    const lim = RING.inner;
    const flying = this.state === 'launched' || this.state === 'ko' || this.state === 'hitstun';
    for (const axis of ['x', 'z'] as const) {
      const p = this.pos[axis];
      if (Math.abs(p) <= lim) continue;
      const sign = Math.sign(p);
      const out = this.vel[axis] * sign; // speed going outward
      this.pos[axis] = sign * lim;
      if (flying && out > 4 && this.ropeCooldown <= 0 && this.pos.y < RING.matY + 1.8) {
        // WWE rope rebound — fly back into the ring
        this.vel[axis] = -this.vel[axis] * 0.85;
        if (this.vel.y < 1.5) this.vel.y = 1.5;
        this.ropeCooldown = 0.35;
        this.host.emit({ type: 'rope', fighter: this, speed: out });
      } else if (out > 0) {
        this.vel[axis] = 0;
      }
    }
  }

  private updateAttack(dt: number, inp: FighterInput, dist: number, dirOpp: THREE.Vector3) {
    const a = this.attack!;
    const t = this.t;
    if (t < a.startup) {
      if (dist > 0.95) this.approach(dirOpp.clone().multiplyScalar(a.lunge), 30, dt);
      else this.friction(20, dt);
      if (this.flying) {
        // in the air, also lunge up/down to the opponent's height
        const vy = THREE.MathUtils.clamp((this.opponent.pos.y - this.pos.y) * 8, -a.lunge * 1.5, a.lunge * 1.5);
        this.vel.y += (vy - this.vel.y) * (1 - Math.exp(-30 * dt));
      }
    } else {
      this.friction(12, dt);
    }
    if (t - dt < a.startup && t >= a.startup) this.host.emit({ type: 'swing', fighter: this });

    // hit check during active frames
    const opp = this.opponent;
    if (!this.attackHit && t >= a.startup && t < a.startup + a.active) {
      if (dist < a.range && Math.abs(opp.pos.y - this.pos.y) < 1.2) {
        const r = opp.receive(a, this);
        if (r !== 'miss') { this.attackHit = true; this.ki = Math.min(KI.max, this.ki + a.kiGain); }
      }
    }

    // buffer the next hit of the combo
    if (inp.punch && a.next) this.queued = a.next;
    if (inp.kick && (a.id === 'jab' || a.id === 'cross')) this.queued = 'kick';
    if (this.queued && t >= a.startup + a.active * 0.7) { this.startAttack(this.queued); return; }

    if (t >= a.startup + a.active + a.recovery) this.settle();
  }

  /** Called by the attacker (or a ki blast) when a hit connects. */
  receive(a: AttackDef, from: FighterModel): 'miss' | 'block' | 'hit' {
    if (this.invulnerable) return 'miss';
    const away = new THREE.Vector3().subVectors(this.pos, from.pos).setY(0);
    if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
    away.normalize();

    if (this.state === 'block' || this.state === 'blockstun') {
      this.hp = Math.max(1, this.hp - a.damage * 0.12);
      this.vel.x = away.x * 3; this.vel.z = away.z * 3;
      this.stun = 0.18; this.setState('blockstun');
      this.host.emit({ type: 'hit', attacker: from, victim: this, kind: 'block' });
      return 'block';
    }

    this.hp -= a.damage * from.stats.power;
    this.attack = null;
    this.flying = false; // a real hit knocks a flyer out of the sky
    const airborne = !this.grounded || this.state === 'launched';

    if (this.hp <= 0) {
      this.hp = 0;
      this.vel.set(away.x * 7.5, 8, away.z * 7.5);
      this.bounced = 0;
      this.setState('ko');
      this.host.emit({ type: 'hit', attacker: from, victim: this, kind: 'ko' });
      return 'hit';
    }

    const kind: HitKind = a.hit;
    if (airborne && kind === 'light') {
      // juggle: keep them in the air
      this.vel.set(away.x * 2.5, 5, away.z * 2.5);
      this.bounced = 0;
      this.setState('launched');
    } else if (kind === 'light') {
      this.vel.x = away.x * 2.4; this.vel.z = away.z * 2.4;
      this.stun = 0.34;
      this.setState('hitstun');
    } else if (kind === 'heavy') {
      this.vel.set(away.x * 8, 3.8, away.z * 8);
      this.bounced = 0;
      this.setState('launched');
    } else {
      this.vel.set(away.x * 4, 9.5, away.z * 4);
      this.bounced = 0;
      this.setState('launched');
    }
    this.host.emit({ type: 'hit', attacker: from, victim: this, kind });
    return 'hit';
  }
}
