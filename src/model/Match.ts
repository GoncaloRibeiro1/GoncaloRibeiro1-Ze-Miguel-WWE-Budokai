import * as THREE from 'three';
import { KI, MOVE } from '../data/config';
import { BLAST_HIT } from '../data/attacks';
import type { CharacterDef } from '../data/characters';
import type { FighterInput } from './FighterInput';
import type { EventBus } from '../core/EventBus';
import type { MatchEvent } from './events';
import { FighterModel, type FighterHost } from './FighterModel';
import { KiBlastModel } from './KiBlastModel';
import { KiFieldModel } from './KiFieldModel';
import type { FieldDef } from '../data/specials';
import type { ArenaDef } from '../data/arenas';
import { createArenaRules } from './arenas';
import type { ArenaRules } from './arenas/ArenaRules';

// ============================================================
//  One fight: two fighters, ki blasts in flight, match rules.
//  Advances one fixed step at a time from FighterInputs.
//  Must stay deterministic (same inputs → same result).
// ============================================================

export class Match implements FighterHost {
  readonly p1: FighterModel;
  readonly p2: FighterModel;
  blasts: KiBlastModel[] = [];
  field: KiFieldModel | null = null;
  over = false;
  winner: FighterModel | null = null;
  /** Won by throwing the other one out, not by knocking them out. */
  wonByRingOut = false;
  readonly arena: ArenaRules;

  constructor(def1: CharacterDef, def2: CharacterDef, arena: ArenaDef, readonly events: EventBus<MatchEvent>) {
    this.arena = createArenaRules(arena);
    this.p1 = new FighterModel(def1, 0, this);
    this.p2 = new FighterModel(def2, 1, this);
    this.p1.opponent = this.p2; this.p2.opponent = this.p1;
    this.reset();
  }

  get fighters() { return [this.p1, this.p2]; }

  /** FighterHost: fighters report through the match's event bus. */
  emit(e: MatchEvent) { this.events.emit(e); }

  reset() {
    this.p1.reset(-2.2, 0.4);
    this.p2.reset(2.2, -0.4);
    this.blasts = [];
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
    from.addScaledVector(dir, 0.7);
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

  step(dt: number, i1: FighterInput, i2: FighterInput) {
    // during a special's cutscene the other one can't do anything
    const watching1 = this.p2.cinematic, watching2 = this.p1.cinematic;
    if (watching2) this.p1.special.input?.(i1, i2);
    if (watching1) this.p2.special.input?.(i2, i1);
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
    for (const b of this.blasts) {
      const target = b.owner.opponent;
      const aim = target.pos.clone(); aim.y += 1.1;
      b.update(dt, aim);
      if (b.pos.distanceTo(aim) < 0.6 && !target.invulnerable) {
        target.receive(BLAST_HIT, b.owner);
        b.dead = true;
        this.emit({ type: 'blastHit', blast: b });
      } else if (b.life <= 0 || Math.max(Math.abs(b.pos.x), Math.abs(b.pos.z)) > this.arena.def.half + 9 || b.pos.y < this.arena.floorAt(b.pos)) {
        b.dead = true;
        this.emit({ type: 'blastFizzle', blast: b });
      }
    }
    this.blasts = this.blasts.filter((b) => !b.dead);

    // the burning middle of the ring; it waits while a cutscene keeps someone from getting out
    if (this.field && !this.p1.cinematic && !this.p2.cinematic) {
      const now = this.field.update(dt, [this.field.owner.opponent, this.field.owner]);
      if (now === 'lit') this.emit({ type: 'fieldLit', field: this.field });
      else if (now === 'out') this.putOutField();
    }

    // KO
    if (!this.over && (this.p1.hp <= 0 || this.p2.hp <= 0)) {
      this.over = true;
      this.putOutField();
      this.winner = this.p1.hp > 0 ? this.p1 : this.p2;
    }
  }
}

const NOTHING: FighterInput = {
  moveX: 0, moveZ: 0, punch: false, kick: false, ki: false, jump: false, dash: false,
  block: false, charge: false, ascend: false, descend: false,
};
