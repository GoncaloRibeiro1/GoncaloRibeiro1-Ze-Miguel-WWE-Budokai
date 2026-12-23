import * as THREE from 'three';
import { KI, RING, TELEPORT } from '../data/config';
import { ATTACKS, STRING_START, type AttackId } from '../data/attacks';
import type { CpuLevel } from '../data/cpu';
import type { FighterModel, State } from '../model/FighterModel';
import { emptyIntent, type IController, type Intent } from './IController';

// ============================================================
//  CPU opponent. Produces an Intent just like a player would.
//  Difficulty is data (data/cpu.ts).
//  Steers in world space (Intent.space = 'world') and reads only
//  model state, never the camera or any view.
//  (Math.random is fine here: controllers aren't part of the
//  deterministic model; only their Intents are.)
//
//  Each read: watch the opponent → notice things after a human
//  delay (tells) → do whatever its own state allows → in neutral,
//  pick a plan every `think` seconds and carry it out.
// ============================================================

type Plan = 'attack' | 'circle' | 'retreat' | 'charge';
type Button = 'P' | 'K';
/** Something the opponent did that is worth reacting to. */
type Tell = 'rush' | 'blast' | 'swing' | 'opening';

const REACH = 1.2;          // start a string from here (jab range is 1.35, and it lunges)
const HIT_HEIGHT = 1.1;     // max height difference for a melee hit (the model allows 1.2)
const KICK_MIX = 0.4;       // share of kicks in a string
const LONG_RANGE = 3.2;     // from here it also considers blasts and charging
const SWING_MEMORY = 0.35;  // after a noticed swing, assume they're still swinging this long

const chance = (p: number) => Math.random() < p;
const between = ([min, max]: [number, number]) => min + Math.random() * (max - min);

export class CpuController implements IController {
  private plan: Plan = 'circle';
  private planT = 0;          // time spent on the current plan
  private thinkT = 0.5;       // until the next decision
  private dashIn = false;     // this attack plan opens with a homing dash
  private careful = false;    // this attack plan won't walk into a flurry of swings
  private swingT = 0;         // they're swinging (as far as it has noticed)
  private circleDir = 1;
  private guardT = 0;         // keep blocking this long
  private breatherT = 0;
  private string: Button[] = []; // presses left in the current string
  private pressed = false;    // already pressed during the current attack / dash
  private juggled = false;    // one chase per knock-up, so no endless juggles
  private riseAt = Infinity;  // when to quick-rise, in seconds on the mat
  private tells: { tell: Tell; in: number }[] = [];
  private turned = false;     // our back is turned (as of the last read)
  private turnIn = 0;         // until it realises they're behind it
  private openingSeen = false; // this opponent attack was already reported as an opening

  // what both fighters looked like at the last read
  private meState: State = 'idle';
  private meT = -1;
  private oppState: State = 'idle';
  private oppT = -1;
  private skipped = 0;
  private last = emptyIntent('world');

  // geometry, refreshed every read
  private dist = 0;           // horizontal
  private dy = 0;             // opponent's height above me
  private dir = new THREE.Vector3(1, 0, 0);

  constructor(private me: FighterModel, private opp: FighterModel, private level: CpuLevel) {}

  read(dt: number): Intent {
    const { me, opp } = this;
    const it = emptyIntent('world');

    // no simulation step since the last read (freeze-frame, fast display): don't think ahead,
    // but keep holding what we were holding (block, charge, the stick), or it flickers
    if (me.t === this.meT && opp.t === this.oppT) {
      this.skipped += dt;
      return { ...this.last, punch: false, kick: false, ki: false, jump: false, dash: false };
    }
    this.last = it; // filled in below
    dt = Math.min(dt + this.skipped, 0.05);
    this.skipped = 0;

    this.dir.subVectors(opp.pos, me.pos).setY(0);
    this.dist = this.dir.length();
    if (this.dist > 1e-3) this.dir.divideScalar(this.dist); else this.dir.set(1, 0, 0);
    this.dy = opp.pos.y - me.pos.y;

    const oppStarted = opp.state !== this.oppState || opp.t < this.oppT; // a new action
    const meStarted = me.state !== this.meState || me.t < this.meT;
    this.watch(oppStarted);
    if (meStarted) this.onMyStateStart(this.meState);
    this.meState = me.state; this.meT = me.t;
    this.oppState = opp.state; this.oppT = opp.t;

    this.tick(dt);

    if (this.backTurned(it, dt, oppStarted)) return it;

    switch (me.state) {
      case 'idle': case 'walk': case 'fly': this.neutral(it, dt, oppStarted); break;
      case 'attack': if (!this.tryTeleport(it, oppStarted)) this.continueString(it); break;
      case 'vanish': this.counterFromBehind(it); break;
      case 'dash': this.pressOnArrival(it); break;
      case 'jump': this.airAttack(it); break;
      case 'block': case 'blockstun': it.block = this.guardT > 0; break;
      case 'charge': it.charge = this.plan === 'charge' && this.guardT <= 0; if (it.charge) this.think(dt); break;
      case 'hitstun': if (!this.tryTeleport(it, oppStarted) && oppStarted && opp.state === 'attack') this.tryReversal(it); break;
      case 'down': if (me.t >= this.riseAt) { it.punch = true; this.riseAt = Infinity; } break;
    }
    return it;
  }

