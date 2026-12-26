// ============================================================
//  2D "paper-doll" rig.
//  Each fighter is drawn every frame onto its own canvas from a
//  skeleton pose. Poses are blended smoothly, so motion never
//  snaps between frames (the Simpsons-arcade clunkiness).
//  A head can also be a picture (look.face, see drawFace).
// ============================================================

import type { Look } from '../data/characters';
import { faceImage } from './faces';
import { drawClothedBody } from './clothedBody';
import { drawFurBody } from './furBody';
import { drawMuscleBody } from './muscleBody';
import { add, lerp, lerpV, mul, OUTLINE, OUTLINE_W, shade, v, type Joints, type V } from './rigMath';

/** [upper segment angle, joint bend] in degrees. 0 = pointing straight down, + = forward. */
export type Limb = [number, number];

export interface Pose {
  lean: number;   // torso lean, + = forward
  head: number;   // extra head tilt, + = forward (looking down)
  armF: Limb;     // front arm (closer to camera) — angles relative to the torso
  armB: Limb;     // back arm
  legF: Limb;     // front leg — angles relative to the world
  legB: Limb;
  rot: number;    // whole-body rotation around the hip, − = falling backwards
}

const pose = (lean: number, head: number, armF: Limb, armB: Limb, legF: Limb, legB: Limb, rot = 0): Pose =>
  ({ lean, head, armF, armB, legF, legB, rot });

export const POSES = {
  idle:     pose(6, -4, [48, 108], [28, 118], [22, -40], [-14, -22]),
  idle2:    pose(9, -2, [52, 102], [32, 112], [24, -46], [-12, -28]),
  walkA:    pose(10, -4, [50, 104], [26, 116], [32, -22], [-26, -34]),
  walkB:    pose(10, -4, [46, 108], [30, 112], [-20, -36], [28, -16]),
  // wrestlers: arms open, ready to grapple, face and chest in view
  wrestle:  pose(8, -6, [14, 74], [52, 46], [26, -42], [-18, -22]),
  wrestle2: pose(11, -4, [19, 70], [56, 42], [28, -48], [-16, -28]),
  wrestleWalkA: pose(12, -6, [10, 76], [56, 44], [32, -22], [-26, -34]),
  wrestleWalkB: pose(12, -6, [22, 68], [46, 50], [-20, -36], [28, -16]),
  // homing dash: Superman-style flying lunge, body near horizontal, fists leading, legs trailing
  dashLunge: pose(6, -56, [150, 22], [126, 36], [-26, -26], [-44, -14], 62),
  // evasive dash: quick hop back / aside, leaning away with the guard up
  dashEvade: pose(-14, 6, [68, 128], [52, 132], [40, -78], [6, -62]),
  fly:      pose(12, -6, [56, 100], [34, 110], [26, -62], [-6, -58]),
  fly2:     pose(14, -4, [60, 96], [38, 106], [22, -70], [-10, -64]),
  jump:     pose(4, -6, [70, 100], [-25, 70], [62, -115], [22, -100]),
  jabW:     pose(2, -4, [38, 124], [28, 116], [20, -40], [-16, -22]),
  jabS:     pose(16, -6, [90, 4], [24, 118], [32, -34], [-22, -14]),
  crossW:   pose(-2, -4, [52, 110], [14, 126], [20, -40], [-16, -22]),
  crossS:   pose(24, -8, [38, 112], [92, 2], [38, -30], [-30, -10]),
  upperW:   pose(-4, 6, [8, 145], [30, 110], [42, -85], [-12, -70]),
  upperS:   pose(-14, -18, [168, 8], [18, 95], [14, -14], [-22, -4]),
  hookW:    pose(-6, -4, [30, 120], [30, 112], [22, -40], [-16, -24]),
  hookS:    pose(20, -6, [76, 34], [22, 118], [34, -36], [-24, -12]),
  bodyW:    pose(8, -6, [46, 108], [14, 128], [30, -56], [-20, -34]),
  bodyS:    pose(32, -16, [54, 112], [52, 6], [46, -58], [-34, -8]),
  kickW:    pose(-8, -4, [60, 100], [-20, 70], [75, -125], [-8, -10]),
  snapS:    pose(-14, -6, [54, 100], [-14, 66], [76, -6], [-12, -8]),   // mid snap kick
  kickS:    pose(-26, -6, [42, 92], [-62, 40], [100, -4], [-14, -8]),   // side kick
  kneeW:    pose(4, -6, [62, 104], [42, 112], [44, -96], [-12, -18]),
  kneeS:    pose(-4, -10, [70, 40], [60, 50], [104, -138], [-10, -10]),
  roundW:   pose(-12, -4, [66, 100], [-24, 70], [88, -130], [-6, -10]),
  roundS:   pose(-34, -10, [44, 96], [-70, 30], [122, -16], [-10, -6]),
  highW:    pose(-16, -6, [70, 96], [-30, 64], [96, -138], [-4, -8]),
  highS:    pose(-42, -14, [40, 90], [-90, 20], [152, -4], [-6, -4]),   // finisher: head-high kick
  hit:      pose(-24, -26, [-22, 44], [-44, 34], [16, -26], [-26, -14]),
  hit2:     pose(-16, -10, [-10, 60], [-30, 50], [20, -30], [-20, -18]),
  launched: pose(-12, -20, [150, 20], [170, 10], [30, -34], [8, -55], -55),
  down:     pose(0, 4, [10, 14], [-12, 10], [6, -6], [-6, -8], -88),
  pinned:   pose(0, 10, [26, 30], [-24, 22], [14, -20], [-10, -4], -88), // under something heavy: limbs flap
  getup:    pose(32, -6, [52, 62], [22, 64], [72, -135], [0, -105]),
  block:    pose(-6, 10, [72, 142], [62, 140], [24, -42], [-18, -24]),
  charge:   pose(-8, -14, [-18, -18], [-28, -16], [32, -28], [-32, -26]),
  charge2:  pose(-10, -18, [-22, -22], [-32, -20], [34, -30], [-34, -28]),
  blastW:   pose(-12, -4, [-52, 44], [-62, 44], [36, -34], [-28, -18]),
  blastS:   pose(20, -6, [90, 0], [86, 0], [42, -32], [-32, -10]),
  victory:  pose(-2, -10, [176, 2], [22, 104], [12, -10], [-12, -8]),
} satisfies Record<string, Pose>;

