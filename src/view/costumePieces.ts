import { blob, ink, inside, lines, type Ctx, type Frame } from './bodyShapes';
import { add, OUTLINE, shade, v, type V } from './rigMath';

// ============================================================
//  Fancy dress pieces (Outfit.costume), drawn by clothedBody.ts
//  over the everyday clothes. Same frames as there: the torso's is
//  (up from the hip, towards the front) in rig units; a bone's is
//  (0..1 along it, out from it).
// ============================================================

const STEEL = '#dfe5ee', SKULL = '#f2f0ea';

/** Something hanging straight down from `from`, resting on the floor when the fighter is lying. */
const hanging = (from: V, dir: number, floor: number): Frame => (down, f) => v(from.x + f * dir, Math.min(from.y + down, floor));

/** Which way a frame's "out" points on the canvas. */
const facing = (T: Frame) => (T(0, 1).x < T(0, 0).x ? -1 : 1);

function stroke(ctx: Ctx, pts: V[], width: number, color: string) {
  ctx.lineCap = 'round';
  for (const [w, c] of [[width + 4, OUTLINE], [width, color]] as const) {
    ctx.lineWidth = w; ctx.strokeStyle = c;
    ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke();
  }
}

// ---------------- ninja ----------------

/** A strip of cloth tied round the arm, its two ends hanging from the knot. */
export function tiedCloth(ctx: Ctx, up: Frame, color: string, floor: number) {
  const down = hanging(up(0.74, -3), 1, floor), end = (f: number, long: number) => blob(down, [[0, -2], [0, 2.5], [long * 0.6, f + 4], [long, f + 3], [long - 3, f - 3]]);
  ink(ctx, [[end(-6, 25), shade(color, 0.86)], [end(2, 20), color]]);
  ink(ctx, [[blob(up, [[0.6, 12], [0.86, 11], [0.88, 0], [0.86, -11], [0.6, -12], [0.58, 0]]), color]]);
  ink(ctx, [[blob(up, [[0.64, -5], [0.64, 1], [0.84, 1], [0.84, -5]]), color]]);
}

/** A katana stuck in the belt: the grip in front of the hip, the blade down along the leg. */
export function sword(ctx: Ctx, T: Frame, grip: string) {
  ink(ctx, [[blob(T, [[8, -3], [6, -8], [-14, -14], [-42, -25], [-47, -28.5], [-40, -20], [-14, -8.5]]), STEEL]]);
  lines(ctx, T, '#9aa6b8', 1.4, [[3, -6.5], [-14, -11.5], [-38, -21.5]]);
  stroke(ctx, [T(10, -4), T(29, 3)], 5, grip);
  for (let k = 0.12; k < 1; k += 0.2) lines(ctx, T, shade(grip, 1.6), 1.3, [[10 + 19 * k + 1.5, -4 + 7 * k - 2.4], [10 + 19 * k - 0.5, -4 + 7 * k + 2.4]]);
  stroke(ctx, [T(10.5, -9), T(7, 0.5)], 3, '#c9a53a'); // guard
}

// ---------------- pirate ----------------

/** The black cup and the hook that take the place of a hand. */
export function hook(ctx: Ctx, reach: Frame) {
  const curve = new Path2D(), at = (a: number, o: number) => { const p = reach(a, o); return [p.x, p.y] as const; };
  curve.moveTo(...at(5, 0)); curve.lineTo(...at(10, 0)); curve.bezierCurveTo(...at(23, 0), ...at(24, 17), ...at(12, 15));
  ctx.lineCap = 'round';
  for (const [w, c] of [[8.5, OUTLINE], [4.5, STEEL]] as const) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(curve); }
  ink(ctx, [[blob(reach, [[-6, 8], [2, 9.5], [7, 6], [8, 0], [7, -6], [2, -9.5], [-6, -8]]), '#26252d']]);
  lines(ctx, reach, '#5a5866', 1.8, [[-1, 5.5], [4, 4]]);
}