  // ---------------- noticing ----------------

  /** Queue what the opponent just did; it is acted on only after the reaction delay. */
  private watch(oppStarted: boolean) {
    const { opp } = this;
    if (oppStarted) {
      this.openingSeen = false;
      if (opp.state === 'dash' && opp.dashKind === 'homing') this.notice('rush');
      else if (opp.state === 'blast') this.notice('blast');
      else if (opp.state === 'charge') this.notice('opening');
      else if (opp.state === 'attack') this.notice('swing');
    }
    // a finisher that is out of range or already blocked: a long recovery is coming.
    // (Earlier hits aren't openings: the next one follows right behind.)
    const a = opp.attack;
    if (opp.state === 'attack' && a && !a.next && !this.openingSeen) {
      const blocked = opp.attackHit && this.me.state === 'blockstun';
      if (blocked || this.dist > a.range + 0.3) { this.openingSeen = true; this.notice('opening'); }
    }
    if (opp.state !== 'launched' && opp.state !== 'hitstun') this.juggled = false;
  }

  private notice(tell: Tell) { this.tells.push({ tell, in: between(this.level.reaction) }); }

  private tick(dt: number) {
    const { opp } = this;
    this.guardT -= dt;
    this.swingT -= dt;
    const threat = (opp.state === 'attack' && this.dist < 2.4) || (opp.state === 'dash' && opp.dashKind === 'homing');
    if (this.guardT > 0 && threat) this.guardT = Math.max(this.guardT, 0.1); // hold until their string is over
    if (!opp.invulnerable && opp.state !== 'launched') this.breatherT -= dt;

    for (const t of this.tells) t.in -= dt;
    const due = this.tells.filter((t) => t.in <= 0);
    this.tells = this.tells.filter((t) => t.in > 0);
    for (const { tell } of due) this.react(tell);
  }

  private react(tell: Tell) {
    const { me, opp, level } = this;
    if (tell === 'swing') { this.swingT = SWING_MEMORY; return; }
    const free = me.canAct || me.state === 'charge' || me.state === 'block' || me.state === 'blockstun';
    if (!free) return;
    switch (tell) {
      case 'rush':
        if (chance(level.block)) this.guard(0.35);
        break;
      case 'blast':
        if (chance(level.block)) this.guard(this.dist / KI.blastSpeed + 0.15);
        break;
      case 'opening': {
        const stillOpen = opp.state === 'attack' || opp.state === 'charge';
        if (stillOpen && chance(level.punish)) { this.guardT = 0; this.breatherT = 0; this.swingT = 0; this.startPlan('attack', true); }
        break;
      }
    }
  }

  private guard(time: number) { this.guardT = Math.max(this.guardT, time); this.plan = 'circle'; }

  // ---------------- not in neutral ----------------

  /** They teleported behind us: lost until the reaction delay is over, then turn round. */
  private backTurned(it: Intent, dt: number, oppStarted: boolean): boolean {
    const { me, level } = this;
    if (!me.awayDir) { this.turned = false; return false; }
    if (!this.turned) { this.turned = true; this.turnIn = between(level.reaction); this.string = []; this.guardT = 0; }
    this.turnIn -= dt;
    if (this.tryTeleport(it, oppStarted) || this.turnIn > 0 || !me.canAct) return true;
    if (chance(level.punish)) { this.newString(); this.press(it); } // turn round swinging
    else this.steer(it, this.dir);
    return true;
  }