/** Turning into someone else (view/TransformView.ts). */
export const TRANSFORM_POSES = {
  gather:  pose(12, 10, [-34, 74], [-20, 80], [36, -52], [-26, -34]),   // fists clenched at the waist, holding it all in
  gather2: pose(15, 13, [-38, 78], [-24, 84], [39, -58], [-28, -40]),
  burst:   pose(-12, -20, [24, 34], [-36, 22], [32, -26], [-32, -24]),  // chest out, fists down at both sides
  burst2:  pose(-10, -18, [20, 38], [-32, 26], [33, -29], [-33, -27]),
  cut:     pose(-16, -24, [112, -6], [-76, -8], [34, -26], [-34, -22]), // never seen: arms away from the body, to cut the clothes out
} satisfies Record<string, Pose>;

/** Nandão and his phone (view/specials/PiuPiuSpecialView.ts). */
export const PHONE_POSES = {
  look:   pose(-8, 2, [64, 78], [40, 74], [16, -24], [-14, -16]),   // at arm's length, leaning back to read it
  tap:    pose(-4, 6, [64, 78], [66, 66], [16, -24], [-14, -16]),
  shock:  pose(-20, -10, [72, 70], [120, 40], [24, -30], [-24, -12]),
} satisfies Record<string, Pose>;

/** Zé Augusto and his armchair (view/specials/ArmchairSpecialView.ts). */
export const CHAIR_POSES = {
  call:    pose(-6, -16, [172, 6], [20, 70], [18, -24], [-16, -14]),   // pointing at the sky
  wait:    pose(0, -2, [-8, 26], [-14, 30], [10, -12], [-8, -8]),
  oops:    pose(16, 18, [30, 96], [96, 116], [16, -26], [-14, -18]),   // it missed: hand on the face
  strollA: pose(-2, 0, [-34, 44], [-40, 50], [22, -10], [-18, -20]),   // hands behind his back, no hurry
  strollB: pose(-1, 2, [-34, 44], [-40, 50], [-14, -24], [20, -8]),
  lie:     pose(-56, 6, [34, 78], [40, 84], [80, -4], [74, 2]),        // reclined, hands on the belly
  lieIn:   pose(-54, 3, [38, 72], [44, 78], [80, -4], [74, 2]),
  stretch: pose(-34, -8, [160, 14], [148, 20], [82, -30], [76, -24]),
} satisfies Record<string, Pose>;

/** In front of Zé Miguel's hair (view/specials/HairSpecialView.ts). */
export const SWOON_POSES = {
  heart:  pose(8, -6, [34, 124], [26, 128], [8, -14], [-8, -10]),    // both hands on the heart, leaning in
  heart2: pose(11, -10, [38, 120], [30, 124], [10, -18], [-6, -14]),
  dizzy:  pose(-16, -14, [128, 118], [-30, 20], [14, -36], [-12, -30]), // back of the hand on the forehead, knees giving
  dizzy2: pose(-22, -20, [132, 114], [-38, 16], [20, -46], [-8, -36]),
} satisfies Record<string, Pose>;

