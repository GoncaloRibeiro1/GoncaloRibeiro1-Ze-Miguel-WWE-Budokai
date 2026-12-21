import { FLY, KI, MOVE } from '../data/config';
import type { CharacterDef } from '../data/characters';

// ============================================================
//  A fighter's actual numbers: the base values in config.ts
//  times the character's multipliers (CharacterDef.stats).
//  Resolved once per fighter, so the rules read `stats.x` and
//  never combine config and character themselves.
//  Global feel (gravity, accel, ring, camera, homing stop distance
//  and cap) stays in config.ts: the same for everyone.
// ============================================================

export interface FighterStats {
  maxHp: number;
  power: number;          // damage multiplier
  walkSpeed: number;
  dashSpeed: number;      // evasive dash
  homingSpeed: number;    // homing dash
  flySpeed: number;
  riseSpeed: number;
  fallSpeed: number;
  jumpVel: number;
  kiChargeRate: number;
}

export function resolveStats(def: CharacterDef): FighterStats {
  const { speed = 1, power = 1, toughness = 1, jump = 1, ki = 1 } = def.stats ?? {};
  return {
    maxHp: 100 * toughness,
    power,
    walkSpeed: MOVE.walkSpeed * speed,
    dashSpeed: MOVE.dashSpeed * speed,
    homingSpeed: MOVE.homingSpeed * speed,
    flySpeed: FLY.speed * speed,
    riseSpeed: FLY.riseSpeed * speed,
    fallSpeed: FLY.fallSpeed * speed,
    jumpVel: MOVE.jumpVel * Math.sqrt(jump), // height ∝ v², so √ makes `jump` scale the height
    kiChargeRate: KI.chargeRate * ki,
  };
}
