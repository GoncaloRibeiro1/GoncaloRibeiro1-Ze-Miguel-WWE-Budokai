import type { Look } from '../data/characters';
import { blob, bone, ink, inside, lines, pad, soleFrame, unit, type Ctx, type Frame } from './bodyShapes';
import { add, mul, shade, v, type Joints, type V } from './rigMath';

// ============================================================
//  The detailed wrestler body: drawn on the same skeleton and
//  poses as the simple one in rig.ts, but with muscles, cel
//  shading and ring gear (trunks, knee pads, laced boots, taped
//  wrists). Used by characters whose look has `gear`.
//
//  Every shape is a list of points around a bone. `out` > 0 is the
//  front of the limb (biceps, quads, shin), < 0 the back.
// ============================================================

function arm(ctx: Ctx, sh: V, el: V, ha: V, L: Look, light: number, elbowPad?: string) {
  const m = L.bulk * 0.82, skin = shade(L.skin, light), dark = shade(L.skin, light * 0.68), lit = shade(L.skin, light * 1.27);
  const up = bone(sh, el, m), fore = bone(el, ha, m);

  const lower = blob(fore, [[-0.12, 0], [0, 7], [0.25, 9.5], [0.6, 7.5], [1, 5.5], [1, -5.5], [0.6, -7], [0.25, -9.5], [0, -7.5]]);
  const upper = blob(up, [[-0.3, 0], [-0.14, 9], [0.14, 13.5], [0.38, 10.5], [0.62, 12], [0.86, 8.5], [1.06, 6], [1.06, -6], [0.82, -8.5], [0.5, -11.5], [0.18, -13], [-0.14, -9.5]]);
  ink(ctx, [[lower, skin], [upper, skin]]);
  inside(ctx, lower, [[blob(fore, [[-0.2, -2], [0.3, -3], [1, -1], [1, -12], [0.3, -14], [-0.2, -10]]), dark]]);
  inside(ctx, upper, [
    [blob(up, [[-0.3, -5], [0.1, -6], [0.42, -2], [0.75, -3.5], [1.1, -2], [1.1, -14], [0.4, -18], [-0.3, -14]]), dark],
    [blob(up, [[-0.12, 2], [0.02, 8], [0.18, 9], [0.14, 3]]), lit],
    [blob(up, [[0.5, 5], [0.6, 9.5], [0.76, 7], [0.66, 4]]), lit],
  ]);
  lines(ctx, up, dark, 2, [[0.16, 12], [0.36, 6], [0.44, -1], [0.34, -7]]); // where the shoulder muscle ends

  if (elbowPad) {
    pad(ctx, up(0.66, 0), el, fore(0.2, 0), 20 * m, shade(elbowPad, light));
    lines(ctx, up, shade(elbowPad, 2.4), 1.8, [[0.76, 6], [0.96, 5]]);
  }
  // fist: fingers in front, tape over the hand and up the wrist
  const reach = bone(ha, add(ha, unit(el, ha)), m);
  const fist = blob(reach, [[-3, 6.5], [4, 9], [10, 8], [12, 1], [10, -6], [3, -8], [-3, -6.5]]);
  const tape = blob(fore, [[0.5, 0], [0.52, 8], [0.8, 7], [1.06, 7.5], [1.14, 8], [1.14, -7.5], [1.06, -7], [0.8, -6.5], [0.52, -7.5]]);
  ink(ctx, [[fist, skin], [tape, shade(L.wrist, light)]]);
  lines(ctx, reach, dark, 1.8, [[6, 4], [11, 3.5]], [[6, 0], [11.5, -0.5]], [[6, -4], [10, -4]]);
  lines(ctx, fore, shade(L.wrist, 2.6), 1.3, [[0.62, 6], [0.68, -5]], [[0.76, 6], [0.82, -5]], [[0.9, 6], [0.96, -5]]);
}

