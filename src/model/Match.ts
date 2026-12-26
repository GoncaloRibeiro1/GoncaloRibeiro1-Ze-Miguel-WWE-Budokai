import * as THREE from 'three';
import { BLAST_CLASH, BUTTON_RACE, KI, MOVE, SPECIAL_CLASH } from '../data/config';
import { BLAST_HIT, CLASH_HIT } from '../data/attacks';
import type { CharacterDef } from '../data/characters';
import { PAD_BUTTONS, SHARED_BUTTONS, type FightButton, type FighterInput } from './FighterInput';
import type { EventBus } from '../core/EventBus';
import type { MatchEvent } from './events';
import { chest, FighterModel, type FighterHost } from './FighterModel';
import { BlastClashModel } from './BlastClashModel';
import { ButtonRace } from './ButtonRace';
import { SpecialClashModel } from './SpecialClashModel';
import { KiBlastModel } from './KiBlastModel';
import { KiFieldModel } from './KiFieldModel';
import type { FieldDef } from '../data/specials';
import type { ArenaDef } from '../data/arenas';
import { seededRandom } from './random';
import { createArenaRules } from './arenas';
import type { ArenaRules } from './arenas/ArenaRules';

// ============================================================
//  One fight: two fighters, ki blasts in flight, match rules.
//  Advances one fixed step at a time from FighterInputs.
//  Must stay deterministic (same inputs → same result).
// ============================================================

/** What makes this fight different from a normal one. */
export interface MatchRules {
  /** The first punch that lands (not blocked) wins. Kicks still hurt. */
  firstPunch?: boolean;
  /** Where P1 and P2 start (x, z). */
  start?: readonly [readonly [number, number], readonly [number, number]];
}

const START: NonNullable<MatchRules['start']> = [[-2.2, 0.4], [2.2, -0.4]];

export class Match implements FighterHost {
  readonly p1: FighterModel;
  readonly p2: FighterModel;
  blasts: KiBlastModel[] = [];
  field: KiFieldModel | null = null;
  /** Two ki blasts pushing against each other: everything else waits. */
  clash: BlastClashModel | null = null;
  /** Both called their special together: everything waits for this one too. */
  specialClash: SpecialClashModel | null = null;
  private callT = 0; // seconds since a special was called
  private callKi = false; // the other one has pressed ki blast since then
  over = false;
  winner: FighterModel | null = null;
  /** Won by throwing the other one out, not by knocking them out. */
  wonByRingOut = false;
  readonly arena: ArenaRules;
  private readonly random: () => number;

  /** `seed`: where the match's luck comes from (the same seed and inputs give the same match). */
  constructor(def1: CharacterDef, def2: CharacterDef, arena: ArenaDef, readonly events: EventBus<MatchEvent>, seed: number, private readonly rules: MatchRules = {}) {
    this.random = seededRandom(seed);
    this.arena = createArenaRules(arena);
    this.p1 = new FighterModel(def1, 0, this);
    this.p2 = new FighterModel(def2, 1, this);
    this.p1.opponent = this.p2; this.p2.opponent = this.p1;
    this.reset();
  }

  get race() { return this.clash?.race ?? this.specialClash?.race ?? null; }

  get fighters() { return [this.p1, this.p2]; }

  /** FighterHost: fighters report through the match's event bus. */
  emit(e: MatchEvent) {
    this.events.emit(e);
    if (this.rules.firstPunch && !this.over && e.type === 'hit' && e.kind !== 'block' && e.attacker.attack?.punch) this.winByPunch(e.attacker, e.victim);
  }

  private winByPunch(winner: FighterModel, victim: FighterModel) {
    this.over = true;
    this.winner = winner;
    victim.knockDown(winner);
    this.emit({ type: 'firstPunch', fighter: winner, victim });
  }

  reset() {
    const [a, b] = this.rules.start ?? START;
    this.p1.reset(a[0], a[1]);
    this.p2.reset(b[0], b[1]);
    this.blasts = [];
    this.clash = this.specialClash = null;
    this.callT = 0;
    this.callKi = false;
    this.putOutField();
    this.over = false;
    this.winner = null;
    this.wonByRingOut = false;
  }

  /** The winner strikes a victory pose (called by the game a moment after the KO). */
  celebrate() { this.winner?.setState('victory'); }

  spawnBlast(owner: FighterModel) {
    const from = owner.pos.clone(); from.y += 1.3;
    const target = owner.opponent.pos.clone(); target.y += 1.1;
    const dir = target.sub(from).normalize();
    const hands = from.clone().addScaledVector(dir, 0.7);
    if (this.arena.reach(from, hands) === 1) from.copy(hands); // right up against a wall: it goes off in their hands
    const b = new KiBlastModel(owner, from, dir, KI.blastSpeed);
    this.blasts.push(b);
    this.emit({ type: 'blastSpawn', blast: b });
  }