/** Waiting at the dinner table until old age, and Zé Miguel turning up for the toast (view/specials/LateSpecialView.ts). */
export const LATE_POSES = {
  walkA:     pose(3, -3, [34, 14], [-30, 18], [26, -10], [-22, -20]),
  walkB:     pose(3, -3, [-26, 18], [28, 16], [-18, -24], [24, -8]),
  host:      pose(0, -2, [34, 78], [-10, 20], [8, -10], [-10, -8]),       // glass in hand
  host2:     pose(2, 1, [38, 82], [-13, 24], [8, -12], [-10, -10]),
  wait:      pose(-4, 8, [28, 84], [30, 96], [14, -14], [-10, -8]),       // is he coming or not?
  tired:     pose(20, 10, [18, 62], [-8, 24], [24, -44], [-16, -26]),
  tired2:    pose(25, 15, [12, 60], [-12, 24], [26, -50], [-14, -32]),
  old:       pose(40, -22, [-26, 44], [-62, 70], [26, -56], [-2, -44]),   // bent over a stick, a hand on the back
  old2:      pose(43, -22, [-28, 42], [-62, 72], [27, -59], [-1, -47]),
  cheers:    pose(-3, -6, [112, 26], [-14, 24], [10, -10], [-12, -8]),
  oldCheers: pose(24, -24, [94, 20], [-50, 66], [24, -50], [-6, -40]),
} satisfies Record<string, Pose>;

/** João at the door of his plane, and under his glider (view/specials/AirRaidSpecialView.ts). */
export const RAID_POSES = {
  aim:    pose(-12, -4, [196, -52], [62, 24], [30, -34], [-24, -14]),   // missile up beside his head, the other arm pointing at the target
  throw:  pose(30, -14, [66, 8], [-34, 30], [46, -44], [-30, -8]),
  leap:   pose(18, -20, [140, 20], [-120, -20], [58, -70], [-34, -40]), // arms and legs everywhere
  hang:   pose(2, -4, [158, 14], [-168, -10], [26, -34], [-8, -40]),    // from the handles
  hang2:  pose(-4, -2, [158, 14], [-168, -10], [10, -40], [-20, -26]),
  landed: pose(20, -12, [40, 70], [-30, 50], [58, -92], [-6, -70]),     // knees giving
} satisfies Record<string, Pose>;

/** Tiago with his basketball, and whoever he dunks on (view/specials/DunkSpecialView.ts). */
export const DUNK_POSES = {
  catch:   pose(-4, -14, [64, 60], [50, 66], [22, -36], [-16, -22]),    // looking up for the ball
  spin:    pose(-3, -10, [88, 66], [-34, 82], [16, -14], [-14, -8]),   // on a fingertip, the other hand on the hip
  runA:    pose(20, -10, [44, 40], [-54, 70], [58, -46], [-38, -58]),
  runB:    pose(20, -10, [44, 40], [30, 90], [-34, -62], [54, -50]),
  soar:    pose(-4, -8, [176, -8], [58, 30], [84, -34], [-58, -26]),    // legs wide apart, the ball as high as it goes
  slam:    pose(16, 2, [150, 8], [-46, 40], [52, -80], [-6, -84]),
  hang:    pose(2, -6, [176, 2], [168, 6], [34, -50], [10, -66]),
  hang2:   pose(-8, -4, [186, 0], [178, 4], [2, -40], [-26, -46]),
  startle: pose(-20, -8, [70, 40], [96, 34], [34, -18], [-26, -30]),    // what was THAT
  lookUp:  pose(-14, -26, [64, 90], [40, 104], [20, -34], [-22, -26]),
  cower:   pose(20, 14, [118, 96], [104, 104], [38, -84], [-8, -70]),   // arms over the head
} satisfies Record<string, Pose>;