  private onMyStateStart(from: State) {
    const { me, opp, level } = this;
    this.pressed = false;
    if (me.state === 'hitstun' || me.state === 'launched') { this.string = []; this.guardT = 0; }
    if (me.state === 'down') this.riseAt = chance(level.quickRise) ? between(level.reaction) : Infinity;
    if (!me.canAct) return;

    if (from === 'attack') {
      this.string = [];
      const finished = me.attack !== null && !me.attack.next;
      if (finished || opp.state === 'launched' || opp.invulnerable) { this.breatherT = between(level.breather); this.plan = 'circle'; }
      if (opp.state === 'block' || opp.state === 'blockstun') { if (chance(level.guess)) this.guard(0.3); }
      this.thinkT = Math.min(this.thinkT, between(level.think));
      if (opp.state === 'launched' && !this.juggled) {
        this.juggled = true; // the one roll for this knock-up
        if (chance(level.juggle)) { this.breatherT = 0; this.startPlan('attack', true); }
      }
    } else if (from === 'hitstun' || from === 'getup') {
      if (this.dist < 2.4 && chance(level.block)) this.guard(0.3);
      else this.thinkT = 0;
    }
  }

  /** A random route through the string table (data/attacks.ts), cut short where it "drops" the combo. */
  private newString() {
    this.string = [];
    let from: Partial<Record<Button, AttackId>> | undefined = STRING_START;
    while (from) {
      const b: Button = chance(KICK_MIX) ? 'K' : 'P';
      const id: AttackId | undefined = from[b];
      if (!id) break;
      this.string.push(b);
      from = chance(this.level.comboDrop) ? undefined : ATTACKS[id].next;
    }
  }

  private press(it: Intent) {
    const b = this.string.shift();
    if (b === 'P') it.punch = true; else if (b === 'K') it.kick = true;
    this.pressed = true;
  }

  /** One press per hit, in rhythm. Stops if they're out of reach (a teleport leaves them close: turn and go on). */
  private continueString(it: Intent) {
    const { me } = this;
    const a = me.attack;
    if (this.pressed || !a || me.t < a.startup + a.active * 0.5) return;
    if (!me.attackHit) {
      if (me.t < a.startup + a.active) return;
      if (this.dist > a.range) this.string = []; else this.press(it);
      return;
    }
    if (a.next && this.opp.state === 'hitstun' && chance(this.level.cancel)) { this.cancelHit(it); return; }
    this.press(it);
  }

  /** Cut the string short: knock them away with a blast, or dash to start a new string. */
  private cancelHit(it: Intent) {
    this.string = [];
    this.pressed = true;
    if (this.me.ki >= KI.blastCost && chance(0.5)) { it.ki = true; return; }
    this.startPlan('attack', true);
    this.steer(it, this.dir);
    it.dash = true;
  }

  /** Homing dash: buffer the first hit, so it comes out on arrival. */
  private pressOnArrival(it: Intent) {
    if (this.me.dashKind !== 'homing' || this.pressed || this.plan !== 'attack') return;
    if (this.dist > 2.5 || !this.canReachUp()) return;
    this.newString();
    this.press(it);
    this.endAttackPlan();
  }

  private airAttack(it: Intent) {
    if (this.me.def.canFly && this.dy > HIT_HEIGHT) { it.ascend = true; return; }
    if (this.plan === 'attack' && this.dist < REACH && Math.abs(this.dy) < HIT_HEIGHT) {
      this.newString();
      this.press(it);
      this.endAttackPlan();
    }
  }

  /** Their next hit is on its way: blink behind them?
   *  Like `reversal`, the chance stands for getting the rhythm right. */
  private tryTeleport(it: Intent, oppStarted: boolean): boolean {
    const { me, opp, level } = this;
    if (!oppStarted || opp.state !== 'attack' || me.ki < TELEPORT.ki || this.dist > 1.8 || !chance(level.teleport)) return false;
    it.block = true;
    return true;
  }

  /** Just teleported: hit them before they turn around (or hesitate). */
  private counterFromBehind(it: Intent) {
    if (this.pressed) return;
    this.pressed = true;
    if (!chance(this.level.punish)) return;
    this.newString();
    this.press(it);
  }

  /** `reversal` stands for guessing the string's rhythm right: it presses only when the roll succeeds. */
  private tryReversal(it: Intent) {
    if (!chance(this.level.reversal)) return;
    this.newString();
    this.press(it);
  }

  // ---------------- neutral ----------------

  /** Can a dash get us to their height? (A flyer's homing dash goes up; others stay on the mat.) */
  private canReachUp() { return Math.abs(this.dy) < HIT_HEIGHT || (this.me.def.canFly && !this.opp.grounded); }