  spawnField(owner: FighterModel, def: FieldDef) {
    this.putOutField();
    this.field = new KiFieldModel(owner, def);
    this.emit({ type: 'fieldWarn', field: this.field });
    return this.field;
  }

  /** FighterHost: `f` touched the grass. After a KO it changes nothing. */
  ringOut(f: FighterModel) {
    if (this.over) return;
    this.over = this.wonByRingOut = true;
    this.winner = f.opponent;
    this.putOutField();
    f.fallOut();
    this.emit({ type: 'ringOut', fighter: f });
  }

  private putOutField() {
    if (!this.field) return;
    this.field.dead = true;
    this.emit({ type: 'fieldOut', field: this.field });
    this.field = null;
  }

  /** Do two opposing blasts touch? Not during a cutscene, nor when someone couldn't be hit by the outcome. */
  private startClash(inputs: readonly [FighterInput, FighterInput]): boolean {
    if (this.over || this.p1.invulnerable || this.p2.invulnerable) return false;
    for (const a of this.blasts) {
      if (a.owner !== this.p1) continue;
      const b = this.blasts.find((o) => o.owner === this.p2 && o.pos.distanceTo(a.pos) < BLAST_CLASH.touchDist);
      if (!b) continue;
      this.clash = new BlastClashModel([a, b], this.newRace(inputs));
      this.emit({ type: 'blastClash', clash: this.clash });
      return true;
    }
    return false;
  }

  private newRace(inputs: readonly [FighterInput, FighterInput]) {
    const [min, max] = BUTTON_RACE.promptDelay;
    return new ButtonRace(this.pickButtons(inputs), min + this.random() * (max - min));
  }

  private stepRace(race: ButtonRace, dt: number, inputs: readonly [FighterInput, FighterInput]) {
    const hidden = !race.prompting;
    const { result, missed } = race.step(dt, inputs);
    if (hidden && race.prompting) this.emit({ type: 'clashPrompt' });
    for (const i of missed) this.emit({ type: 'clashMiss', fighter: this.fighters[i] });
    return result;
  }

  /** A special was called: the fight stands still for a beat, then it starts, unless the other one calls theirs in that time.
   *  Nothing of it has begun before that, whatever kind it is. Returns whether this took up the step. */
  private stepCall(dt: number, inputs: readonly [FighterInput, FighterInput]): boolean {
    const caller = this.fighters.find((f) => f.state === 'calling');
    if (!caller) return false;
    const other = caller.opponent;
    if (other.justCalled) other.recallSpecial(); // theirs came first, by a hair
    if (other.state !== 'calling') { // charge and ki blast needn't land in the same step: nobody is that exact
      const inp = inputs[other.index];
      this.callKi ||= inp.ki;
      other.answerCall({ ...inp, ki: this.callKi });
    }
    this.callT += dt;
    if (other.state === 'calling') {
      this.callT = 0;
      this.callKi = false;
      this.specialClash = new SpecialClashModel(this.newRace(inputs));
      this.emit({ type: 'specialClash', clash: this.specialClash });
    } else if (this.callT >= SPECIAL_CLASH.window - 1e-6) {
      this.callT = 0;
      this.callKi = false;
      caller.beginSpecial();
    }
    return true;
  }

  private stepSpecialClash(clash: SpecialClashModel, dt: number, inputs: readonly [FighterInput, FighterInput]) {
    if (clash.pause > 0) {
      clash.pause -= dt;
      if (clash.pause > 0) return;
      if (!clash.winner) { clash.race = this.newRace(inputs); return; }
      this.specialClash = null;
      clash.winner.opponent.callOff();
      clash.winner.beginSpecial();
      return;
    }
    const result = this.stepRace(clash.race, dt, inputs);
    if (result === 'running') return;
    if (result === 'draw') {
      this.specialClash = null;
      for (const f of this.fighters) f.callOff();
      this.emit({ type: 'specialClashDraw' });
      return;
    }
    const i = clash.race.winner!, winner = this.fighters[i];
    if (++clash.wins[i] >= SPECIAL_CLASH.wins) clash.winner = winner;
    clash.pause = clash.winner ? SPECIAL_CLASH.endPause : SPECIAL_CLASH.roundPause;
    this.emit({ type: 'specialRound', clash, winner });
  }

  /** The same button for both, unless it's one that somebody hasn't got: they get another. */
  private pickButtons(inputs: readonly [FighterInput, FighterInput]): [FightButton, FightButton] {
    const pick = <T>(from: readonly T[]) => from[Math.floor(this.random() * from.length)];
    const shared = pick(SHARED_BUTTONS);
    const any = inputs.some((i) => i.onPad) ? pick([...SHARED_BUTTONS, ...PAD_BUTTONS]) : shared;
    const has = (i: FighterInput) => i.onPad || !(PAD_BUTTONS as readonly FightButton[]).includes(any);
    return [has(inputs[0]) ? any : shared, has(inputs[1]) ? any : shared];
  }

