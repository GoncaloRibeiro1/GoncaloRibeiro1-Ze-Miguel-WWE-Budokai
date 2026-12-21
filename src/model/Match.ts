import * as THREE from 'three';
import { KI, MOVE, RING } from '../data/config';
import { BLAST_HIT } from '../data/attacks';
import type { CharacterDef } from '../data/characters';
import type { FighterInput } from './FighterInput';
import type { EventBus } from '../core/EventBus';
import type { MatchEvent } from './events';
import { FighterModel, type FighterHost } from './FighterModel';
import { KiBlastModel } from './KiBlastModel';

// ============================================================
//  One fight: two fighters, ki blasts in flight, match rules.
//  Advances one fixed step at a time from FighterInputs.
//  Must stay deterministic (same inputs → same result).
// ============================================================

export class Match implements FighterHost {
  readonly p1: FighterModel;
  readonly p2: FighterModel;
  blasts: KiBlastModel[] = [];
  over = false;
  winner: FighterModel | null = null;

  constructor(def1: CharacterDef, def2: CharacterDef, readonly events: EventBus<MatchEvent>) {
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
    this.over = false;
    this.winner = null;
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

  step(dt: number, i1: FighterInput, i2: FighterInput) {
    this.p1.update(dt, i1);
    this.p2.update(dt, i2);

    // don't let fighters overlap
    const d = new THREE.Vector3().subVectors(this.p2.pos, this.p1.pos).setY(0);
    const len = d.length();
    if (len < MOVE.pushRadius && Math.abs(this.p1.pos.y - this.p2.pos.y) < 1.2) {
      if (len < 1e-4) d.set(1, 0, 0); else d.divideScalar(len);
      const push = (MOVE.pushRadius - len) / 2;
      this.p1.pos.addScaledVector(d, -push);
      this.p2.pos.addScaledVector(d, push);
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
      } else if (b.life <= 0 || Math.abs(b.pos.x) > 14 || Math.abs(b.pos.z) > 14 || b.pos.y < RING.matY) {
        b.dead = true;
        this.emit({ type: 'blastFizzle', blast: b });
      }
    }
    this.blasts = this.blasts.filter((b) => !b.dead);

    // KO
    if (!this.over && (this.p1.hp <= 0 || this.p2.hp <= 0)) {
      this.over = true;
      this.winner = this.p1.hp > 0 ? this.p1 : this.p2;
    }
  }
}
