// ============================================================
//  TUNING — most of the "feel" lives here. Tweak and reload.
//  These are the STANDARD fighter's numbers; characters scale
//  some of them with multipliers (characters.ts → StatMods,
//  resolved in model/FighterStats.ts).
// ============================================================

export const RING = {
  half: 5,            // ropes are at ±half (world units ≈ metres)
  inner: 4.55,        // how far fighters can walk before touching the ropes
  matY: 1.0,          // height of the mat above the arena floor
  ropeHeights: [0.45, 0.85, 1.25],
};

export const MOVE = {
  walkSpeed: 3.4,
  accel: 14,          // higher = snappier starts (exponential approach rate)
  friction: 10,       // higher = stops faster when you let go
  // evasive dash (sideways / away from the opponent): a short fixed burst
  dashSpeed: 12,
  dashTime: 0.2,
  // homing dash (toward the opponent, or no direction held): flies at them and stops in reach
  homingSpeed: 15,       // m/s, mid-range (~4.5 m) is covered in ~0.25 s
  homingMaxDist: 6.5,    // can't cross the whole ring in one dash
  homingStopDist: 1.1,   // ends this far from the opponent (inside jab range 1.35)
  homingCone: 0.5,       // stick direction counts as "toward" if dot(dir, toOpponent) > this (≈60°)
  jumpVel: 7.8,
  gravity: 24,
  airControl: 3,
  pushRadius: 0.75,   // fighters can't overlap closer than this
};

/** Flight, for characters with `canFly`. Hold ascend in a jump to take off. */
export const FLY = {
  speed: 4.2,          // horizontal speed while flying (× character speed)
  riseSpeed: 4.5,      // m/s while holding ascend (also: a jump turns into flight once it slows to this)
  fallSpeed: 5.5,      // m/s while holding descend
  vAccel: 10,          // how fast vertical speed reaches its target (exponential rate)
  maxHeight: 3.0,      // metres above the mat
};

export const CAMERA = {
  fov: 38,
  minDist: 5.0,       // closest zoom (fighters touching)
  maxDist: 11.5,      // furthest zoom (fighters on opposite ropes)
  distPerSep: 1.0,    // extra distance per metre of separation
  height: 1.55,       // camera height above the mat (scaled with zoom)
  heightPerDist: 0.12,
  lookHeight: 0.95,
  followRate: 6,      // how fast the camera re-centres
  rotateRate: 3.2,    // how fast the camera swings around (Budokai orbit)
  zoomRate: 4,
  dashZoomRate: 1.2,  // slower zoom-IN while someone homing-dashes (stays wide; the hit does the zoom)
  heightFollowHigh: 0.5,  // camera centre rises by this × the higher fighter's height (was 0.35)…
  heightFollowLow: 0.4,   // …plus this × the lower one's (both flying → follows them up)
  distPerHeight: 0.8,     // extra distance per metre of height difference (was 0.6)
  maxRadius: 13,      // keep the camera inside the crowd barrier
};

export const FEEL = {
  hitStopLight: 0.055,  // freeze-frame on hit (seconds)
  hitStopHeavy: 0.13,
  shakeLight: 0.16,
  shakeHeavy: 0.5,
  zoomKickLight: 0.12,  // quick camera punch-in on hit
  zoomKickHeavy: 0.45,
  koSlowMo: 0.25,       // time scale during KO
  koSlowMoTime: 1.4,
};

export const KI = {
  max: 100,
  start: 30,
  chargeRate: 32,     // per second while holding charge
  blastCost: 20,
  blastSpeed: 13,
  blastDamage: 7,
};
