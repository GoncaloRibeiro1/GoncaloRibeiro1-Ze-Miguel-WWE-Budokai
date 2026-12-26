import type { Look } from '../data/characters';
import { blob, bone, ink, inside, lines, soleFrame, unit, type Ctx, type Frame } from './bodyShapes';
import { cane, forearm, hook, skulls, sword, tails, tiedCloth, waistcoat } from './costumePieces';
import { drawScarf, drawTie, fortyFour, PRINTS, word } from './prints';
import { add, mul, shade, v, type Joints, type V } from './rigMath';

// ============================================================
//  The detailed body in everyday clothes (jumper or shirt, jeans,
//  trainers, maybe an open jacket). Same skeleton, poses and
//  shading as muscleBody.ts. Used by looks with an `outfit`.
// ============================================================

function arm(ctx: Ctx, sh: V, el: V, ha: V, L: Look, light: number, floor: number) {
  const o = L.outfit!, extra = o.costume, m = L.bulk * 0.8, long = o.sleeves === 'long' || !!o.jacket;
  const cloth = shade(o.jacket ?? L.top, light), fold = shade(o.jacket ?? L.top, light * 0.7);
  const skin = shade(L.skin, light), dark = shade(L.skin, light * 0.74);
  const up = bone(sh, el, m), fore = bone(el, ha, m), reach = bone(ha, add(ha, unit(el, ha)), m);

  const fist = blob(reach, [[-4, 5.5], [3, 8.5], [9, 7.5], [11, 1], [9, -6], [3, -7.5], [-4, -5.5]]);
  if (long) {
    const lower = blob(fore, [[-0.14, 0], [0, 9], [0.3, 10], [0.7, 8.5], [0.93, 7.5], [0.93, -7.5], [0.7, -8.5], [0.3, -10.5], [0, -9.5]]);
    const upper = blob(up, [[-0.3, 0], [-0.14, 9], [0.14, 12], [0.6, 11], [1.02, 9], [1.1, 0], [1.02, -9.5], [0.6, -11], [0.14, -12], [-0.14, -9]]);
    const cuff = blob(fore, [[0.82, 8], [0.97, 7.5], [1, 0], [0.97, -7.5], [0.82, -8], [0.8, 0]]);
    if (extra?.hook && light === 1) hook(ctx, reach); // near hand only
    else ink(ctx, [[fist, skin]]);
    ink(ctx, [[lower, cloth], [upper, cloth]]);
    inside(ctx, lower, [[blob(fore, [[-0.2, -3], [0.4, -3], [1, -2], [1, -14], [-0.2, -14]]), fold]]);
    inside(ctx, upper, [[blob(up, [[-0.3, -4], [0.3, -4], [0.8, -2], [1.2, -3], [1.2, -16], [-0.3, -16]]), fold]]);
    if (o.print && !o.jacket) {
      ctx.save(); ctx.clip(upper); PRINTS[o.print].sleeve(ctx, up, L, light); ctx.restore();
      ctx.save(); ctx.clip(lower); PRINTS[o.print].sleeve(ctx, fore, L, light); ctx.restore();
    }
    if (extra?.forearms) forearm(ctx, fore, up, extra.forearms, o.jacketTrim ?? o.trim, light);
    else ink(ctx, [[cuff, shade(o.jacket ? o.jacketTrim ?? o.jacket : o.trim, light)]]);
    if (extra?.armband && light === 1) tiedCloth(ctx, up, o.sash ?? o.trim, floor);
    lines(ctx, up, fold, 1.8, [[0.8, 8], [0.92, 2]], [[0.98, 7], [1.02, 1]]); // creases at the elbow
  } else {
    const lower = blob(fore, [[-0.12, 0], [0, 6.5], [0.25, 8], [0.6, 6.5], [1, 5], [1, -5], [0.6, -6], [0.25, -8], [0, -7]]);
    const upper = blob(up, [[-0.1, 8], [0.4, 8.5], [0.8, 7.5], [1.06, 6], [1.06, -6], [0.8, -7.5], [0.4, -8.5], [-0.1, -8]]);
    const vest = o.sleeves === 'none', shoulder = blob(up, [[-0.24, 0], [-0.12, 7.5], [0.14, 9.5], [0.4, 8.5], [0.4, -8.5], [0.14, -9.5], [-0.12, -7.5]]);
    if (vest) ink(ctx, [[blob(up, [[-0.38, 0], [-0.2, 10], [0.12, 12.5], [0.3, 0], [0.12, -12.5], [-0.2, -10]]), shade(o.trim, light)]]); // edge of the armhole
    ink(ctx, [[lower, skin], [upper, skin], [fist, skin], ...(vest ? [[shoulder, skin] as [Path2D, string]] : [])]);
    inside(ctx, lower, [[blob(fore, [[-0.2, -2], [0.4, -2.5], [1, -1], [1, -12], [-0.2, -12]]), dark]]);
    inside(ctx, upper, [[blob(up, [[0.3, -2], [1.1, -2], [1.1, -12], [0.3, -12]]), dark]]);
    const sleeve = vest ? null : o.puff
      ? blob(up, [[-0.3, 0], [-0.14, 9], [0.12, 11.5], [0.5, 16], [0.82, 16.5], [1, 9], [1.02, 0], [1, -9], [0.82, -16.5], [0.5, -16], [0.12, -11.5], [-0.14, -9]])
      : blob(up, [[-0.3, 0], [-0.14, 9], [0.14, 12], [0.62, 12], [0.66, 0], [0.62, -12], [0.14, -12], [-0.14, -9]]);
    if (sleeve) ink(ctx, [[sleeve, cloth]]);
    if (sleeve) inside(ctx, sleeve, [[blob(up, [[-0.3, -4], [0.3, -4], [0.8, -3], [0.8, -16], [-0.3, -16]]), fold]]);
    if (sleeve && o.print) { ctx.save(); ctx.clip(sleeve); PRINTS[o.print].sleeve(ctx, up, L, light); ctx.restore(); }
    if (o.puff) lines(ctx, up, shade(L.top, light * 0.62), 1.6, [[0.2, 6], [0.5, 8.5], [0.86, 7]], [[0.2, 0], [0.55, 1], [0.9, 0]], [[0.2, -6], [0.5, -8.5], [0.86, -7]]);
    else if (sleeve) lines(ctx, up, shade(o.trim, light), 1.8, [[0.55, 11], [0.58, 0], [0.55, -11]]);
    if (o.wristband && light === 1) { // near arm only
      ink(ctx, [[blob(fore, [[0.66, 7], [0.92, 6.5], [0.95, 0], [0.92, -6.5], [0.66, -7], [0.63, 0]]), o.wristband]]);
      lines(ctx, fore, '#f2cf3a', 2, [[0.79, 6], [0.79, -6]]);
    }
  }
  if (extra?.hook && light === 1) return; // no fingers
  lines(ctx, reach, dark, 1.6, [[5.5, 4], [10, 3.5]], [[5.5, 0.5], [10.5, 0]], [[5.5, -3], [9.5, -3.5]]);
}

