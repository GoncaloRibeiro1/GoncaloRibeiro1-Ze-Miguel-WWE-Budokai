import * as THREE from 'three';
import { KI } from '../data/config';
import type { FighterModel } from '../model/FighterModel';
import { emptyIntent, type IController, type Intent } from './IController';

// ============================================================
//  CPU opponent. Produces an Intent just like a player would.
//  `level` 0..1 controls aggression and reactions.
//  Steers in world space (Intent.space = 'world') and reads only
//  model state, never the camera or any view.
//  (Math.random is fine here: controllers aren't part of the
//  deterministic model; only their Intents are.)
// ============================================================

type Mode = 'approach' | 'circle' | 'retreat' | 'charge' | 'pressure' | 'wait';

export class CpuController implements IController {
  mode: Mode = 'approach';
  timer = 0.6;
  circleDir = 1;
  blockTimer = 0;
  comboLeft = 0;
  comboDelay = 0;
  sawAttack = false;

  constructor(
    private me: FighterModel,
    private opp: FighterModel,
    public level = 0.55,
  ) {}

  read(dt: number): Intent {
    const { me, opp } = this;
    const it = emptyIntent('world');
    if (opp.state === 'ko' || me.state === 'ko' || me.state === 'victory') return it;

    const to = new THREE.Vector3().subVectors(opp.pos, me.pos).setY(0);
    const dist = to.length();
    const dir = dist > 1e-3 ? to.clone().divideScalar(dist) : new THREE.Vector3(1, 0, 0);
    const steer = (d: THREE.Vector3) => { it.x = d.x; it.y = d.z; };

    // --- reactive block
    const oppAttacking = opp.state === 'attack' || opp.state === 'blast';
    if (oppAttacking && !this.sawAttack) {
      this.sawAttack = true;
      if (dist < 2.2 && me.canAct && Math.random() < this.level * 0.55) this.blockTimer = 0.35 + Math.random() * 0.25;
    }
    if (!oppAttacking) this.sawAttack = false;
    if (this.blockTimer > 0) { this.blockTimer -= dt; it.block = true; return it; }

    // --- continue a combo
    if (me.state === 'attack') {
      this.comboDelay -= dt;
      if (this.comboLeft > 0 && this.comboDelay <= 0) {
        this.comboLeft--; this.comboDelay = 0.08;
        if (Math.random() < 0.4) it.kick = true; else it.punch = true; // mix P/K like a player
      }
      return it;
    }
    if (!me.canAct && me.state !== 'charge') return it;

    // --- decide
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.35 + Math.random() * 0.6;
      const r = Math.random();
      if (opp.pos.y - me.pos.y > 1.2) {
        // opponent flying out of punch reach (stopgap until the CPU rework): shoot or power up
        if (me.ki >= KI.blastCost && r < 0.6) { it.ki = true; this.mode = 'wait'; }
        else this.mode = me.ki < 60 ? 'charge' : 'circle';
      } else if (dist > 4.2) {
        if (me.ki >= KI.blastCost && r < 0.3) { it.ki = true; this.mode = 'wait'; }
        else if (me.ki < 50 && r < 0.45) this.mode = 'charge';
        else this.mode = r < 0.8 ? 'approach' : 'circle';
        if (this.mode === 'approach' && Math.random() < 0.35) it.dash = true;
      } else if (dist > 1.5) {
        this.mode = r < 0.55 ? 'approach' : r < 0.85 ? 'circle' : 'retreat';
        if (this.mode === 'approach' && Math.random() < 0.3) it.dash = true;
        if (Math.random() < 0.25) this.circleDir *= -1;
      } else {
        this.mode = r < 0.25 + this.level * 0.5 ? 'pressure' : r < 0.85 ? 'circle' : 'retreat';
      }
    }

    switch (this.mode) {
      case 'approach': steer(dir); break;
      case 'retreat': steer(dir.clone().negate()); break;
      case 'circle': {
        const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(this.circleDir);
        steer(side.addScaledVector(dir, dist > 2.5 ? 0.4 : -0.1).normalize());
        break;
      }
      case 'charge':
        it.charge = me.ki < 90;
        if (dist < 3) this.mode = 'approach';
        break;
      case 'pressure':
        if (dist > 1.25) steer(dir);
        else {
          if (Math.random() < 0.3) it.kick = true;
          else { it.punch = true; this.comboLeft = 1 + Math.floor(Math.random() * 4); this.comboDelay = 0.1; } // 2–5 hits
          this.mode = 'wait'; this.timer = 0.4 + Math.random() * 0.4;
        }
        break;
      case 'wait': break;
    }
    return it;
  }
}
