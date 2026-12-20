import { POSES, type Pose } from './rig';

/** What each attack in data/attacks.ts looks like: wind-up pose, then strike pose. */
export const ATTACK_POSES: Record<string, { windup: Pose; strike: Pose }> = {
  jab:   { windup: POSES.jabW, strike: POSES.jabS },
  cross: { windup: POSES.crossW, strike: POSES.crossS },
  upper: { windup: POSES.upperW, strike: POSES.upperS },
  kick:  { windup: POSES.kickW, strike: POSES.kickS },
};
