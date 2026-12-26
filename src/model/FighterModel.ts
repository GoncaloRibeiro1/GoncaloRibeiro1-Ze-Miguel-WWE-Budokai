import * as THREE from 'three';
import { COMBO, FLY, KI, MOVE, RECOVER, RING, SPECIAL_CLASH, TELEPORT, TRANSFORM } from '../data/config';
import { ATTACKS, STRING_START, type AttackDef, type AttackId, type HitKind } from '../data/attacks';
import type { CharacterDef } from '../data/characters';
import type { FighterInput } from './FighterInput';
import { resolveStats, type FighterStats } from './FighterStats';
import type { MatchEvent } from './events';
import type { BlastClashModel } from './BlastClashModel';
import type { ButtonRace } from './ButtonRace';
import type { KiFieldModel } from './KiFieldModel';
import type { DrunkDef, FieldDef } from '../data/specials';
import { createSpecial } from './specials';
import { placeBeside, type ArenaRules } from './arenas/ArenaRules';
import type { SpecialMove } from './specials/SpecialMove';

// ============================================================
//  Fighter rules: state machine, physics, attacks, hits.
//  What the edge of the arena does is in model/arenas.
//  No drawing, no sound, no camera: it only emits events.
//  Drawing is view/FighterView.ts.
// ============================================================

export type State =
  | 'idle' | 'walk' | 'dash' | 'jump' | 'fly' | 'attack' | 'hitstun' | 'blockstun' | 'launched'
  | 'pinned' | 'down' | 'getup' | 'block' | 'charge' | 'blast' | 'calling' | 'special' | 'transform' | 'vanish' | 'turn' | 'ko' | 'victory';

/** 'homing': flies at the opponent and stops in reach. 'evade': short burst sideways / away. */
export type DashKind = 'homing' | 'evade';

/** States in which a flyer stays up (no gravity) while `flying`. */
const HOVER_STATES = new Set<State>(['fly', 'dash', 'attack', 'blast', 'calling', 'special', 'transform', 'block', 'blockstun', 'charge', 'vanish', 'turn']);

/** States in which a fresh block press arms a teleport (mid-attack: only once the swing is over, see `committed`). */
const TELEPORT_STATES = new Set<State>(['idle', 'walk', 'fly', 'block', 'blockstun', 'hitstun', 'attack', 'turn']);

/** Entering one of these ends having your back turned. */
const FACE_AGAIN = new Set<State>(['launched', 'pinned', 'down', 'vanish', 'transform', 'ko', 'victory']);

/** What a fighter can ask of the match it is in. */
export interface FighterHost {
  emit(e: MatchEvent): void;
  spawnBlast(owner: FighterModel): void;
  /** Sets the middle of the ring on fire. One at a time: a new one replaces the old. */
  spawnField(owner: FighterModel, def: FieldDef): KiFieldModel;
  readonly field: KiFieldModel | null;
  readonly clash: BlastClashModel | null;
  readonly race: ButtonRace | null;
  readonly arena: ArenaRules;
  /** `f` touched the ground outside the platform. */
  ringOut(f: FighterModel): void;
}

/** All that changes when a fighter transforms. */
interface Form {
  readonly def: CharacterDef;
  readonly stats: FighterStats;
  readonly special: SpecialMove;
}

type Button = 'P' | 'K';
/** What to do once turned round. */
type AfterTurn = AttackId | 'dash' | 'ki' | 'special' | null;

const tmpV = new THREE.Vector3();
const tmpTo = new THREE.Vector3();

/** Where hits, blasts and beams land. */
export const chest = (f: FighterModel) => new THREE.Vector3(f.pos.x, f.pos.y + 1.1, f.pos.z);