/** The leg of the trunks is drawn with the hips, so it's returned: they merge into one shape. */
function leg(ctx: Ctx, hip: V, kn: V, ft: V, L: Look, light: number, floor: number): Path2D {
  const m = L.bulk * 0.84, g = L.gear!, skin = shade(L.skin, light), dark = shade(L.skin, light * 0.68), lit = shade(L.skin, light * 1.27);
  const thigh = bone(hip, kn, m), shin = bone(kn, ft, m);

  const calf = blob(shin, [[-0.05, 8], [0.3, 8.5], [0.6, 7], [0.6, -8], [0.3, -12], [-0.05, -8.5]]);
  const quad = blob(thigh, [[-0.05, 12], [0.3, 15], [0.62, 14], [0.86, 10], [1.05, 7.5], [1.05, -8], [0.8, -9.5], [0.45, -13], [0.1, -15], [-0.05, -12]]);
  ink(ctx, [[calf, skin], [quad, skin]]);
  inside(ctx, calf, [[blob(shin, [[0, -3], [0.6, -2], [0.6, -14], [0, -14]]), dark]]);
  inside(ctx, quad, [
    [blob(thigh, [[-0.1, -3], [0.4, -4], [0.75, -1], [1.1, -2], [1.1, -18], [-0.1, -20]]), dark],
    [blob(thigh, [[0.5, 6], [0.62, 11], [0.8, 8], [0.7, 4]]), lit],
  ]);

  // boot: shaft, foot (flat when standing, square to the shin when kicking), laces
  const sole = soleFrame(kn, ft, m, floor);
  const boot = shade(L.boots, light);
  const foot = blob(sole, [[-8, 5], [-9.5, -4], [-7, -7.5], [6, -7.5], [17, -7.5], [20, -4], [16, 1.5], [8, 5], [5, 10]]);
  const shaft = blob(shin, [[0.27, 0], [0.28, 9.5], [0.6, 8.5], [0.95, 8.5], [1.08, 6], [1.08, -6.5], [0.85, -8], [0.6, -9.5], [0.28, -12.5]]);
  ink(ctx, [[foot, boot], [shaft, boot]]);
  lines(ctx, sole, shade(L.boots, 2.6 * light), 1.8, [[-7, -5.5], [17, -5.5]]);
  lines(ctx, shin, g.laces, 1.5, ...[0.4, 0.52, 0.64, 0.76, 0.88].map((t): [number, number][] => [[t, 1.5], [t + 0.05, 7]]));

  pad(ctx, thigh(0.82, 0), kn, shin(0.2, 0), 21 * m, shade(g.kneePads, light));
  lines(ctx, thigh, shade(g.kneePads, light * 1.4), 2.5, [[0.88, 6], [0.98, 7]]);
  lines(ctx, thigh, g.trim, 2, [[0.835, 10], [0.835, -10]]);

  return blob(thigh, [[-0.2, 10], [0.05, 14], [0.4, 15.5], [0.46, 8], [0.47, -8], [0.4, -14.5], [0.05, -15.5], [-0.2, -12]]);
}

