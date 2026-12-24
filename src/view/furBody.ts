import type { Look } from '../data/characters';
import { blob, bone, ink, inside, lines, soleFrame, unit, type Ctx, type Frame } from './bodyShapes';
import { add, mul, shade, v, type Joints, type V } from './rigMath';

// ============================================================
//  The detailed body of an animal on two legs: fur, paws and a
//  wagging tail. Same skeleton, poses and shading as the other
//  detailed bodies. Used by looks with `fur`.
// ============================================================

const CLAW = '#2a2020';

function arm(ctx: Ctx, sh: V, el: V, ha: V, L: Look, light: number) {
  const m = L.bulk * 0.82, coat = shade(L.skin, light), dark = shade(L.skin, light * 0.68), pawCol = shade(L.fur!.paws, light);
  const up = bone(sh, el, m), fore = bone(el, ha, m), reach = bone(ha, add(ha, unit(el, ha)), m);
  const paw = blob(reach, [[-6, 6], [0, 9.5], [8, 10], [13, 5], [13.5, -3], [9, -9], [0, -9], [-6, -6]]);
  const lower = blob(fore, [[-0.14, 0], [0, 8.5], [0.3, 9], [0.7, 7.5], [1, 6.5], [1, -6.5], [0.7, -7.5], [0.34, -10], [0.24, -14], [0.12, -10], [0, -12], [-0.08, -8]]); // tufts behind the elbow
  const upper = blob(up, [[-0.3, 0], [-0.14, 10], [0.14, 13], [0.6, 11], [1.02, 8.5], [1.1, 0], [1.02, -9], [0.6, -11], [0.14, -13], [-0.14, -10]]);
  ink(ctx, [[lower, coat], [upper, coat], [paw, pawCol]]);
  inside(ctx, lower, [
    [blob(fore, [[0.62, 14], [0.5, 4], [0.66, 0], [0.52, -5], [0.66, -14], [1.2, -14], [1.2, 14]]), pawCol],
    [blob(fore, [[-0.2, -3], [0.4, -3], [1, -2], [1, -16], [-0.2, -16]]), dark]]);
  inside(ctx, upper, [[blob(up, [[-0.3, -4], [0.3, -4], [0.8, -2], [1.2, -3], [1.2, -16], [-0.3, -16]]), dark]]);
  lines(ctx, up, shade(L.fur!.light, light), 1.8, [[0.2, 6], [0.4, 4]], [[0.45, 7], [0.65, 5]]);
  lines(ctx, reach, shade(L.fur!.paws, light * 0.55), 1.7, [[6, 4.5], [12, 4.5]], [[6.5, 0], [13, 0]], [[6, -4.5], [11.5, -4.5]]); // toes
  lines(ctx, reach, CLAW, 2.4, [[13, 6.5], [15.5, 6.5]], [[14, 2.2], [16.5, 2.2]], [[13.5, -2.5], [16, -2.5]]);
}

function leg(ctx: Ctx, hip: V, kn: V, ft: V, L: Look, light: number, floor: number) {
  const m = L.bulk * 0.86, coat = shade(L.skin, light), dark = shade(L.skin, light * 0.68), pawCol = shade(L.fur!.paws, light);
  const thigh = bone(hip, kn, m), shin = bone(kn, ft, m), sole = soleFrame(kn, ft, m, floor);
  const paw = blob(sole, [[-8, 4], [-9, -4], [-6, -7.5], [8, -7.5], [19, -7.5], [22, -3], [19, 3], [10, 6], [4, 8]]);
  const lower = blob(shin, [[-0.1, 9], [0.3, 9], [0.7, 7], [1, 7.5], [1.04, 0], [1, -7], [0.7, -7], [0.36, -10], [0.26, -13.5], [0.14, -10], [-0.1, -9.5]]);
  const upper = blob(thigh, [[-0.12, 13], [0.3, 16], [0.7, 13], [1.02, 9.5], [1.1, 0], [1.02, -9.5], [0.7, -13], [0.3, -17], [-0.12, -14]]);
  ink(ctx, [[paw, pawCol], [lower, coat], [upper, coat]]);
  inside(ctx, lower, [
    [blob(shin, [[0.72, 14], [0.6, 4], [0.76, 0], [0.62, -5], [0.74, -14], [1.3, -14], [1.3, 14]]), pawCol],
    [blob(shin, [[-0.2, -3], [0.5, -3], [1.1, -2], [1.1, -16], [-0.2, -16]]), dark]]);
  inside(ctx, upper, [[blob(thigh, [[-0.2, -4], [0.5, -4], [0.9, -2], [1.2, -3], [1.2, -20], [-0.2, -22]]), dark]]);
  lines(ctx, thigh, shade(L.fur!.light, light), 1.8, [[0.3, 9], [0.48, 6]], [[0.5, 9], [0.68, 6]], [[0.32, 3], [0.5, 1]]);
  lines(ctx, sole, shade(L.fur!.paws, light * 0.55), 1.7, [[10, -5.5], [12, 0]], [[15, -5.5], [17, -0.5]]); // toes
  lines(ctx, sole, CLAW, 2.4, [[21, -5], [23.5, -6.5]]);
}