export class FighterModel {
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  /** As they start the fight, and what they can turn into (the same special: the same object). */
  private readonly base: Form;
  private readonly next: Form | null;
  private form: Form;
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
  /** Air hits taken in the current combo, and whether a launcher already hit in it. */
  private airHits = 0;
  private wasLaunched = false;
  /** A dash / ki blast press waiting to cancel the current hit; one dash cancel per combo. */
  private cancelInto: 'dash' | 'ki' | null = null;
  private dashCancelled = false;
  /** Set while our back is turned (someone teleported behind us): the direction we still face.
   *  null = facing the opponent, as usual. */
  awayDir: THREE.Vector3 | null = null;
  private afterTurn: AfterTurn = null;
  /** Reversal (P/K) and teleport (B): seconds left on an armed press, which button armed it, and the anti-mash lockout. */
  private reversalT = 0;
  private reversalWith: Button | 'B' = 'B';
  private reversalLock = 0;
  private blockWas = false;
  /** Steps simulated so far: tells whether the opponent has already been updated this step. */
  private steps = 0;
  private dashTravel = 0;
  /** A button was pressed while down: get up as soon as RECOVER.quickRiseAfter allows. */
  private quickRise = false;
  /** Rounds had at Leo's bar this fight, and what the last one did to us (`drunkT` = seconds left of it). */
  private rounds = 0;
  private drunkT = 0;
  private drunkness: DrunkDef | null = null;
  opponent!: FighterModel;

  /** `index`: 0 = player 1, 1 = player 2. */
  constructor(def: CharacterDef, readonly index: number, private host: FighterHost) {
    this.form = this.base = { def, stats: resolveStats(def), special: createSpecial(def.special) };
    const to = def.form;
    this.next = to ? { def: to, stats: resolveStats(to), special: to.special === def.special ? this.base.special : createSpecial(to.special) } : null;
    this.hp = this.stats.maxHp;
  }

  get def() { return this.form.def; }
  /** Base numbers × this character's multipliers (see FighterStats.ts). */
  get stats() { return this.form.stats; }
  /** The special attack; it runs while state is 'special'. */
  get special() { return this.form.special; }
  /** The special of every form (two forms may share one). */
  get specials() { return [this.base, this.next].flatMap((f) => (f ? { id: f.def.special, special: f.special } : [])); }

  /** There is a form left to turn into. */
  get hasForm() { return !!this.next && this.form === this.base; }
  get transformed() { return this.form === this.next; }
  get transforming() { return this.state === 'transform'; }
  /** Not while a special of the opponent's is on its way: it would be a free escape from it. */
  get canTransform() {
    const { state, special, cutscene } = this.opponent;
    return this.hasForm && this.ki >= KI.max && !cutscene && state !== 'calling' && !(state === 'special' && special.pending);
  }

  /** The burning middle of the ring, if there is one (whoever lit it). */
  get field() { return this.host.field; }
  /** Two ki blasts pushing against each other, if that is going on. */
  get blastClash() { return this.host.clash; }
  /** The button race of a clash (blasts or specials), if there is one. */
  get race() { return this.host.race; }
  get drunk() { return this.drunkT > 0; }
  /** Seconds of it left. */
  get drunkLeft() { return this.drunkT; }
  /** How fast punches and kicks play out, 1 = normal. */
  private get pace() { return this.drunk && this.state === 'attack' ? this.drunkness!.attack : 1; }
  get arena() { return this.host.arena; }
  /** Height of the ground below us. */
  get floor() { return this.arena.floorAt(this.pos); }
  get grounded() { return this.pos.y <= this.floor + 0.0001; }
  get canAct() { return this.state === 'idle' || this.state === 'walk' || this.state === 'fly'; }
  get invulnerable() { return this.cutscene || (this.state === 'special' && !!this.special.untouchable) || ['calling', 'pinned', 'down', 'getup', 'vanish', 'ko', 'victory'].includes(this.state); }
  /** In the cutscene of a special. */
  get cinematic() { return this.state === 'special' && this.special.cinematic; }
  /** The whole fight is watching us: we can't be touched and the opponent can't do anything. */
  get cutscene() { return this.cinematic || this.transforming; }
  /** Gravity is off: flying, in a state that keeps a flyer up. */
  get hovering() { return this.flying && HOVER_STATES.has(this.state); }

  reset(x: number, z: number) {
    this.pos.set(x, RING.matY, z);
    this.vel.set(0, 0, 0);
    this.form = this.base;
    this.hp = this.stats.maxHp; this.ki = KI.start;
    this.flying = false;
    this.comboHits = 0; this.comboDamage = 0;
    this.reversalT = 0; this.reversalLock = 0;
    this.quickRise = false;
    this.rounds = this.drunkT = 0;
    this.awayDir = null;
    this.setState('idle');
  }

  setState(s: State) {
    this.state = s; this.t = 0;
    if (FACE_AGAIN.has(s)) this.awayDir = null;
  }