/** Dinis's penalty, and whoever is in goal (view/specials/PenaltySpecialView.ts). The run-up and the kick are FOOT_POSES. */
export const PENALTY_POSES = {
  hold:    pose(-2, 6, [34, 62], [28, 68], [12, -14], [-10, -10]),      // the ball in both hands
  put:     pose(66, -34, [-40, 12], [-46, 16], [62, -104], [16, -88]),  // down it goes
  breathe: pose(-4, -6, [-34, 82], [-40, 86], [14, -10], [-14, -8]),    // hands on his hips
  breathe2: pose(-8, -10, [-38, 86], [-44, 90], [14, -10], [-14, -8]),
  watch:   pose(12, -10, [30, 66], [16, 74], [26, -40], [-20, -22]),    // is it going in?
  cheer:   pose(-6, -16, [164, 12], [150, 18], [20, -40], [-14, -38]),
  cheer2:  pose(-2, -12, [176, -4], [164, 4], [8, -14], [-10, -12]),
  startle: pose(-20, -8, [70, 40], [96, 34], [34, -18], [-26, -30]),
  keeper:  pose(20, -16, [40, 44], [20, 56], [44, -74], [-14, -62]),    // bouncing on the line, hands ready
  keeper2: pose(25, -20, [46, 40], [26, 52], [50, -86], [-10, -74]),
  save:    pose(12, -4, [62, 28], [50, 40], [46, -30], [-34, -14]),     // round the ball, heels dug in
  save2:   pose(15, 0, [58, 32], [46, 44], [48, -34], [-36, -16]),
  net:     pose(-18, 4, [86, 26], [76, 36], [46, -24], [6, -34]),
  net2:    pose(-22, 0, [90, 22], [80, 32], [50, -28], [10, -38]),
  through: pose(-6, 10, [76, 34], [66, 44], [52, -20], [24, -44], -52), // still holding it
} satisfies Record<string, Pose>;

/** At the table football, and what comes after it (view/specials/SoreLoserSpecialView.ts). */
export const TABLE_POSES = {
  play:   pose(14, 6, [2, 42], [12, 48], [18, -20], [-16, -12]),       // bent over, a hand on each rod
  play2:  pose(18, 4, [-6, 58], [4, 38], [22, -26], [-18, -14]),
  sulk:   pose(6, 20, [26, 112], [20, 116], [8, -8], [-8, -6]),         // drying his eyes
  sulk2:  pose(9, 24, [28, 112], [22, 116], [8, -10], [-8, -8]),
} satisfies Record<string, Pose>;

/** Márcia with her phone (in the far hand), and whoever she wants in the picture (view/specials/PhotoSpecialView.ts). */
export const PHOTO_POSES = {
  hold:    pose(-2, 4, [-6, 24], [34, 72], [12, -14], [-10, -10]),      // the phone in front of her
  kneel:   pose(10, -6, [70, 56], [70, 52], [84, -86], [-4, -84]),      // one knee on the floor, the phone up in both hands
  kneel2:  pose(17, -8, [72, 50], [72, 46], [88, -92], [0, -86]),       // …leaning in for a better angle
  look:    pose(2, 16, [26, 88], [34, 76], [10, -12], [-10, -8]),       // at the screen
  call:    pose(6, -6, [70, 20], [26, 80], [18, -18], [-14, -10]),      // come here, come here
  call2:   pose(3, -4, [66, 92], [26, 80], [18, -18], [-14, -10]),
  dazed:   pose(-9, -12, [16, 14], [-16, 16], [16, -26], [-16, -20]),   // burnt, swaying, arms hanging
  dazed2:  pose(9, 10, [8, 10], [-6, 14], [20, -34], [-12, -26]),
  huh:     pose(-6, -4, [22, 104], [-8, 24], [12, -12], [-10, -8]),     // me?
  huh2:    pose(-3, 2, [26, 108], [-10, 26], [13, -14], [-10, -10]),
  smile:   pose(-6, -8, [-36, 88], [120, 96], [18, -10], [-14, -6]),    // hand on the hip, the other behind the head
  smile2:  pose(-3, -5, [-34, 84], [124, 92], [20, -14], [-14, -8]),
  muscle:  pose(-4, -8, [98, 104], [112, 98], [22, -26], [-20, -16]),
} satisfies Record<string, Pose>;

/** Dancing with Rita, for whoever can't be drawn from the front (view/specials/danceMoves.ts). */
export const DANCE_POSES = {
  hang:     pose(0, -2, [6, 14], [-8, 16], [10, -14], [-10, -10]),
  shoulder: pose(-2, -4, [56, 128], [-8, 16], [12, -18], [-12, -12]),
  crossed:  pose(2, 0, [56, 126], [50, 122], [12, -18], [-12, -14]),
  roll:     pose(8, 4, [44, 84], [44, 84], [18, -30], [-12, -24]),
  swing:    pose(12, 6, [20, 34], [14, 36], [20, -34], [-10, -28]),
  left:     pose(-10, -8, [70, 118], [-34, 26], [24, -30], [-16, -10]),
  right:    pose(12, 6, [-34, 26], [74, 112], [14, -34], [-22, -14]),
} satisfies Record<string, Pose>;