  private startPlan(plan: Plan, dash = false) {
    this.plan = plan;
    this.planT = 0;
    this.dashIn = dash;
    this.careful = chance(this.level.punish);
    this.thinkT = between(this.level.think);
  }

  private endAttackPlan() { this.plan = 'circle'; this.thinkT = between(this.level.think); }

  private think(dt: number) {
    const { me, opp, level, dist } = this;
    this.planT += dt;
    this.thinkT -= dt;
    if (this.thinkT > 0) return;
    if (this.plan === 'attack' && this.planT < 1.2) return;                  // see it through
    if (this.plan === 'charge' && this.planT < 0.7 && me.ki < KI.max && dist > 2) return;

    const resting = this.breatherT > 0 || opp.invulnerable || opp.state === 'launched';
    if (!resting && chance(level.aggression)) { this.startPlan('attack', chance(level.dashIn)); return; }
    if (dist > 2.5 && me.ki < 50 && chance(0.6)) { this.startPlan('charge'); return; }
    if (!resting && dist < 2 && chance(level.guess)) { this.startPlan('circle'); this.guard(0.3); return; }
    if (chance(0.25)) this.circleDir *= -1;
    this.startPlan(dist < 1.8 && chance(0.4) ? 'retreat' : 'circle');
  }

  private neutral(it: Intent, dt: number, oppStarted: boolean) {
    const { me, dist, dir } = this;
    if (this.guardT > 0) { it.block = true; return; }
    if (this.tryTeleport(it, oppStarted)) return;
    this.think(dt);
    if (this.guardT > 0) { it.block = true; return; }

    if (me.flying) { it.ascend = this.dy > 0.3; it.descend = this.dy < -0.3; }

    switch (this.plan) {
      case 'attack': this.attackPlan(it); break;
      case 'charge': it.charge = true; break;
      case 'retreat': this.steer(it, dir.clone().negate()); break;
      case 'circle': {
        // sidestep around them, drifting to just outside punch reach
        const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(this.circleDir);
        this.steer(it, side.addScaledVector(dir, dist > 2.4 ? 0.7 : dist < 1.8 ? -0.5 : 0).normalize());
        break;
      }
    }
  }

  private attackPlan(it: Intent) {
    const { me, opp, dist, dir } = this;
    if (opp.invulnerable) { this.endAttackPlan(); return; }

    // juggle: wait for them to drop to a height we can hit
    if (opp.state === 'launched' && (opp.vel.y > 0 || opp.pos.y > RING.matY + 1.6)) { this.steer(it, dir); return; }

    if (!this.canReachUp()) { this.antiAir(it); return; }

    // they're throwing punches at the air: stay just outside and shoot, or wait for the finisher to miss
    if (this.careful && this.swingT > 0 && opp.state !== 'launched' && dist < LONG_RANGE) {
      if (dist > 1.9 && me.ki >= KI.blastCost && this.planT > 0.15) { it.ki = true; this.endAttackPlan(); }
      else if (dist < 2.1) this.steer(it, dir.clone().negate());
      return;
    }

    // open with a blast from range now and then (only when freshly planned)
    if (dist > LONG_RANGE && this.planT === 0 && me.ki >= KI.blastCost && chance(0.25)) {
      it.ki = true;
      this.endAttackPlan();
      return;
    }

    this.steer(it, dir);
    if (dist < REACH && Math.abs(this.dy) < HIT_HEIGHT) {
      this.newString();
      this.press(it);
      this.endAttackPlan();
    } else if (dist > 1.6 || Math.abs(this.dy) >= HIT_HEIGHT) {
      // dash in; if it chose to walk but they keep backing off, dash after all
      if (this.dashIn || this.planT > 0.45) it.dash = true;
    }
  }

  /** They're flying and we can't: get underneath and jump at them, or shoot. */
  private antiAir(it: Intent) {
    const { me, dist, dy, dir } = this;
    if (dist < REACH && dy < 2.1) { it.jump = true; return; }
    if (me.ki >= KI.blastCost && this.planT > 0.2) { it.ki = true; this.endAttackPlan(); return; }
    if (dist > REACH * 0.7) this.steer(it, dir);
    else if (me.ki < KI.blastCost) this.startPlan('charge');
  }

  private steer(it: Intent, d: THREE.Vector3) { it.x = d.x; it.y = d.z; }
}