/** The jacket's sleeve ends at the elbow and another one comes out of it. */
export function forearm(ctx: Ctx, fore: Frame, up: Frame, color: string, trim: string, light: number) {
  const lower = blob(fore, [[0.02, 9], [0.3, 10], [0.7, 9.5], [1, 9], [1.02, 0], [1, -9], [0.7, -9.5], [0.3, -10.5], [0.02, -9.5]]);
  ink(ctx, [[lower, shade(color, light)]]);
  inside(ctx, lower, [[blob(fore, [[-0.2, -3], [0.4, -3], [1.1, -2], [1.1, -14], [-0.2, -14]]), shade(color, light * 0.74)]]);
  lines(ctx, up, shade(trim, light), 3, [[1.02, 9.5], [1.05, 0], [1.02, -9.5]]);
}

/** A skull over two crossed bones, `k` = size (1 is about 7 wide). */
export function skull(ctx: Ctx, x: number, y: number, k: number, turn: number, color = SKULL) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(turn); ctx.scale(k, k);
  ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4.5, 1.5); ctx.lineTo(4.5, 5.5); ctx.moveTo(4.5, 1.5); ctx.lineTo(-4.5, 5.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -1, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-1.9, 1, 3.8, 2.8);
  ctx.fillStyle = OUTLINE;
  for (const side of [-1.35, 1.35]) { ctx.beginPath(); ctx.arc(side, -0.8, 0.95, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** Skulls all over a trouser leg: each part comes with the shape that clips it. */
export function skulls(ctx: Ctx, thigh: [Frame, Path2D], shin: [Frame, Path2D], light: number) {
  const parts: [[Frame, Path2D], [number, number][]][] = [[thigh, [[0.22, 5], [0.5, -5], [0.82, 4]]], [shin, [[0.2, -3], [0.5, 4], [0.8, -4]]]];
  for (const [[fr, clip], spots] of parts) {
    const a = fr(0, 0), b = fr(1, 0), turn = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    ctx.save(); ctx.clip(clip);
    spots.forEach(([u, f], i) => { const p = fr(u, f); skull(ctx, p.x, p.y, 1.1, turn + (i % 2 ? 0.35 : -0.35), shade(SKULL, light)); });
    ctx.restore();
  }
}

// ---------------- Fernando Pessoa ----------------

/** Low-cut and buttoned, over the shirt and the end of the tie. */
export function waistcoat(ctx: Ctx, T: Frame, color: string, belly: number) {
  ink(ctx, [[blob(T, [[-12, -14], [10, -14], [29, -10], [31, 2], [30, 12], [32, 26 + belly], [10, 26 + belly], [-12, 24 + belly]]), color]]);
  lines(ctx, T, shade(color, 0.62), 1.6, [[29, 7 + belly * 0.4], [-8, 7 + belly * 0.4]]);
  for (const u of [25, 17, 9, 1]) { const p = T(u, 9.5 + belly * 0.4); ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2); ctx.fillStyle = '#17161c'; ctx.fill(); }
}

/** The two tails of the coat, from the back of the waist to the knees. */
export function tails(ctx: Ctx, T: Frame, color: string, floor: number) {
  const tail = (at: V, back: number) => blob(hanging(at, facing(T), floor), [[-6, -6], [-6, 8], [16, 5], [42, 1 - back], [46, -4 - back], [42, -9 - back], [16, -9]]);
  ink(ctx, [[tail(T(2, -4), 1), shade(color, 0.7)], [tail(T(2, -11), 5), color]]);
}

/** A walking stick held by the top. Lying down, it lies on the floor too. */
export function cane(ctx: Ctx, hand: V, dir: number, color: string, floor: number) {
  const LONG = 84, down = Math.max(0, Math.min(LONG * 0.97, floor - hand.y)), along = Math.sqrt(LONG ** 2 - down ** 2);
  const tip = add(hand, v(along * dir, down)), top = add(hand, v((-along * dir * 11) / LONG, (-down * 11) / LONG));
  stroke(ctx, [top, tip], 4, color);
  stroke(ctx, [top, add(top, v(0.1, 0))], 7.5, '#3a1a14'); // knob
}