/** How that dance ends for the opponent (view/specials/DanceSpecialView.ts): folded round her hip. */
export const BUMPED: Pose = pose(-34, 14, [70, 20], [86, 16], [50, -20], [30, -30], -12);

/** Guga's friend getting a lift (view/specials/RoadTripSpecialView.ts). */
export const LIFT_POSES = {
  thumb:  pose(-3, -4, [74, 14], [-14, 24], [12, -10], [-12, -8]),      // at the roadside, thumb out
  thumb2: pose(-1, -2, [88, 10], [-12, 26], [13, -13], [-11, -10]),
  handle: pose(12, 0, [62, 18], [-16, 30], [22, -22], [-18, -14]),
  getIn:  pose(14, 4, [30, 60], [24, 66], [84, -96], [40, -104]),      // head down, one leg in first
} satisfies Record<string, Pose>;

/** Around the house in the story: carrying things to the table, and sitting at it (view/story, scenes/ErrandScene). */
export const HOME_POSES = {
  stand:   pose(0, -2, [-6, 24], [-12, 28], [10, -12], [-8, -8]),
  stand2:  pose(2, -1, [-4, 27], [-10, 31], [11, -15], [-8, -10]),
  tell:    pose(3, -6, [58, 62], [-10, 30], [12, -14], [-10, -8]),       // a hand goes along with the words
  tell2:   pose(5, -3, [74, 40], [-8, 34], [13, -16], [-10, -9]),
  scold:   pose(12, -10, [84, 12], [36, 96], [18, -20], [-14, -8]),      // finger pointed, the other hand on the hip
  scold2:  pose(15, -8, [92, 6], [36, 98], [20, -24], [-15, -9]),
  walkA:   pose(5, -4, [30, 26], [-28, 30], [30, -14], [-24, -26]),
  walkB:   pose(5, -4, [-24, 28], [28, 26], [-20, -28], [28, -12]),
  carry:   pose(-3, 2, [22, 66], [16, 72], [12, -14], [-10, -10]),
  carry2:  pose(-2, 3, [24, 66], [18, 72], [13, -17], [-10, -12]),
  carryA:  pose(-2, 2, [22, 66], [16, 72], [30, -16], [-24, -28]),
  carryB:  pose(-2, 2, [25, 64], [19, 70], [-20, -30], [28, -14]),
  sit:     pose(3, 2, [26, 66], [18, 74], [84, -80], [78, -76]),
  bite:    pose(9, 8, [46, 104], [20, 74], [84, -80], [78, -76]),        // fork to the mouth
  chat:    pose(4, -4, [60, 58], [18, 74], [84, -80], [78, -76]),
  chat2:   pose(8, -2, [74, 40], [20, 72], [84, -80], [78, -76]),
  protest: pose(16, -12, [92, 38], [84, 46], [84, -80], [78, -76]),
  protest2: pose(10, -14, [112, 34], [104, 40], [84, -80], [78, -76]),
} satisfies Record<string, Pose>;

/** How a fighter stands and walks: [from, to] poses to swing between. The detailed bodies stand open, so you see face and chest. */
export const stance = (L: Look): { idle: [Pose, Pose]; walk: [Pose, Pose] } => (L.gear || L.outfit || L.fur
  ? { idle: [POSES.wrestle, POSES.wrestle2], walk: [POSES.wrestleWalkA, POSES.wrestleWalkB] }
  : { idle: [POSES.idle, POSES.idle2], walk: [POSES.walkA, POSES.walkB] });

const lerpLimb = (a: Limb, b: Limb, t: number): Limb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    lean: lerp(a.lean, b.lean, t), head: lerp(a.head, b.head, t),
    armF: lerpLimb(a.armF, b.armF, t), armB: lerpLimb(a.armB, b.armB, t),
    legF: lerpLimb(a.legF, b.legF, t), legB: lerpLimb(a.legB, b.legB, t),
    rot: lerp(a.rot, b.rot, t),
  };
}
export const clonePose = (p: Pose): Pose => lerpPose(p, p, 0);

// Look (colours / style) is pure data and lives in data/characters.ts.

/** The rig's own units: a fighter is drawn in a 256 × 256 square, scaled to whatever canvas it gets. */
export const RIG_SIZE = 256;
const FACE_H = 58; // height of a head picture (bigger than the drawn head, so faces are readable)

// skeleton sizes, in rig units
const S = { torso: 58, upperArm: 31, foreArm: 29, thigh: 42, shin: 42, headR: 17, ground: 246 };
export const RIG_GROUND = S.ground;