/** The tail swings with the torso, so it wags while the fighter breathes and moves. Lying on the back, it is tucked in. */
function tail(ctx: Ctx, torso: Frame, L: Look, lean: number) {
  const wag = Math.sin(lean * 0.8) * 9;
  const tuck = Math.max(0.3, Math.min(1, 1 - (-lean - 45) / 40));
  const T: Frame = (u, f) => torso(u, f * tuck);
  const shape = blob(T, [[0, -8], [2, -20], [8, -34], [20 + wag, -46], [34 + wag * 1.6, -52], [36 + wag * 1.6, -49], [25 + wag, -38], [17, -26], [14, -12], [8, -4]]);
  ink(ctx, [[shape, shade(L.skin, 0.88)]]);
  lines(ctx, T, L.fur!.light, 1.8, [[10, -22], [15 + wag * 0.4, -32]], [[17 + wag * 0.6, -37], [24 + wag, -43]]);
}

export function drawFurBody(ctx: Ctx, j: Joints, L: Look, floor: number, head: () => void) {
  const fur = L.fur!, b = L.bulk * 0.86;
  const upv = unit(j.hip, j.shoulder), fwd = v(-upv.y, upv.x);
  // torso frame: along = up from the hip (rig units), out = towards the front
  const T: Frame = (u, f) => add(j.hip, add(mul(upv, u), mul(fwd, f * b)));
  const shift = (p: V, f: number) => add(p, mul(fwd, f * b));

  tail(ctx, T, L, (Math.atan2(upv.x, -upv.y) * 180) / Math.PI);
  arm(ctx, shift(j.shoulder, 7), shift(j.elbowB, 7), shift(j.handB, 7), L, 0.74);
  leg(ctx, j.hip, j.kneeB, j.footB, L, 0.74, floor);
  leg(ctx, j.hip, j.kneeF, j.footF, L, 1, floor);

  // deep chest with tufts, narrow waist
  const torso = blob(T, [[-7, 13], [4, 14], [16, 14.5], [27, 18], [31, 24], [36, 21.5], [42, 27], [47, 22], [54, 18], [62, 9], [64, 0], [62, -10], [57, -17], [48, -21], [34, -19], [18, -16], [4, -16], [-7, -15], [-9, 0]]);
  ink(ctx, [[torso, L.skin]]);
  inside(ctx, torso, [
    [blob(T, [[-4, 20], [2, 8], [14, 7], [26, 9], [40, 9], [54, 10], [58, 30], [30, 34]]), fur.light],
    [blob(T, [[-12, -5], [14, -8], [34, -12], [48, -15], [66, -16], [60, -34], [-12, -30]]), 'rgba(12,10,40,0.3)']]);
  lines(ctx, T, shade(L.skin, 0.72), 1.8, [[48, 8], [43, 11], [44, 7]], [[38, 14], [32, 16], [34, 12]], [[26, 6], [20, 9], [22, 4]], [[12, 2], [7, 4], [8, 0]]);
  if (fur.bandana) {
    const cloth = blob(T, [[62, -14], [54, -15], [46, -2], [28, 14], [22, 20], [30, 25], [46, 27], [56, 20], [62, 12]]);
    ink(ctx, [[cloth, fur.bandana]]);
    lines(ctx, T, '#fff', 2.4, [[48, 6], [47.5, 6.5]], [[39, 13], [38.5, 13.5]], [[45, 19], [44.5, 19.5]], [[31, 19], [30.5, 19.5]], [[52, -5], [51.5, -4.5]]);
  }

  head();
  arm(ctx, shift(j.shoulder, -10), shift(j.elbowF, -10), shift(j.handF, -10), L, 1);
}
