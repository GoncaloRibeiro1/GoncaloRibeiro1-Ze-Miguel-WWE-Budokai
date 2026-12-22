import * as THREE from 'three';
import { COMBO, FLY, KI, MOVE, RECOVER, RING } from '../data/config';
import { ATTACKS, STRING_START, type AttackDef, type AttackId, type HitKind } from '../data/attacks';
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

type Button = 'P' | 'K';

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
  /** P/K presses waiting to continue the string (oldest first, at most COMBO.buffer). */
  buffer: Button[] = [];
  stun = 0;
  bounced = 0;
  ropeCooldown = 0;
  blastFired = false;
  /** In the air by choice (a flyer that took off). Cleared on landing or when hit. */
  flying = false;
  dashKind: DashKind = 'evade';
  /** Hits taken in the current combo, and their total damage (reset when a new combo starts). */
  comboHits = 0;
  comboDamage = 0;
  /** Reversal: seconds left on an armed press, which button armed it, and the anti-mash lockout. */
  private reversalT = 0;
  private reversalWith: Button | 'B' = 'B';
  private reversalLock = 0;
  private blockWas = false;
  /** Steps simulated so far: tells whether the opponent has already been updated this step. */
  private steps = 0;
  private dashTravel = 0;
  /** A button was pressed while down: get up as soon as RECOVER.quickRiseAfter allows. */
  private quickRise = false;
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
    this.comboHits = 0; this.comboDamage = 0;
    this.reversalT = 0; this.reversalLock = 0;
    this.quickRise = false;
    this.setState('idle');
  }

  setState(s: State) { this.state = s; this.t = 0; }

  /** Back to neutral after an action: standing, flying or falling. */
  private settle() {
    this.buffer.length = 0;
    this.setState(this.grounded ? 'idle' : this.flying ? 'fly' : 'jump');
  }

  /** Remember a P/K press for the string (mashing faster than the string loses nothing). */
  private bufferPress(inp: FighterInput) {
    const b: Button | null = inp.punch ? 'P' : inp.kick ? 'K' : null;
    if (b && this.buffer.length < COMBO.buffer) this.buffer.push(b);
  }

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

  startAttack(id: AttackId) {
    this.attack = ATTACKS[id];
    this.attackHit = false;
    this.setState('attack');
  }

  update(dt: number, inp: FighterInput) {
    this.steps++;
    this.t += dt;
    this.ropeCooldown -= dt;
    const blockPressed = inp.block && !this.blockWas; // block is a held button: find its press
    this.blockWas = inp.block;
    if (this.reversalT > 0) {
      this.reversalT -= dt;
      if (this.reversalT <= 0) this.reversalLock = COMBO.reversalLockout; // armed for nothing: wait
    } else if (this.reversalLock > 0) this.reversalLock -= dt;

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
        if (inp.punch) { this.startAttack(STRING_START.P); break; }
        if (inp.kick) { this.startAttack(STRING_START.K); break; }
        if (this.t > MOVE.dashTime) this.settle();
        break;
      case 'jump':
        this.vel.x += wish.x * MOVE.airControl * dt;
        this.vel.z += wish.z * MOVE.airControl * dt;
        if (inp.punch) this.startAttack(STRING_START.P);
        else if (inp.kick) this.startAttack(STRING_START.K);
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
        if (this.t > KI.blastFireAt && !this.blastFired) { this.blastFired = true; this.host.spawnBlast(this); }
        if (this.t > KI.blastEnd) this.settle();
        break;
      case 'attack':
        this.updateAttack(dt, inp, dist, dirOpp);
        break;
      case 'hitstun':
      case 'blockstun':
        if (this.state === 'hitstun') this.armReversal(inp, blockPressed);
        this.friction(6, dt);
        if (this.t > this.stun && (this.grounded || this.flying)) this.settle();
        break;
      case 'launched':
        if (this.grounded) this.friction(8, dt);
        break;
      case 'down':
        this.friction(9, dt);
        // quick rise: a button gets you up sooner (it remembers a press made before quickRiseAfter)
        if (inp.punch || inp.kick || inp.jump || inp.dash || inp.ki || blockPressed) this.quickRise = true;
        if (this.t > RECOVER.downTime || (this.quickRise && this.t >= RECOVER.quickRiseAfter)) {
          const early = this.t <= RECOVER.downTime;
          this.quickRise = false;
          this.setState('getup');
          if (early) this.host.emit({ type: 'quickRise', fighter: this });
        }
        break;
      case 'getup':
        if (this.t > RECOVER.getupTime) this.setState('idle');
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
    if (inp.punch) { this.startAttack(STRING_START.P); return true; }
    if (inp.kick) { this.startAttack(STRING_START.K); return true; }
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
    this.buffer.length = 0;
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
    this.bufferPress(inp);

    const left = this.aimHoming(); // re-aim every step: it follows a moving opponent
    const stepLen = this.stats.homingSpeed * dt;
    if (left > stepLen) { this.dashTravel += stepLen; return; }

    // arrived (or out of range): stop dead with a little carry, ready to hit
    this.vel.multiplyScalar(0.12);
    if (this.flying) this.vel.y = 0;
    const b = this.buffer.shift();
    if (b) this.startAttack(STRING_START[b]); else this.settle();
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
        if (this.clashesWith(opp, dist, dt)) { this.clash(); return; }
        const r = opp.receive(a, this);
        if (r === 'block' || r === 'hit') { this.attackHit = true; this.ki = Math.min(KI.max, this.ki + a.kiGain); }
        if (this.state !== 'attack') return; // reversed: receive() stunned us
      }
    }

    // buffer the next hit of the string (data/attacks.ts: next.P / next.K)
    this.bufferPress(inp);
    if (this.buffer.length && t >= a.chain) {
      const next = a.next?.[this.buffer.shift()!];
      if (next) { this.startAttack(next); return; }
      this.buffer.length = 0; // a finisher ends the string: drop extra presses
    }

    if (t >= a.startup + a.active + a.recovery) this.settle();
  }

  // ---------------- counters, reversals, clashes ----------------

  /** In hitstun: ONE clean P / K / block press arms the reversal window. Any other press
   *  while armed or locked out (mashing) disarms and restarts the lockout. */
  private armReversal(inp: FighterInput, blockPressed: boolean) {
    const b = inp.punch ? 'P' : inp.kick ? 'K' : blockPressed ? 'B' : null;
    if (!b) return;
    if (this.reversalT > 0 || this.reversalLock > 0) {
      this.reversalT = 0;
      this.reversalLock = COMBO.reversalLockout;
      return;
    }
    this.reversalT = COMBO.reversalWindow;
    this.reversalWith = b;
  }

  /** Winding up (attack startup or ki blast before it fires): a hit now is a COUNTER. */
  private get windingUp() {
    if (this.state === 'attack') return this.t < this.attack!.startup;
    return this.state === 'blast' && this.t < KI.blastFireAt;
  }

  /** My hit is landing; does theirs go active at (nearly) the same moment, in their range too? */
  private clashesWith(opp: FighterModel, dist: number, dt: number) {
    const o = opp.attack;
    if (opp.state !== 'attack' || !o || opp.attackHit) return false;
    // their clock as of THIS step (P1 runs before P2, so P2's clock may still be one step behind)
    const oppT = opp.t + (this.steps - opp.steps) * dt;
    return Math.abs(o.startup - oppT) <= COMBO.clashWindow && dist < o.range;
  }

  /** Fists meet: nobody is hurt, both strings end, both recoil apart. */
  private clash() {
    const opp = this.opponent;
    for (const [f, other] of [[this, opp], [opp, this]] as const) {
      const away = tmpTo.subVectors(f.pos, other.pos).setY(0);
      if (away.lengthSq() < 1e-6) away.set(f === this ? -1 : 1, 0, 0);
      away.normalize().multiplyScalar(COMBO.clashPush);
      f.vel.x = away.x; f.vel.z = away.z;
      f.attack = null; f.buffer.length = 0;
      f.stun = COMBO.clashStun; f.setState('blockstun');
    }
    this.host.emit({ type: 'clash', a: this, b: opp });
  }

  /** The armed reversal catches `from`'s hit: cancel it, stun them, and (on P/K) hit back at once. */
  private reverse(from: FighterModel) {
    this.ki -= COMBO.reversalKi;
    this.reversalT = 0;
    this.comboHits = 0; this.comboDamage = 0;
    from.attack = null; from.buffer.length = 0;
    from.comboHits = 0; from.comboDamage = 0; // our next hit starts a fresh combo on them
    from.vel.x *= 0.2; from.vel.z *= 0.2;
    from.stun = COMBO.reversalStun; from.setState('hitstun');
    this.host.emit({ type: 'reversal', fighter: this, attacker: from });
    const b = this.reversalWith;
    this.settle();
    if (b !== 'B') this.startAttack(STRING_START[b]);
  }

  /** Called by the attacker (or a ki blast) when a hit connects. */
  receive(a: AttackDef, from: FighterModel): 'miss' | 'block' | 'hit' | 'reversed' {
    if (this.invulnerable) return 'miss';

    // reversal: only a melee hit (not a ki blast), while armed and with the ki to pay
    const melee = from.state === 'attack' && from.attack === a;
    if (this.state === 'hitstun' && melee && this.reversalT > 0 && this.ki >= COMBO.reversalKi) {
      this.reverse(from);
      return 'reversed';
    }

    const away = new THREE.Vector3().subVectors(this.pos, from.pos).setY(0);
    if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
    away.normalize();

    if (this.state === 'block' || this.state === 'blockstun') {
      this.hp = Math.max(1, this.hp - a.damage * 0.12);
      this.vel.x = away.x * 3; this.vel.z = away.z * 3;
      this.stun = 0.18; this.setState('blockstun');
      this.comboHits = 0; this.comboDamage = 0;
      this.host.emit({ type: 'hit', attacker: from, victim: this, kind: 'block', combo: 0, comboDamage: 0, counter: false });
      return 'block';
    }

    // counter-hit: caught winding up → bonus damage (their attack is cancelled below)
    const counter = this.windingUp;
    const damage = a.damage * from.stats.power * (counter ? COMBO.counterDamage : 1);

    // combo: hits taken in a row without getting back to neutral
    const comboed = this.state === 'hitstun' || this.state === 'launched';
    this.comboHits = comboed ? this.comboHits + 1 : 1;
    this.comboDamage = (comboed ? this.comboDamage : 0) + damage;
    const info = { combo: this.comboHits, comboDamage: this.comboDamage, counter };

    this.hp -= damage;
    this.attack = null;
    this.buffer.length = 0;
    this.flying = false; // a real hit knocks a flyer out of the sky
    const airborne = !this.grounded || this.state === 'launched';

    if (this.hp <= 0) {
      this.hp = 0;
      this.vel.set(away.x * 7.5, 8, away.z * 7.5);
      this.bounced = 0;
      this.setState('ko');
      this.host.emit({ type: 'hit', attacker: from, victim: this, kind: 'ko', ...info });
      return 'hit';
    }

    const kind: HitKind = a.hit;
    if (airborne && kind === 'light') {
      // juggle: keep them in the air
      this.vel.set(away.x * 2.5, 5, away.z * 2.5);
      this.bounced = 0;
      this.setState('launched');
    } else if (kind === 'light') {
      // mid-string hit: small push, victim stays in range for the next one
      const push = a.push ?? 2.4;
      this.vel.x = away.x * push; this.vel.z = away.z * push;
      this.stun = (a.stun ?? 0.34) + (counter ? COMBO.counterStun : 0);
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
    this.host.emit({ type: 'hit', attacker: from, victim: this, kind, ...info });
    return 'hit';
  }
}