function leg(ctx: Ctx, hip: V, kn: V, ft: V, L: Look, light: number, floor: number) {
  const m = L.bulk * 0.84, cloth = shade(L.pants, light), fold = shade(L.pants, light * 0.72), lit = shade(L.pants, light * 1.18);
  const thigh = bone(hip, kn, m), shin = bone(kn, ft, m), sole = soleFrame(kn, ft, m, floor);

  const foot = blob(sole, [[-8, 5], [-9.5, -4], [-7, -7.5], [6, -7.5], [17, -7.5], [20, -4], [16, 1.5], [8, 5], [5, 9]]);
  ink(ctx, [[foot, shade(L.boots, light)]]);
  const seam = shade(L.boots, light * 0.62);
  if (L.outfit!.barefoot) lines(ctx, sole, seam, 1.5, [[14.5, -1], [17, -3.5]], [[11.5, -1.5], [14, -5]]); // toes
  else {
    lines(ctx, sole, seam, 2, [[-7, -4.5], [18, -4.5]]);
    lines(ctx, sole, seam, 1.5, [[7, 3.5], [10, 0]], [[10.5, 2.5], [13.5, -1]]);
  }

  if (L.outfit!.shorts) return bareLeg(ctx, thigh, shin, L, light);
  const lower = blob(shin, [[-0.1, 9], [0.3, 9.5], [0.7, 9], [0.96, 9.5], [0.98, 0], [0.96, -10], [0.7, -9.5], [0.3, -10.5], [-0.1, -9.5]]);
  const upper = blob(thigh, [[-0.12, 12], [0.3, 14], [0.7, 12], [1.02, 9.5], [1.1, 0], [1.02, -9.5], [0.7, -11.5], [0.3, -14], [-0.12, -13]]);
  ink(ctx, [[lower, cloth], [upper, cloth]]);
  inside(ctx, lower, [[blob(shin, [[-0.2, -3], [0.5, -3], [1.1, -2], [1.1, -16], [-0.2, -16]]), fold]]);
  inside(ctx, upper, [
    [blob(thigh, [[-0.2, -4], [0.5, -4], [0.9, -2], [1.2, -3], [1.2, -18], [-0.2, -20]]), fold],
    [blob(thigh, [[0.35, 4], [0.55, 9], [0.82, 7], [0.7, 3]]), lit]]);
  if (L.outfit!.costume?.skulls) skulls(ctx, [thigh, upper], [shin, lower], light);
  lines(ctx, thigh, fold, 1.8, [[0.92, 8], [0.98, 2]], [[1.04, 7], [1.04, 1]]);
  lines(ctx, shin, fold, 1.8, [[0.84, 8], [0.88, 2]], [[0.9, -8], [0.86, -3]]);
}