const rad = (d: number) => (d * Math.PI) / 180;
/** unit vector for an angle measured from "straight down", + = forward (+x) */
const dirDown = (deg: number): V => v(Math.sin(rad(deg)), Math.cos(rad(deg)));
/** unit vector for an angle measured from "straight up", + = forward */
const dirUp = (deg: number): V => v(Math.sin(rad(deg)), -Math.cos(rad(deg)));

function solve(p: Pose, bulk: number): Joints {
  const hip = v(0, 0);
  const up = dirUp(p.lean);
  const shoulder = add(hip, mul(up, S.torso * (0.94 + bulk * 0.06)));
  const chest = add(hip, mul(up, S.torso * 0.55));
  const headAngle = p.lean + p.head;
  const head = add(shoulder, mul(dirUp(headAngle), S.headR + 6));

  const arm = (l: Limb, sh: V) => {
    const elbow = add(sh, mul(dirDown(p.lean + l[0]), S.upperArm));
    const hand = add(elbow, mul(dirDown(p.lean + l[0] + l[1]), S.foreArm));
    return [elbow, hand];
  };
  const leg = (l: Limb) => {
    const knee = add(hip, mul(dirDown(l[0]), S.thigh));
    const foot = add(knee, mul(dirDown(l[0] + l[1]), S.shin));
    return [knee, foot];
  };
  const [elbowF, handF] = arm(p.armF, add(shoulder, v(3, 0)));
  const [elbowB, handB] = arm(p.armB, add(shoulder, v(-4, 0)));
  const [kneeF, footF] = leg(p.legF);
  const [kneeB, footB] = leg(p.legB);
  const j: Joints = { hip, chest, shoulder, head, headAngle, elbowF, handF, elbowB, handB, kneeF, footF, kneeB, footB };

  // whole-body rotation around the hip (for falls / lying down)
  if (p.rot) {
    const c = Math.cos(rad(p.rot)), s = Math.sin(rad(p.rot));
    for (const k of Object.keys(j) as (keyof Joints)[]) {
      const val = j[k];
      if (typeof val === 'object') j[k] = v(val.x * c - val.y * s, val.x * s + val.y * c) as never;
    }
    j.headAngle += p.rot;
  }

  // ground the body: lowest point touches the floor line
  const pts = [j.footF, j.footB, j.kneeF, j.kneeB, j.handF, j.handB, j.shoulder, j.hip];
  let maxY = Math.max(...pts.map((q) => q.y + 8));
  maxY = Math.max(maxY, j.head.y + S.headR);
  const off = v(128, S.ground - maxY);
  for (const k of Object.keys(j) as (keyof Joints)[]) {
    const val = j[k];
    if (typeof val === 'object') j[k] = add(val, off) as never;
  }
  return j;
}

function seg(ctx: CanvasRenderingContext2D, a: V, b: V, w: number, color: string) {
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = w + OUTLINE_W; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}
function dot(ctx: CanvasRenderingContext2D, c: V, r: number, color: string) {
  ctx.beginPath(); ctx.arc(c.x, c.y, r + OUTLINE_W / 2, 0, Math.PI * 2); ctx.fillStyle = OUTLINE; ctx.fill();
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
}
function drawArm(ctx: CanvasRenderingContext2D, sh: V, el: V, ha: V, L: Look, f: number) {
  const b = L.bulk;
  const sleeve = L.shirtless ? L.skin : L.top;
  seg(ctx, sh, el, 14 * b, shade(sleeve, f));
  seg(ctx, el, ha, 12 * b, shade(L.skin, f));
  seg(ctx, lerpV(el, ha, 0.62), lerpV(el, ha, 0.9), 13.5 * b, shade(L.wrist, f));
  dot(ctx, ha, 7.5 * b, shade(L.skin, f));
}

function drawLeg(ctx: CanvasRenderingContext2D, hip: V, kn: V, ft: V, L: Look, f: number, facing: number) {
  const b = L.bulk;
  if (L.legs === 'pants') {
    seg(ctx, hip, kn, 18 * b, shade(L.pants, f));
    seg(ctx, kn, ft, 16 * b, shade(L.pants, f));
  } else {
    seg(ctx, hip, kn, 17 * b, shade(L.skin, f));
    seg(ctx, kn, ft, 14 * b, shade(L.skin, f));
    seg(ctx, hip, lerpV(hip, kn, 0.3), 19 * b, shade(L.pants, f));
    dot(ctx, kn, 8 * b, shade(L.boots, f)); // knee pad
  }
  // boot
  const toe = add(ft, v(9 * facing, 2));
  seg(ctx, lerpV(kn, ft, 0.62), ft, 16.5 * b, shade(L.boots, f));
  seg(ctx, ft, toe, 11 * b, shade(L.boots, f));
}