  /** Back turned: turn round first, then do `then`. Every action aimed at the opponent goes through here. */
  private startTurn(then: AfterTurn) {
    this.attack = null;
    this.buffer.length = 0;
    this.afterTurn = then;
    this.setState('turn');
  }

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
    if (this.awayDir) { this.startTurn(id); return; }
    this.attack = ATTACKS[id];
    this.attackHit = false;
    this.cancelInto = null;
    this.setState('attack');
  }

  update(dt: number, inp: FighterInput) {
    this.steps++;
    this.t += dt * this.pace;
    if (this.drunk) {
      if (!this.cutscene && !this.opponent.cutscene) this.drunkT -= dt;
      inp = { ...inp, moveX: -inp.moveX, moveZ: -inp.moveZ };
    }
    this.ropeCooldown -= dt;
    const blockPressed = inp.block && !this.blockWas; // block is a held button: find its press
    this.blockWas = inp.block;
    if (this.reversalT > 0) {
      this.reversalT -= dt;
      if (this.reversalT <= 0) this.reversalLock = COMBO.reversalLockout; // armed for nothing: wait
    } else if (this.reversalLock > 0) this.reversalLock -= dt;

    if (blockPressed && TELEPORT_STATES.has(this.state) && !this.committed) this.arm('B');

    const opp = this.opponent;
    const toOpp = tmpV.subVectors(opp.pos, this.pos).setY(0);
    const dist = toOpp.length();
    const dirOpp = dist > 1e-4 ? toOpp.clone().divideScalar(dist) : new THREE.Vector3(1, 0, 0);

    if (this.awayDir && this.awayDir.dot(dirOpp) > 0.3) this.awayDir = null; // they walked back into view

    const wish = new THREE.Vector3(inp.moveX, 0, inp.moveZ);
    if (wish.lengthSq() > 1) wish.normalize();
    const st = this.stats, walk = this.drunk ? this.drunkness!.walk : 1;

    switch (this.state) {
      case 'idle':
      case 'walk': {
        if (!this.grounded) { this.setState('jump'); break; } // walked off the platform
        if (this.tryAct(inp, wish, dirOpp)) break;
        if (inp.jump) { this.vel.y = st.jumpVel; this.setState('jump'); this.host.emit({ type: 'jump', fighter: this }); break; }
        const moving = wish.lengthSq() > 0.01;
        this.approach(wish.clone().multiplyScalar(st.walkSpeed * walk), moving ? MOVE.accel : MOVE.friction, dt);
        this.state = moving ? 'walk' : 'idle';
        break;
      }
      case 'fly': {
        if (this.tryAct(inp, wish, dirOpp)) break;
        const moving = wish.lengthSq() > 0.01;
        this.approach(wish.clone().multiplyScalar(st.flySpeed * walk), moving ? MOVE.accel : MOVE.friction, dt);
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
        if (this.wantsForm(inp)) { if (this.canTransform) this.startTransform(); }
        else if (inp.ki && this.canCallSpecial) this.startSpecial();
        else if (!inp.charge) this.settle();
        break;
      case 'blast':
        this.friction(12, dt);
        if (this.t > KI.blastFireAt && !this.blastFired) { this.blastFired = true; this.host.spawnBlast(this); }
        if (this.t > KI.blastEnd) this.settle();
        break;
      case 'calling': // the match stands still: see Match.stepCall
        break;
      case 'special':
        this.friction(12, dt);
        if (this.special.update(dt, this, this.host) === 'done') this.settle();
        break;
      case 'transform':
        this.friction(14, dt);
        if (this.hasForm && this.t >= TRANSFORM.burstAt) this.changeForm();
        if (this.t >= TRANSFORM.time) this.settle();
        break;
      case 'attack':
        this.updateAttack(dt, inp, dist, dirOpp);
        break;
      case 'hitstun':
      case 'blockstun':
        if (this.state === 'hitstun') this.armReversal(inp);
        this.friction(6, dt);
        if (this.t > this.stun && (this.grounded || this.flying)) { this.awayDir = null; this.settle(); }
        break;
      case 'turn': {
        this.friction(14, dt);
        if (!this.afterTurn) this.afterTurn = inp.punch ? STRING_START.P : inp.kick ? STRING_START.K : null;
        if (this.t < TELEPORT.turnTime) break;
        const then = this.afterTurn;
        this.awayDir = null;
        this.settle();
        if (then === 'dash') this.startDash(wish, dirOpp);
        else if (then === 'ki') { if (this.ki >= KI.blastCost) this.startBlast(); }
        else if (then === 'special') { if (this.canCallSpecial) this.startSpecial(); }
        else if (then) this.startAttack(then);
        break;
      }
      case 'vanish': {
        this.bufferPress(inp); // an attack pressed while gone comes out on reappearing
        if (this.t < TELEPORT.vanishTime) break;
        const b = this.buffer.shift();
        this.settle();
        if (b) this.startAttack(STRING_START[b]);
        break;
      }
      case 'launched':
        if (this.grounded) this.friction(8, dt);
        break;
      case 'pinned': // until release()
        this.vel.set(0, 0, 0);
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
    const onFeet = this.grounded;
    this.pos.addScaledVector(this.vel, dt);
    if (this.flying && this.pos.y > RING.matY + FLY.maxHeight) {
      this.pos.y = RING.matY + FLY.maxHeight;
      if (this.vel.y > 0) this.vel.y = 0;
    }
    if (onFeet) this.keepInArena(true); // before landing: whoever stops at the edge never left the ground
    if (this.pos.y < this.floor) this.land();
    if (!onFeet) this.keepInArena(false);

    // ki trickles in slowly (not in cutscenes: a long one would pay for itself)
    if (!this.cutscene && !this.opponent.cutscene) this.ki = Math.min(KI.max, this.ki + dt * 1.2);
  }

  private land() {
    const impact = -this.vel.y;
    this.pos.y = this.floor;
    if (this.arena.isOut(this.pos)) this.host.ringOut(this);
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
    const form = this.wantsForm(inp); // asked for too soon, it only charges: the special would waste the ki
    if (form && this.canTransform) { this.startTransform(); return true; }
    if (inp.charge && inp.ki && !form && this.canCallSpecial) { this.startSpecial(); return true; }
    if (inp.ki && !inp.charge && this.ki >= KI.blastCost) { this.startBlast(); return true; }
    if (inp.dash) { this.startDash(wish, dirOpp); return true; }
    if (inp.block) { this.setState('block'); return true; }
    if (inp.charge) { this.setState('charge'); return true; }
    if (this.awayDir && wish.dot(dirOpp) > 0.5) { this.startTurn(null); return true; } // moving toward them turns us round
    return false;
  }

  /** No direction or toward the opponent → homing dash. Sideways / away → evasive burst. */
  private startDash(wish: THREE.Vector3, dirOpp: THREE.Vector3) {
    const len = wish.length();
    const homing = len < 0.2 || wish.dot(dirOpp) / len > MOVE.homingCone;
    if (homing && this.awayDir) { this.startTurn('dash'); return; }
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

  /** No wall between us. */
  canReach(f: FighterModel) { return this.arena.reach(chest(this), chest(f)) === 1; }

  /** `onFeet`: standing on the ground before this move (see ArenaRules). */
  keepInArena(onFeet: boolean) { this.arena.contain(this, onFeet, this.host); }

  /** Feet on the platform, at the nearest spot to where we are (a cutscene that needs a floor). */
  standInArena() {
    this.flying = false;
    this.vel.set(0, 0, 0);
    this.arena.clampInside(this.pos);
  }

  /** Out of the match with hp left: stay where we fell. */
  fallOut() {
    this.attack = null;
    this.buffer.length = 0;
    this.flying = false;
    this.bounced = 0;
    this.setState('ko');
  }

  private updateAttack(dt: number, inp: FighterInput, dist: number, dirOpp: THREE.Vector3) {
    const a = this.attack!;
    const t = this.t;
    if (t < a.startup) {
      if (dist > 0.95 && !this.awayDir) this.approach(dirOpp.clone().multiplyScalar(a.lunge), 30, dt);
      else this.friction(20, dt);
      if (this.flying) {
        // in the air, also lunge up/down to the opponent's height
        const vy = THREE.MathUtils.clamp((this.opponent.pos.y - this.pos.y) * 8, -a.lunge * 1.5, a.lunge * 1.5);
        this.vel.y += (vy - this.vel.y) * (1 - Math.exp(-30 * dt));
      }
    } else {
      this.friction(12, dt);
    }
    if (t - dt * this.pace < a.startup && t >= a.startup) this.host.emit({ type: 'swing', fighter: this });

    // hit check during active frames
    const opp = this.opponent;
    if (!this.attackHit && !this.awayDir && t >= a.startup && t < a.startup + a.active) {
      if (dist < a.range && Math.abs(opp.pos.y - this.pos.y) < 1.2 && this.canReach(opp)) {
        if (this.clashesWith(opp, dist, dt)) { this.clash(); return; }
        const r = opp.receive(a, this);
        if (r === 'block' || r === 'hit') { this.attackHit = true; this.ki = Math.min(KI.max, this.ki + a.kiGain); }
        if (this.state !== 'attack') return; // reversed: receive() stunned us
      }
    }

    if (this.tryCancel(inp, dirOpp)) return;

    // buffer the next hit of the string (data/attacks.ts: next.P / next.K)
    this.bufferPress(inp);
    if (this.buffer.length && t >= a.chain) {
      const next = a.next?.[this.buffer.shift()!];
      if (next) { this.startAttack(next); return; }
      this.buffer.length = 0; // a finisher ends the string: drop extra presses
    }

    if (t >= a.startup + a.active + a.recovery) this.settle();
  }

  /** A landed hit can be cut short: dash (keep chasing, or slip away) or ki blast. */
  private tryCancel(inp: FighterInput, dirOpp: THREE.Vector3): boolean {
    if (inp.dash) this.cancelInto = 'dash'; else if (inp.ki) this.cancelInto = 'ki'; // remembered if pressed early
    const a = this.attack!, victim = this.opponent;
    const landed = this.attackHit && (victim.state === 'hitstun' || victim.state === 'launched');
    if (!this.cancelInto || !landed || this.t < a.startup + a.active) return false;
    if (this.cancelInto === 'ki') {
      if (this.ki < KI.blastCost) { this.cancelInto = null; return false; }
      this.startBlast();
      return true;
    }
    if (this.dashCancelled) { this.cancelInto = null; return false; }
    this.dashCancelled = true;
    this.startDash(new THREE.Vector3(inp.moveX, 0, inp.moveZ), dirOpp);
    return true;
  }

  private startBlast() {
    if (this.awayDir) { this.startTurn('ki'); return; }
    this.ki -= KI.blastCost;
    this.blastFired = false;
    this.buffer.length = 0;
    this.setState('blast');
  }

  /** Hold charge + ki blast: calls the special, and the match starts it after a beat (Match.stepCall).
   *  The ki is spent even if it gets interrupted or loses a clash. */
  private startSpecial() {
    if (this.awayDir) { this.startTurn('special'); return; }
    this.ki -= this.special.kiCost;
    this.buffer.length = 0;
    this.setState('calling');
    this.host.emit({ type: 'specialStart', fighter: this });
  }

  /** Enough ki, and it wouldn't wipe out a special of the opponent's that is already on its way. */
  get canCallSpecial() {
    if (this.ki < this.special.kiCost || this.opponent.transforming) return false;
    const { state, special } = this.opponent;
    return !this.special.takesOver || state !== 'special' || !special.pending || this.opponent.justCalled;
  }

  /** Our special has only just started, with no cutscene: a call from the opponent still counts as "together". */
  get justCalled() { return this.state === 'special' && !this.special.cinematic && this.special.windingUp && this.t <= SPECIAL_CLASH.grace + 1e-6; }

  /** Back to before it started: the opponent called theirs together with ours. It costs no more ki. */
  recallSpecial() { this.setState('calling'); }

  /** The opponent has just called theirs and everything stands still: only our own call counts. */
  answerCall(inp: FighterInput) {
    const free = (this.canAct || this.state === 'charge') && !this.awayDir;
    if (free && inp.charge && inp.ki && !this.wantsForm(inp) && this.ki >= this.special.kiCost) this.startSpecial();
  }

  /** The special that was called comes out. */
  beginSpecial() {
    this.setState('special');
    this.special.start(this, this.host);
  }

  /** …or it doesn't: a clash was lost. */
  callOff() { this.settle(); }

  // ---------------- transformation ----------------

  private wantsForm(inp: FighterInput) { return inp.transform && this.hasForm; }

  private startTransform() {
    this.ki -= TRANSFORM.kiCost;
    this.buffer.length = 0;
    this.setState('transform');
    this.host.emit({ type: 'transformStart', fighter: this });
  }

  /** From here to the end of the round they are someone else: clothes, numbers and special. */
  private changeForm() {
    const before = this.stats.maxHp;
    this.form = this.next!;
    this.hp *= this.stats.maxHp / before;
    this.host.emit({ type: 'transform', fighter: this });
  }

  // ---------------- counters, reversals, teleports, clashes ----------------

  /** In hitstun, P / K arms a reversal (block arms a teleport: see update). */
  private armReversal(inp: FighterInput) {
    if (this.awayDir) return; // can't turn a string around from behind (a teleport still works)
    if (inp.punch) this.arm('P'); else if (inp.kick) this.arm('K');
  }

  /** ONE clean press arms the window. Any other press while armed or locked out
   *  (mashing) disarms and restarts the lockout. */
  private arm(b: Button | 'B') {
    if (this.reversalT > 0 || this.reversalLock > 0) {
      this.reversalT = 0;
      this.reversalLock = COMBO.reversalLockout;
      return;
    }
    this.reversalT = b === 'B' ? TELEPORT.window : COMBO.reversalWindow;
    this.reversalWith = b;
  }

  /** Mid-swing: too late to teleport out of trouble. Afterwards (recovery) you can. */
  private get committed() {
    return this.state === 'attack' && this.t < this.attack!.startup + this.attack!.active;
  }

  /** Winding up (attack startup, ki blast or special before it fires): a hit now is a COUNTER. */
  private get windingUp() {
    if (this.state === 'attack') return this.t < this.attack!.startup;
    if (this.state === 'special') return this.special.windingUp;
    return this.state === 'blast' && this.t < KI.blastFireAt;
  }

  /** My hit is landing; does theirs go active at (nearly) the same moment, in their range too? */
  private clashesWith(opp: FighterModel, dist: number, dt: number) {
    const o = opp.attack;
    if (opp.state !== 'attack' || !o || opp.attackHit || opp.awayDir) return false;
    // their clock as of THIS step (P1 runs before P2, so P2's clock may still be one step behind)
    const oppT = opp.t + (this.steps - opp.steps) * dt * opp.pace;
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

  /** The armed reversal catches `from`'s hit: cancel it, stun them and hit back at once. */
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
    if (b !== 'B') this.startAttack(STRING_START[b]); // always P/K here (B teleports)
  }

  /** Vanish and reappear behind `from`, who keeps swinging at thin air with their back to us.
   *  Their string isn't over: pressing on turns them round and continues it. */
  private teleportBehind(from: FighterModel) {
    this.ki -= TELEPORT.ki;
    this.reversalT = 0;
    this.comboHits = 0; this.comboDamage = 0;
    this.attack = null; this.buffer.length = 0;
    const old = this.pos.clone();
    const through = tmpTo.subVectors(from.pos, this.pos).setY(0);
    if (through.lengthSq() < 1e-6) through.set(1, 0, 0);
    placeBeside(this.arena, from.pos, through, TELEPORT.behind, this.pos); // straight behind them, or as near to it as there's room
    this.pos.y = Math.max(this.pos.y, this.floor); // up a step
    this.vel.set(0, 0, 0);
    from.awayDir = through.clone().negate().normalize(); // still looking at where we were
    from.buffer.length = 0;                              // presses made before this don't count as reacting
    this.setState('vanish');
    this.host.emit({ type: 'teleport', fighter: this, from: old });
  }

  /** Another round at Leo's bar: from the `from`th on, it shows. */
  drink(effect: DrunkDef, from: number) {
    if (++this.rounds < from || this.state === 'ko') return;
    this.drunkness = effect;
    this.drunkT = effect.time;
    this.host.emit({ type: 'drunk', fighter: this });
  }

  /** Let go of a pinned fighter, for the hit that ends it. */
  release() {
    if (this.state !== 'pinned') return;
    this.stun = 0.2;
    this.setState('hitstun');
  }

  /** Hurt by the burning middle of the ring: no guard helps, but it doesn't stop what we're doing either. */
  burn(damage: number) {
    this.hp = Math.max(0, this.hp - damage);
    this.host.emit({ type: 'fieldHit', fighter: this });
    if (this.hp > 0) return;
    this.attack = null;
    this.buffer.length = 0;
    this.flying = false;
    const out = new THREE.Vector3(this.pos.x, 0, this.pos.z);
    if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
    out.normalize();
    this.vel.set(out.x * 7.5, 8, out.z * 7.5);
    this.bounced = 0;
    this.setState('ko');
    this.host.emit({ type: 'hit', attacker: this.opponent, victim: this, kind: 'ko', combo: 1, comboDamage: damage, counter: false, rapid: false });
  }

  /** Sent flying by `from`, whatever kind of hit it was (a first punch that decides the fight). */
  knockDown(from: FighterModel) {
    const out = this.pos.clone().sub(from.pos).setY(0);
    if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
    out.normalize();
    this.vel.set(out.x * 5, 6, out.z * 5);
    this.bounced = 0;
    this.setState('launched');
  }

  /** Called by the attacker (or a ki blast, or a special) when a hit connects. */
  receive(a: AttackDef, from: FighterModel): 'miss' | 'block' | 'hit' | 'reversed' | 'dodged' {
    if (this.invulnerable) return 'miss';

    // teleport / reversal: only a melee hit (not a ki blast), while armed and with the ki to pay
    const melee = from.state === 'attack' && from.attack === a;
    const armed = melee && this.reversalT > 0;
    if (armed && this.reversalWith === 'B' && TELEPORT_STATES.has(this.state) && !this.committed && this.ki >= TELEPORT.ki) {
      this.teleportBehind(from);
      return 'dodged';
    }
    if (this.state === 'hitstun' && armed && this.reversalWith !== 'B' && this.ki >= COMBO.reversalKi) {
      this.reverse(from);
      return 'reversed';
    }

    const away = new THREE.Vector3().subVectors(this.pos, from.pos).setY(0);
    if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
    away.normalize();

    if ((this.state === 'block' || this.state === 'blockstun') && !this.awayDir && !a.unblockable) { // no guarding your back
      this.hp = Math.max(1, this.hp - a.damage * 0.12);
      this.vel.x = away.x * 3; this.vel.z = away.z * 3;
      this.stun = 0.18; this.setState('blockstun');
      this.comboHits = 0; this.comboDamage = 0;
      this.host.emit({ type: 'hit', attacker: from, victim: this, kind: 'block', combo: 0, comboDamage: 0, counter: false, rapid: !!a.rapid });
      return 'block';
    }

    // counter-hit: caught winding up → bonus damage (their attack is cancelled below)
    const counter = this.windingUp;
    let damage = a.damage * from.stats.power * (counter ? COMBO.counterDamage : 1);
    if (a.spares) damage = Math.min(damage, Math.max(0, this.hp - 1));

    // combo: hits taken in a row without getting back to neutral
    const comboed = this.state === 'hitstun' || this.state === 'launched';
    if (!comboed) { this.airHits = 0; this.wasLaunched = false; from.dashCancelled = false; }
    this.comboHits = comboed ? this.comboHits + 1 : 1;
    this.comboDamage = (comboed ? this.comboDamage : 0) + damage;
    const info = { combo: this.comboHits, comboDamage: this.comboDamage, counter, rapid: !!a.rapid };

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

    if (a.pins) {
      this.pos.y = this.floor;
      this.vel.set(0, 0, 0);
      this.setState('pinned');
      this.host.emit({ type: 'hit', attacker: from, victim: this, kind: 'heavy', ...info });
      return 'hit';
    }

    // a second launcher in one combo knocks away instead
    const kind: HitKind = a.hit === 'launch' && this.wasLaunched ? 'heavy' : a.hit;
    if (kind === 'launch') this.wasLaunched = true;
    if (airborne && kind === 'light' && !a.rapid) {
      // juggle: keep them in the air, a little less each time
      const pop = Math.max(0, COMBO.jugglePop - COMBO.juggleDecay * this.airHits++);
      this.vel.set(away.x * 2.5, pop, away.z * 2.5);
      this.bounced = 0;
      this.setState('launched');
    } else if (kind === 'light') {
      // mid-string hit: small push, victim stays in range for the next one
      const push = a.push ?? 2.4;
      this.vel.x = away.x * push; this.vel.z = away.z * push;
      if (airborne) this.vel.y = MOVE.gravity * 0.055; // pinned by a beam: just enough lift to hang there until the next hit (~0.11 s)
      this.stun = (a.stun ?? 0.34) / (melee ? from.pace : 1) + // a drunk's slow string still connects
        (counter ? COMBO.counterStun : 0);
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
