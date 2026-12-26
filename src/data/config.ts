// ============================================================
//  TUNING — most of the "feel" lives here. Tweak and reload.
//  These are the STANDARD fighter's numbers; characters scale
//  some of them with multipliers (characters.ts → StatMods,
//  resolved in model/FighterStats.ts).
// ============================================================

/** Sizes and camera limits of each arena: data/arenas.ts. */
export const RING = {
  matY: 1.0,          // height of the mat (or platform) above the ground around it, in every arena
  ropeHeights: [0.45, 0.85, 1.25],
};

export const MOVE = {
  walkSpeed: 4.2,     // was 3.4
  accel: 22,          // higher = snappier starts (exponential approach rate) — was 14
  friction: 18,       // higher = stops faster when you let go — was 10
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

/** Strings (the hit table itself is data/attacks.ts). */
export const COMBO = {
  buffer: 2,           // P/K presses remembered ahead during a string (more = mashing keeps going longer after you stop)

  // COUNTER-HIT: your hit lands while the opponent is winding up an attack (or ki blast)
  counterDamage: 1.5,  // damage multiplier
  counterStun: 0.15,   // extra hitstun on a light counter-hit, to start your own string

  // REVERSAL: while being hit, press P / K shortly before the next hit lands
  reversalWindow: 0.12,   // seconds a press stays "armed" (the next hit must land inside it)
  reversalLockout: 0.35,  // after a wasted try, no new one for this long; pressing again restarts it (no mashing)
  reversalKi: 25,         // ki spent on a successful reversal (not enough ki = no reversal)
  reversalStun: 0.4,      // how long the reversed attacker is stunned

  // CANCELS: a hit that landed can be cut short with a dash (once per combo) or a ki blast (costs its ki)

  // JUGGLE: each hit on an airborne victim pops them up less, so no juggle lasts forever.
  // A second launcher in the same combo knocks away instead.
  jugglePop: 5,        // upward speed of the first air hit
  juggleDecay: 0.7,    // …minus this for every further one

  // CLASH: both attacks go active at (nearly) the same moment in range
  clashWindow: 0.035,  // seconds of tolerance between the two attacks' active starts (~2 frames; covers P1/P2 update order)
  clashPush: 3,        // both slide apart at this speed
  clashStun: 0.2,      // both recoil this long, then are free
};

/**
 * TELEPORT: press block just before a melee hit lands (on guard, or while being hit) and
 * reappear behind the attacker, who is left facing the wrong way: they can't hit or guard
 * until they turn round (move toward you, or press an attack), which takes `turnTime`.
 * A wasted press waits COMBO.reversalLockout, like a reversal.
 */
export const TELEPORT = {
  window: 0.12,        // seconds a block press stays armed (the hit must land inside it)
  ki: 15,              // not enough ki = no teleport
  vanishTime: 0.06,    // gone (and untouchable) this long, then free to act
  turnTime: 0.18,      // how long turning round takes. Longer = bigger advantage for whoever teleported
  behind: 1.0,         // metres behind the attacker (inside jab range)
};

/** Knockdowns: how long you stay on the mat (invulnerable the whole time). */
export const RECOVER = {
  downTime: 1.0,      // lying on the mat after a launch / knockaway lands — was 0.7
  getupTime: 0.2,     // standing-up animation, then free to act — was 0.32
  quickRiseAfter: 0.2, // QUICK RISE: press any button while down → get up once you've been down this long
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
  distPerSep: 1.0,    // extra distance per metre of separation
  height: 1.55,       // camera height above the mat (scaled with zoom)
  heightPerDist: 0.12,
  lookHeight: 0.95,
  followRate: 9,      // how fast the camera re-centres — was 6
  rotateRate: 4.5,    // how fast the camera swings around (Budokai orbit) — was 3.2
  zoomRate: 6,        // was 4
  dashZoomRate: 1.2,  // slower zoom-IN while someone homing-dashes (stays wide; the hit does the zoom)
  heightFollowHigh: 0.5,  // camera centre rises by this × the higher fighter's height (was 0.35)…
  heightFollowLow: 0.4,   // …plus this × the lower one's (both flying → follows them up)
  distPerHeight: 0.8,     // extra distance per metre of height difference (was 0.6)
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
  blastFireAt: 0.16,  // seconds from the press until the blast leaves the hands (hit before this = COUNTER)
  blastEnd: 0.34,     // free to act again — was 0.45
  blastSpeed: 13,
  blastDamage: 7,
};

/** TRANSFORMATION: a full ki bar, then L2 + R2 + ○ (O + U on the keyboard). Who can, and into what: `becomes` in characters.ts. */
export const TRANSFORM = {
  burstAt: 1.9,        // seconds of powering up until the clothes fly off
  time: 3.1,           // …and until the fight goes on. Nobody can touch or be touched in all this time
  kiCost: 100,         // the whole bar
  // how much stronger the new form is, × its own stats (picked on the character select it has only those)
  power: 1.2,          // damage
  speed: 1.1,          // walking, flying and dashing
};

/** A button appears and the first to press it wins (model/ButtonRace.ts): what decides both kinds of clash below. */
export const BUTTON_RACE = {
  promptDelay: [0.6, 1.3], // seconds until the button appears: random, so nobody can press by rhythm
  timeLimit: 2.5,        // nobody presses it in time: a draw
  lockout: 0.4,          // after a wrong (or early) press, yours don't count for this long
};

/** BLAST CLASH: two ki blasts meet, and the first to press the button on screen wins (model/BlastClashModel.ts). */
export const BLAST_CLASH = {
  touchDist: 0.9,        // metres between the two blasts that count as meeting
  damageTimes: 2,        // × KI.blastDamage for the loser; it can't be blocked or dodged
  returnSpeed: 16,       // m/s of the winner's blast
  // looks: distance between the two while they push, and their size (1 = a normal blast)
  gap: 0.6,
  pushSize: 1.5,
  winSize: 3,
};

/** SPECIAL CLASH: both players happen to call their special together; best of 3 races, and only the winner's comes out. */
export const SPECIAL_CLASH = {
  window: 0.2,           // seconds everything stands still when a special is called: the other's call counts as "together" in here
  grace: 0.15,           // …and this much longer once it has started, while it's only winding up. After that a special with a
                         // cutscene has to wait for the other to be over: it would make its user untouchable, and theirs would hit nothing
  wins: 2,
  roundPause: 0.7,       // between one race and the next
  endPause: 0.7,         // from the last one to the winner's special
};
