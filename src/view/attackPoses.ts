import type { AttackId } from '../data/attacks';
import { POSES, type Pose } from './rig';

/** What each attack in data/attacks.ts looks like: wind-up pose, then strike pose.
 *  Typed by AttackId, so a new attack without poses is a compile error. */
export const ATTACK_POSES: Record<AttackId, { windup: Pose; strike: Pose }> = {
  jab:      { windup: POSES.jabW, strike: POSES.jabS },
  kick:     { windup: POSES.kickW, strike: POSES.snapS },
  cross:    { windup: POSES.crossW, strike: POSES.crossS },
  riser:    { windup: POSES.kneeW, strike: POSES.kneeS },
  hook:     { windup: POSES.hookW, strike: POSES.hookS },
  breaker:  { windup: POSES.kickW, strike: POSES.kickS },
  elbow:    { windup: POSES.hookW, strike: POSES.hookS },
  stagger:  { windup: POSES.bodyW, strike: POSES.bodyS },
  body:     { windup: POSES.bodyW, strike: POSES.bodyS },
  slam:     { windup: POSES.roundW, strike: POSES.roundS },
  upper:    { windup: POSES.upperW, strike: POSES.upperS },
  highKick: { windup: POSES.highW, strike: POSES.highS },
};