/** Shorts, a bare knee and calf, and a white sock. */
function bareLeg(ctx: Ctx, thigh: Frame, shin: Frame, L: Look, light: number) {
  const skin = shade(L.skin, light), dark = shade(L.skin, light * 0.76), cloth = shade(L.pants, light), fold = shade(L.pants, light * 0.78);
  const calf = blob(shin, [[-0.12, 0], [0, 8], [0.3, 7.5], [0.7, 6], [1, 6], [1, -6], [0.7, -6.5], [0.3, -10], [0, -8]]);
  const knee = blob(thigh, [[0.3, 9], [0.7, 9], [1.02, 8], [1.12, 0], [1.02, -8], [0.7, -9], [0.3, -9]]);
  const sock = blob(shin, [[0.72, 7], [0.98, 7], [1, 0], [0.98, -7], [0.72, -7.5], [0.7, 0]]);
  const short = blob(thigh, [[-0.12, 12], [0.3, 14], [0.68, 14.5], [0.72, 0], [0.68, -14.5], [0.3, -14.5], [-0.12, -13]]);
  ink(ctx, [[calf, skin], [knee, skin]]);
  inside(ctx, calf, [[blob(shin, [[-0.2, -2], [0.5, -3], [1.1, -2], [1.1, -14], [-0.2, -14]]), dark]]);
  inside(ctx, knee, [[blob(thigh, [[0.2, -3], [0.7, -3], [1.2, -2], [1.2, -14], [0.2, -14]]), dark]]);
  ink(ctx, [[sock, shade('#f4f5fa', light)]]);
  ink(ctx, [[short, cloth]]);
  inside(ctx, short, [[blob(thigh, [[-0.2, -4], [0.4, -4], [0.8, -5], [0.8, -20], [-0.2, -20]]), fold]]);
  const number = L.outfit!.number;
  if (number && light === 1) word(ctx, thigh, number.color, number.text, 0.44, 2, 12); // near leg only
  else lines(ctx, thigh, fold, 1.8, [[0.6, 12], [0.63, 2]], [[0.2, 5], [0.45, 7]]);
}

/** A long skirt over both legs: it follows each leg and the cloth stretches between them. */
function skirt(ctx: Ctx, j: Joints, L: Look, color: string) {
  const m = L.bulk * 0.84, fold = shade(color, 0.8);
  const legs = ([[j.kneeB, j.footB], [j.kneeF, j.footF]] as const).map(([kn, ft]) => {
    const thigh = bone(j.hip, kn, m), shin = bone(kn, ft, m);
    return { shin,
      upper: blob(thigh, [[-0.15, 14], [0.3, 16], [0.8, 16], [1.1, 14], [1.15, 0], [1.1, -14], [0.8, -17], [0.3, -18], [-0.15, -15]]),
      lower: blob(shin, [[-0.15, 14], [0.3, 17], [0.82, 20], [0.86, 0], [0.82, -20], [0.3, -18], [-0.15, -14]]) };
  });
  const [hemB, hemF] = legs.map((l) => l.shin(0.8, 0)), between = new Path2D();
  const mid = mul(add(hemB, hemF), 0.5), sag = add(mid, mul(unit(j.hip, mid), 24)); // the hem curves away from the hip
  between.moveTo(j.hip.x, j.hip.y);
  between.lineTo(j.kneeB.x, j.kneeB.y); between.lineTo(hemB.x, hemB.y);
  between.quadraticCurveTo(sag.x, sag.y, hemF.x, hemF.y);
  between.lineTo(j.kneeF.x, j.kneeF.y); between.closePath();
  ink(ctx, [[between, fold], ...legs.flatMap((l): [Path2D, string][] => [[l.lower, color], [l.upper, color]])]);
  for (const l of legs) {
    inside(ctx, l.lower, [[blob(l.shin, [[-0.3, -8], [0.4, -9], [1, -10], [1, -26], [-0.3, -24]]), fold]]);
    lines(ctx, l.shin, fold, 1.8, [[0.1, 3], [0.76, 5]], [[0.35, 10], [0.76, 13]]);
  }
  const hem = L.outfit!.skirtHem;
  if (!hem) return;
  ctx.save(); ctx.clip(between); // the band follows the hem: first the cloth between the legs, then each leg
  ctx.strokeStyle = shade(hem, 0.8); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(hemB.x, hemB.y - 5); ctx.quadraticCurveTo(sag.x, sag.y - 5, hemF.x, hemF.y - 5); ctx.stroke();
  ctx.restore();
  for (const l of legs) { ctx.save(); ctx.clip(l.lower); lines(ctx, l.shin, hem, 5, [[0.71, -24], [0.74, 0], [0.71, 24]]); ctx.restore(); }
}