/** A picture as the head: stands on the shoulders and tilts with the pose. False = not available. */
function drawFace(ctx: CanvasRenderingContext2D, j: Joints, L: Look): boolean {
  const img = faceImage(L.face?.side);
  if (!img) return false;
  const up = FACE_H * (L.face!.size ?? 1); // the part above the neck
  const h = up / (1 - (L.face!.drop ?? 0)), w = (h * img.width) / img.height;
  ctx.save();
  ctx.translate(j.shoulder.x, j.shoulder.y);
  ctx.rotate(rad(j.headAngle));
  ctx.drawImage(img, -w / 2 + 2, 6 - up, w, h); // the neck sinks a little into the body
  ctx.restore();
  return true;
}

function drawHead(ctx: CanvasRenderingContext2D, j: Joints, L: Look) {
  if (drawFace(ctx, j, L)) return;
  const r = S.headR;
  const c = j.head;
  // neck
  seg(ctx, j.shoulder, lerpV(j.shoulder, c, 0.6), 12 * L.bulk, L.skin);
  dot(ctx, c, r, L.mask ?? L.skin);

  const a = rad(j.headAngle);
  const fwd = v(Math.cos(a), Math.sin(a)); // facing right in local space
  const upv = v(Math.sin(a), -Math.cos(a));

  // hair
  if (L.hair !== 'bald' && !L.mask) {
    ctx.beginPath();
    if (L.hair === 'spiky') {
      const N = 13;
      for (let i = 0; i <= N; i++) {
        const ang = lerp(-160, 48, i / N);
        const len = i % 2 === 0 ? r * 1.02 : r * (1.55 + ((i * 37) % 7) * 0.05);
        const d = dirUp(j.headAngle + ang);
        ctx.lineTo(c.x + d.x * len, c.y + d.y * len);
      }
    } else if (L.hair === 'mohawk') {
      for (let i = 0; i <= 8; i++) {
        const ang = lerp(-120, 30, i / 8);
        const len = i % 2 === 0 ? r * 1.0 : r * 1.45;
        const d = dirUp(j.headAngle + ang);
        ctx.lineTo(c.x + d.x * len, c.y + d.y * len);
      }
    } else if (L.hair === 'long') {
      for (let i = 0; i <= 12; i++) {
        const ang = lerp(-200, 40, i / 12);
        const len = r * (i < 3 ? 1.9 - i * 0.25 : 1.12);
        const d = dirUp(j.headAngle + ang);
        ctx.lineTo(c.x + d.x * len, c.y + d.y * len);
      }
    } else {
      for (let i = 0; i <= 10; i++) {
        const ang = lerp(-130, 50, i / 10);
        const d = dirUp(j.headAngle + ang);
        ctx.lineTo(c.x + d.x * r * 1.12, c.y + d.y * r * 1.12);
      }
    }
    ctx.closePath();
    ctx.fillStyle = L.hairColor; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = OUTLINE; ctx.lineJoin = 'round'; ctx.stroke();
  }
  if (L.mask && L.maskTrim) {
    // luchador trim around the eye
    ctx.beginPath();
    const e = add(add(c, mul(fwd, 8)), mul(upv, 2));
    ctx.ellipse(e.x, e.y, 7, 5, a, 0, Math.PI * 2);
    ctx.fillStyle = L.maskTrim; ctx.fill();
  }
  // eye (anime style: a dark slanted stroke + white glint)
  const eye = add(add(c, mul(fwd, 9)), mul(upv, 2));
  ctx.save(); ctx.translate(eye.x, eye.y); ctx.rotate(a);
  ctx.fillStyle = '#fff'; ctx.fillRect(-3, -3.5, 7, 6);
  ctx.fillStyle = OUTLINE; ctx.fillRect(1, -3, 3, 5.5);
  ctx.fillRect(-4, -5.5, 9, 2); // brow
  ctx.restore();
  // mouth
  const m = add(add(c, mul(fwd, 10)), mul(upv, -8));
  ctx.beginPath(); ctx.moveTo(m.x - 3, m.y); ctx.lineTo(m.x + 3, m.y);
  ctx.lineWidth = 2; ctx.strokeStyle = OUTLINE; ctx.stroke();
}

