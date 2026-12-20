// ============================================================
//  TUNING — most of the "feel" lives here. Tweak and reload.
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
  dashSpeed: 12,
  dashTime: 0.2,
  jumpVel: 7.8,
  gravity: 24,
  airControl: 3,
  pushRadius: 0.75,   // fighters can't overlap closer than this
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