/** The 44 flag worn as a wrap: it hangs from the waist behind the legs and leaves the front of the jeans showing. */
function flag(ctx: Ctx, j: Joints, L: Look, o: NonNullable<NonNullable<Look['outfit']>['flag']>) {
  const m = L.bulk * 0.84, fold = shade(o.color, 0.76);
  const panel = (kn: V, ft: V) => {
    const thigh = bone(j.hip, kn, m), shin = bone(kn, ft, m);
    return { shin,
      upper: blob(thigh, [[-0.15, 15], [0.15, 15], [0.6, 8], [1.1, 3], [1.15, -6], [1.1, -15], [0.8, -18], [0.3, -19], [-0.15, -16]]),
      lower: blob(shin, [[-0.15, 4], [0.3, 1], [0.74, -3], [0.8, -12], [0.76, -23], [0.3, -20], [-0.15, -15]]) };
  };
  const back = panel(j.kneeB, j.footB), front = panel(j.kneeF, j.footF);
  const hemB = back.shin(0.72, -8), hemF = front.shin(0.72, -8), mid = mul(add(hemB, hemF), 0.5), sag = add(mid, mul(unit(j.hip, mid), 16));
  const between = new Path2D();
  between.moveTo(j.hip.x, j.hip.y); between.lineTo(j.kneeB.x, j.kneeB.y); between.lineTo(hemB.x, hemB.y);
  between.quadraticCurveTo(sag.x, sag.y, hemF.x, hemF.y); between.lineTo(j.kneeF.x, j.kneeF.y); between.closePath();
  const cloth: [Path2D, string][] = [[back.lower, fold], [back.upper, fold], [between, o.color], [front.lower, o.color], [front.upper, o.color]];
  ink(ctx, cloth);
  const T = bone(j.hip, mid, m);
  for (const [p] of cloth) { ctx.save(); ctx.clip(p); fortyFour(ctx, T, o.marks, 0.6, -1, 17); ctx.restore(); }
  lines(ctx, front.shin, fold, 1.8, [[0.2, -4], [0.68, -7]]);
}

