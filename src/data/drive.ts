// ============================================================
//  Driving: how the car feels, the camera behind it and the traffic.
//  Metres, seconds, radians.
// ============================================================

export const CAR = {
  maxSpeed: 30.6,      // 110 km/h
  accel: 11,
  brake: 20,
  climb: 0.5,          // how much hills slow it down, or push it (1 = as in real life)
  coast: 2.6,          // slows down by itself with no pedal pressed
  reverse: 5.5,        // top speed backwards
  pavementSpeed: 8,    // off the road it can't go faster than this
  steerSlow: 0.6,      // how far the wheels turn, standing still…
  steerFast: 0.09,     // …and at top speed
  steerRate: 8,        // how quickly they follow the stick
  wheelbase: 2.9,
  drift: 0.3,          // how much of a bend it slides through sideways…
  grip: 6,             // …and how quickly that is over
  /** What it bumps with: circles along its middle. */
  circles: [-1.55, 0, 1.55], radius: 0.98,
  hardBump: 3.5,       // m/s into something: from here on, Zé's mother would notice
};

/** Drifting (the button held): the nose swings round quicker than the tyres can follow, and the tail hangs out. */
export const DRIFT = {
  from: 7,          // m/s: any slower and it only turns as usual
  turn: 1.45,       // how fast it swings round with the wheel all the way over, radians a second
  slide: 1,         // like CAR.drift and CAR.grip, but loose: slide / grip × turn = how far sideways it goes
  grip: 2.4,
  scrub: 5,         // m/s lost every second when it's right across the road
  into: 9, out: 6,  // how quickly it lets go, and grips again
  look: 0.6,        // how far the camera turns from the nose to where the car is really going
};

/** Behind the car and above it. */
export const CHASE = { back: 8.6, height: 4.7, look: 1, ahead: 4.5, fov: 54, fovFast: 74, turn: 3.6 };

export const TRAFFIC = {
  each: 8,          // cars in each direction
  speed: 10.5,
  accel: 4, brake: 11,
  corner: 3.4,      // sideways m/s² they put up with: how slow they take bends
  gap: 6.4,         // from the middle of one car to the middle of the next, standing still
  sight: 15,        // how far ahead they look
  stun: 1.4,        // seconds they stand still after being hit
  patience: 2.2,    // …and behind someone in the way, before they honk
  hidden: 100,      // one that reaches the end of its way starts again only this far from the player
};

export const ARRIVE = { brake: 12, wait: 2.6 }; // how hard it stops at the school, and how long until they talk

/** The school's bell: seconds from the garden until it rings, and from when the clock turns red. Late = MISSION FAILED. */
export const BELL = { time: 60, hurry: 15, wait: 2.4 };