  /** The race for the button, then the winner's blast on its way. The fighters stand still for all of it. */
  private stepClash(clash: BlastClashModel, dt: number, i1: FighterInput, i2: FighterInput) {
    if (clash.winner) { this.flyBack(clash, clash.winner, dt); return; }
    if (this.stepRace(clash.race, dt, [i1, i2]) === 'running') return;
    for (const b of clash.blasts) {
      if (b.owner === clash.winner) { b.size = BLAST_CLASH.winSize; continue; }
      b.dead = true;
      this.emit({ type: 'blastFizzle', blast: b });
    }
    this.blasts = this.blasts.filter((b) => !b.dead);
    if (clash.winner) { this.emit({ type: 'clashWon', clash, winner: clash.winner }); return; }
    this.clash = null;
    this.emit({ type: 'clashDraw', clash });
  }

  private flyBack(clash: BlastClashModel, winner: FighterModel, dt: number) {
    const blast = clash.blasts[winner.index], loser = winner.opponent;
    const to = loser.pos.clone().sub(blast.pos); to.y += 1.1;
    const left = to.length(), stepLen = BLAST_CLASH.returnSpeed * dt;
    if (left > stepLen + 0.5) { blast.pos.addScaledVector(to, stepLen / left); return; }
    blast.dead = true;
    this.blasts = this.blasts.filter((b) => b !== blast);
    this.clash = null;
    loser.receive(CLASH_HIT, winner);
    this.emit({ type: 'blastHit', blast });
    this.checkKo();
  }

  private checkKo() {
    if (this.over || (this.p1.hp > 0 && this.p2.hp > 0)) return;
    this.over = true;
    this.putOutField();
    this.winner = this.p1.hp > 0 ? this.p1 : this.p2;
  }

  step(dt: number, i1: FighterInput, i2: FighterInput) {
    if (this.clash) { this.stepClash(this.clash, dt, i1, i2); return; }
    if (this.specialClash) { this.stepSpecialClash(this.specialClash, dt, [i1, i2]); return; }
    if (this.stepCall(dt, [i1, i2])) return;

    // during a special's cutscene, or a transformation, the other one can't do anything
    const watching1 = this.p2.cutscene, watching2 = this.p1.cutscene;
    if (this.p1.cinematic) this.p1.special.input?.(i1, i2);
    if (this.p2.cinematic) this.p2.special.input?.(i2, i1);
    this.p1.update(dt, watching1 ? NOTHING : i1);
    this.p2.update(dt, watching2 ? NOTHING : i2);

    // don't let fighters overlap
    const d = new THREE.Vector3().subVectors(this.p2.pos, this.p1.pos).setY(0);
    const len = d.length();
    if (len < MOVE.pushRadius && Math.abs(this.p1.pos.y - this.p2.pos.y) < 1.2) {
      if (len < 1e-4) d.set(1, 0, 0); else d.divideScalar(len);
      const push = (MOVE.pushRadius - len) / 2, before = this.fighters.map((f) => (f.grounded ? f.pos.clone() : null));
      this.p1.pos.addScaledVector(d, -push);
      this.p2.pos.addScaledVector(d, push);
      this.fighters.forEach((f, i) => { if (before[i] && !f.grounded) f.pos.copy(before[i]); }); // nobody is shoved over the edge
    }

    // ki blasts
    if (this.startClash([i1, i2])) return;
    for (const b of this.blasts) {
      const target = b.owner.opponent;
      const aim = target.pos.clone(); aim.y += 1.1;
      const was = b.pos.clone();
      b.update(dt, aim);
      if (b.pos.distanceTo(aim) < 0.6 && !target.invulnerable) {
        target.receive(BLAST_HIT, b.owner);
        b.dead = true;
        this.emit({ type: 'blastHit', blast: b });
      } else if (b.life <= 0 || this.arena.reach(was, b.pos) < 1 || Math.max(Math.abs(b.pos.x), Math.abs(b.pos.z)) > this.arena.def.half + 9 || b.pos.y < this.arena.floorAt(b.pos)) {
        b.dead = true;
        this.emit({ type: 'blastFizzle', blast: b });
      }
    }
    this.blasts = this.blasts.filter((b) => !b.dead);

    // the burning middle of the ring; it waits while a cutscene keeps someone from getting out
    if (this.field && !this.p1.cutscene && !this.p2.cutscene) {
      const now = this.field.update(dt, [this.field.owner.opponent, this.field.owner]);
      if (now === 'lit') this.emit({ type: 'fieldLit', field: this.field });
      else if (now === 'out') this.putOutField();
    }

    this.checkKo();
  }
}

const NOTHING: FighterInput = {
  moveX: 0, moveZ: 0, punch: false, kick: false, ki: false, jump: false, dash: false,
  block: false, charge: false, ascend: false, descend: false, transform: false, tapped: [], onPad: false,
};