export function drawClothedBody(ctx: Ctx, j: Joints, L: Look, floor: number, head: () => void) {
  const o = L.outfit!, extra = o.costume, b = L.bulk * 0.86, belly = o.belly ?? 0;
  const upv = unit(j.hip, j.shoulder), fwd = v(-upv.y, upv.x);
  // torso frame: along = up from the hip (rig units), out = towards the front
  const T: Frame = (u, f) => add(j.hip, add(mul(upv, u), mul(fwd, f * b)));
  const shift = (p: V, f: number) => add(p, mul(fwd, f * b));

  if (extra?.cane) cane(ctx, shift(j.handB, 7), fwd.x < 0 ? -1 : 1, extra.cane, floor);
  arm(ctx, shift(j.shoulder, 7), shift(j.elbowB, 7), shift(j.handB, 7), L, 0.74, floor);
  if (extra?.tails) tails(ctx, T, o.jacket ?? L.top, floor);
  leg(ctx, j.hip, j.kneeB, j.footB, L, 0.74, floor);
  leg(ctx, j.hip, j.kneeF, j.footF, L, 1, floor);
  if (o.skirt) skirt(ctx, j, L, o.skirt);
  if (o.flag) flag(ctx, j, L, o.flag);

  const torso = blob(T, [[-7, 14 + belly * 0.5], [4, 15.5 + belly], [18, 16 + belly], [34, 19 + belly * 0.4], [48, 21], [56, 15], [62, 8], [64, 0], [62, -9], [57, -16], [48, -21], [34, -19], [18, -16.5], [4, -16], [-7, -15], [-9, 0]]);
  if (o.under) ink(ctx, [[blob(T, [[-2, 13 + belly * 0.5], [-10.5, 12.5 + belly * 0.5], [-12.5, 0], [-10.5, -13.5], [-2, -14]]), o.under]]); // the t-shirt's hem peeps out
  ink(ctx, [[torso, L.top]]);
  ctx.save(); ctx.clip(torso);
  if (o.print) PRINTS[o.print].torso(ctx, T, L);
  if (o.under) { lines(ctx, T, o.trim, 9, [[53, 14], [58, 6], [60, -8]]); lines(ctx, T, o.under, 5.5, [[56.5, 14], [61, 6], [63, -8]]); } // ribbed neck, and the t-shirt's
  if (o.tie) drawTie(ctx, T, o.tie, belly);
  if (o.scarf) drawScarf(ctx, T, o.scarf);
  if (extra?.waistcoat) waistcoat(ctx, T, extra.waistcoat, belly);
  ctx.restore();
  const shadow = 'rgba(12,10,40,0.3)';
  inside(ctx, torso, [[blob(T, [[-12, -5], [14, -8], [34, -12], [48, -15], [66, -16], [60, -34], [-12, -30]]), shadow]]);
  if (belly) inside(ctx, torso, [[blob(T, [[-10, -4], [-2, 8], [2, 16 + belly], [2, 30], [-12, 30]]), shadow]]);

  if (o.jacket) {
    const cloth = o.jacket, trim = o.jacketTrim ?? cloth;
    const near = blob(T, [[-9, -16], [-9, -3], [10, -3], [34, -2], [52, -1], [64, -2], [63, -9], [57, -17], [48, -22], [34, -20], [18, -17.5], [4, -17]]);
    const far = blob(T, [[-7, 15 + belly * 0.6], [-6, 11 + belly * 0.6], [16, 12 + belly * 0.7], [36, 14], [54, 11], [61, 8], [57, 16], [48, 22], [34, 20 + belly * 0.4], [18, 17 + belly], [4, 16.5 + belly]]);
    ink(ctx, [[near, cloth], [far, shade(cloth, 0.8)]]);
    inside(ctx, near, [[blob(T, [[-12, -11], [20, -12], [44, -15], [64, -14], [60, -34], [-12, -30]]), shade(cloth, 0.68)]]);
    lines(ctx, T, trim, 2.2, [[60, -2], [50, -2.5], [34, -3.5], [10, -4.5], [-6, -4.5]], [[58, 10], [50, 12.5]]);
    lines(ctx, T, shade(cloth, 1.7), 2, [[24, -10], [12, -8]]); // pocket zip
  } else {
    lines(ctx, T, o.trim, 4, [[-5.5, -14.5], [-7, 0], [-5.5, 13.5 + belly * 0.5]]); // hem
  }

  if (o.sash) { // round the waist, with both ends hanging from the knot
    const down: Frame = (u, f) => { // the ends hang straight down, and rest on the floor when lying
      const p = add(T(6, 11 + belly), v((fwd.x < 0 ? -f : f) * b, u));
      return v(p.x, Math.min(p.y, floor));
    };
    const band = blob(T, [[3, -16.5], [3, 0], [2, 15.5 + belly], [9, 16 + belly], [10, 0], [10, -17]]);
    const end = (f: number, long: number) => blob(down, [[0, -2], [0, 2], [long, f + 3], [long + 1, f - 2.5]]);
    ink(ctx, [[band, o.sash], [end(-5, 23), o.sash], [end(4, 27), o.sash]]);
    ink(ctx, [[blob(T, [[2, 8 + belly], [2, 14 + belly], [10, 14.5 + belly], [10, 8 + belly]]), o.sash]]);
    lines(ctx, T, shade(o.sash, 0.66), 1.5, [[4.5, -14], [4.5, 6]]);
  }
  if (o.flag) { // the knot, on the hip
    ink(ctx, [[blob(T, [[-4, 9], [-2, 15], [-6, 19], [-10, 15], [-9, 10]]), o.flag.color]]);
    lines(ctx, T, shade(o.flag.color, 0.7), 1.6, [[-4.5, 12], [-8, 15]]);
  }

  if (extra?.sword) sword(ctx, T, extra.sword);

  head();
  arm(ctx, shift(j.shoulder, -10), shift(j.elbowF, -10), shift(j.handF, -10), L, 1, floor);
}