function drawSimpleBody(ctx: CanvasRenderingContext2D, j: Joints, L: Look) {
  const back = 0.72;
  drawArm(ctx, j.shoulder, j.elbowB, j.handB, L, back);
  drawLeg(ctx, j.hip, j.kneeB, j.footB, L, back, 1);

  // torso
  const b = L.bulk;
  seg(ctx, j.hip, j.chest, 28 * b, L.top);
  seg(ctx, j.chest, j.shoulder, 36 * b, L.top);
  if (L.shirtless) {
    // simple pec / ab lines for wrestlers
    ctx.strokeStyle = shade(L.skin, 0.7); ctx.lineWidth = 2;
    const mid = lerpV(j.chest, j.shoulder, 0.35);
    ctx.beginPath(); ctx.moveTo(mid.x + 4, mid.y); ctx.lineTo(mid.x + 14 * b, mid.y + 2); ctx.stroke();
  } else {
    // gi collar
    const col = lerpV(j.chest, j.shoulder, 0.8);
    seg(ctx, col, j.shoulder, 8, shade(L.top, 0.8));
  }
  // belt
  seg(ctx, lerpV(j.hip, j.chest, -0.05), lerpV(j.hip, j.chest, 0.18), 30 * b, L.belt);

  drawLeg(ctx, j.hip, j.kneeF, j.footF, L, 1, 1);
  drawHead(ctx, j, L);
  drawArm(ctx, add(j.shoulder, v(3, 0)), j.elbowF, j.handF, L, 1);
}

/** Draws a fighter, filling the (square) canvas. `facing` 1 = facing right, -1 = facing left. `prop`: something held, drawn on top. */
export function drawFighter(ctx: CanvasRenderingContext2D, p: Pose, L: Look, facing: number, tint = 0,
  prop?: (ctx: CanvasRenderingContext2D, joints: Joints) => void) {
  const W = RIG_SIZE;
  const j = solve(p, L.bulk);
  ctx.save();
  ctx.scale(ctx.canvas.width / W, ctx.canvas.width / W);
  ctx.clearRect(0, 0, W, W);
  if (facing < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  if (L.height) { // smaller versions shrink towards their feet
    ctx.translate(128, S.ground); ctx.scale(L.height, L.height); ctx.translate(-128, -S.ground);
  }
  ctx.lineJoin = 'round';

  if (L.gear) drawMuscleBody(ctx, j, L, S.ground, () => drawHead(ctx, j, L));
  else if (L.outfit) drawClothedBody(ctx, j, L, S.ground, () => drawHead(ctx, j, L));
  else if (L.fur) drawFurBody(ctx, j, L, S.ground, () => drawHead(ctx, j, L));
  else drawSimpleBody(ctx, j, L);
  prop?.(ctx, j);

  if (tint > 0) {
    // white hit flash
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = `rgba(255,255,255,${tint})`;
    ctx.fillRect(0, 0, W, W);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** Small head-and-shoulders portrait (HUD, character select). */
export function drawPortrait(canvas: HTMLCanvasElement, L: Look, facing: number) {
  const img = faceImage(L.face?.front) ?? faceImage(L.face?.side);
  if (img) {
    const c = canvas.getContext('2d')!;
    const h = canvas.height * 0.94, w = (h * img.width) / img.height;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    if (facing < 0) { c.translate(canvas.width, 0); c.scale(-1, 1); }
    c.drawImage(img, (canvas.width - w) / 2, canvas.height - h, w, h);
    c.restore();
    return;
  }
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = 256;
  drawFighter(tmp.getContext('2d')!, POSES.idle, { ...L, height: 1 }, facing); // every face fills its circle
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const j = solve(POSES.idle, L.bulk);
  const cx = facing > 0 ? j.head.x : 256 - j.head.x;
  ctx.drawImage(tmp, cx - 42, j.head.y - 40, 84, 84, 0, 0, canvas.width, canvas.height);
}

/** Head and shoulders, in the middle of a canvas at least as wide as it is high (special clash).
 *  Every head comes out the same size. Drawn big, not enlarged, so it stays sharp. */
export function drawBust(canvas: HTMLCanvasElement, L: Look, facing: number) {
  const look = { ...L, height: 1 }, p = stance(L).idle[0], neck = solve(p, L.bulk).shoulder;
  const head = faceImage(L.face?.side) ? FACE_H * (L.face!.size ?? 1) : S.headR * 3.1; // the drawn heads are smaller, hair included
  const px = (canvas.height * 0.7) / head; // canvas pixels per rig unit
  const ctx = canvas.getContext('2d')!, own = canvas.width / RIG_SIZE; // …and what drawFighter would use
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (facing < 0) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.translate(canvas.width * 0.5 - neck.x * px, canvas.height * 0.83 - neck.y * px);
  ctx.scale(px / own, px / own);
  drawFighter(ctx, p, look, 1);
  ctx.restore();
}