export function drawMuscleBody(ctx: Ctx, j: Joints, L: Look, floor: number, head: () => void) {
  const g = L.gear!, b = L.bulk * 0.86, skin = L.skin, dark = shade(skin, 0.68), mid = shade(skin, 0.84), lit = shade(skin, 1.27);
  const upv = unit(j.hip, j.shoulder), fwd = v(-upv.y, upv.x);
  // torso frame: along = up from the hip (rig units), out = towards the front
  const T: Frame = (u, f) => add(j.hip, add(mul(upv, u), mul(fwd, f * b)));
  // seen a little from the front: the near shoulder sits back, the far one forward
  const shift = (p: V, f: number) => add(p, mul(fwd, f * b));

  arm(ctx, shift(j.shoulder, 9), shift(j.elbowB, 9), shift(j.handB, 9), L, 0.74);
  const shortsB = leg(ctx, j.hip, j.kneeB, j.footB, L, 0.74, floor);
  ink(ctx, [[shortsB, shade(L.pants, 0.7)]]);

  const torso = blob(T, [[-2, 15], [12, 14], [26, 17], [38, 25], [49, 25], [56, 16], [62, 8], [65, 0], [63, -10], [58, -18], [49, -25], [38, -24], [24, -17], [10, -14], [-2, -15]]);
  ink(ctx, [[torso, skin]]);
  inside(ctx, torso, [
    [blob(T, [[-4, -7], [14, -6], [30, -11], [44, -17], [64, -20], [60, -34], [30, -34], [-4, -24]]), dark],          // back and side
    [blob(T, [[30, -12], [34, -3], [33, 6], [35, 9], [32, 16], [35, 24], [29, 26], [25, 14], [27, 4], [25, -8]]), mid], // under the chest
    [blob(T, [[41, -8], [48, -10], [51, -2], [48, 4], [41, 3]]), lit],
    [blob(T, [[41, 13], [48, 12], [50, 18], [44, 21]]), lit],
    ...[24, 16, 8].flatMap((u): [Path2D, string][] => [
      [blob(T, [[u - 2.5, 1], [u + 2.5, 0.5], [u + 2.5, 5.5], [u - 2.5, 5.5]]), lit],
      [blob(T, [[u - 2.5, 9.5], [u + 2.5, 9.5], [u + 2.5, 13], [u - 2.5, 12.5]]), lit]]),
  ]);
  lines(ctx, T, shade(skin, 0.5), 2,
    [[52, 9], [35, 8]], [[41, -15], [35, -12], [32, -3], [35, 8], [32, 15], [36, 23]],   // chest
    [[32, 7.5], [2, 7]], [[20, 0], [20, 14]], [[12, -0.5], [12, 13.5]],            // abs
    [[28, -8], [18, -3], [6, -4]], [[55, -10], [56, 0], [54, 6]]);                       // side, collarbone

  const shortsF = leg(ctx, j.hip, j.kneeF, j.footF, L, 1, floor);
  const hips = blob(T, [[8, 0], [8, 14.5], [-3, 16], [-12, 12], [-14, 0], [-11, -13], [-3, -17], [8, -14.5]]);
  ink(ctx, [[hips, L.pants], [shortsF, L.pants]]);
  const shadow = shade(L.pants, 0.7), front = bone(j.hip, j.kneeF, b);
  inside(ctx, hips, [[blob(T, [[8, -6], [-6, -7], [-14, -5], [-14, -22], [8, -22]]), shadow]]);
  inside(ctx, shortsF, [[blob(front, [[-0.2, -6], [0.2, -5], [0.6, -7], [0.6, -20], [-0.2, -20]]), shadow]]);
  lines(ctx, T, L.belt, 3.5, [[6, -15], [5, 0], [6, 15]]);
  lines(ctx, front, g.trim, 2, [[0.39, 13.5], [0.42, 0], [0.39, -12.5]]);
  if (g.emblem) tigerMark(ctx, front, g.emblem);

  head();
  arm(ctx, shift(j.shoulder, -10), shift(j.elbowF, -10), shift(j.handF, -10), L, 1, g.elbowPad);
}

/** Snarling tiger, tribal style: ears, brows, muzzle and claw-like stripes. */
function tigerMark(ctx: Ctx, fr: Frame, color: string) {
  const at: Frame = (a, o) => fr(0.16 + a * 0.017, 4 + o); // centred on the front of the trunks
  lines(ctx, at, color, 1.7,
    [[-7, -7], [-10, -4], [-7, -2], [-8, 0], [-7, 2], [-10, 4], [-7, 7]],
    [[-3, -6], [-1, -1.5]], [[-3, 6], [-1, 1.5]], [[1, -1.5], [3, 0], [1, 1.5]],
    [[5, -4], [7, -2], [5, 0], [7, 2], [5, 4]],
    [[-4, -9], [-1, -7]], [[0, -9.5], [2, -6.5]], [[4, -8.5], [5, -6]],
    [[-4, 9], [-1, 7]], [[0, 9.5], [2, 6.5]], [[4, 8.5], [5, 6]]);
}
