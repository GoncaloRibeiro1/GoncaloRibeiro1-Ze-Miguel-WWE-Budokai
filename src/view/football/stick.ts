import type { Look } from '../../data/characters';
import type { Limb, Pose } from '../rig';
import { add, mul, OUTLINE, shade, v, type Joints, type V } from '../rigMath';
import { unit } from '../bodyShapes';

// ============================================================
//  The hockey stick in someone's hands. The poses are worked out
//  from where the hands have to be on it: bent over, both hands on
//  the stick, its hook on the floor in front of them. The stick is
//  then drawn through the hands, so it always goes with the arms.
//  Rig units (view/rig.ts), relative to the hip, y down.
// ============================================================

const LENGTH = 122, HOOK = 15;          // the shaft, and the bent end
const ABOVE = 11;                       // of the shaft past the upper hand
const TORSO = 58, UPPER = 31, FORE = 29; // the rig's bones
const deg = (r: number) => (r * 180) / Math.PI, rad = (d: number) => (d * Math.PI) / 180;
/** The dressed body draws its arms this far (× bulk) in front of or behind the bones: the near one back, the far one forward. */
const NEAR = -10, FAR = 7;
const shift = (look: Look, by: number) => by * look.bulk * 0.86;

/** Upper arm and elbow, for a hand at `at`. */
function arm(lean: number, at: V, off: number): Limb {
  const a = rad(lean), sh = v(Math.sin(a) * TORSO, -Math.cos(a) * TORSO), fwd = v(Math.cos(a), Math.sin(a));
  const to = v(at.x - fwd.x * off - sh.x, at.y - fwd.y * off - sh.y);
  const d = Math.min(UPPER + FORE - 0.5, Math.max(8, Math.hypot(to.x, to.y))), base = deg(Math.atan2(to.x, to.y));
  const u = deg(Math.acos((UPPER ** 2 + d * d - FORE ** 2) / (2 * UPPER * d))), f = deg(Math.acos((FORE ** 2 + d * d - UPPER ** 2) / (2 * FORE * d)));
  return [base - u - lean, u + f]; // the elbow points back
}

/** `top`: the hand at the end of the stick. `down`: the angle it leaves it at, 0 = straight down, 90 = forward. `apart`: between the hands. */
const grip = (look: Look, lean: number, head: number, legF: Limb, legB: Limb, top: V, down: number, apart = 27): Pose => ({
  lean, head, legF, legB, rot: 0,
  armF: arm(lean, top, shift(look, NEAR)),
  armB: arm(lean, add(top, v(Math.sin(rad(down)) * apart, Math.cos(rad(down)) * apart)), shift(look, FAR)),
});

export interface StickPoses { ready: Pose; ready2: Pose; runA: Pose; runB: Pose; back: Pose; hit: Pose; carry: Pose; carryA: Pose; carryB: Pose; found: Pose }

const cache = new Map<Look, StickPoses>();
export function stickPoses(look: Look): StickPoses {
  let p = cache.get(look);
  if (!p) cache.set(look, p = {
    ready: grip(look, 40, -34, [34, -58], [-20, -34], v(20, -8), 47),
    ready2: grip(look, 43, -36, [36, -64], [-18, -40], v(21, -5), 49),
    runA: grip(look, 42, -35, [44, -44], [-34, -40], v(21, -7), 48),
    runB: grip(look, 42, -35, [-22, -46], [40, -34], v(21, -7), 48),
    back: grip(look, 30, -26, [30, -50], [-24, -30], v(10, -18), -78),
    hit: grip(look, 46, -36, [48, -50], [-38, -16], v(34, -16), 76),
    carry: grip(look, 4, -4, [14, -20], [-12, -14], v(26, -22), 212, 22),
    carryA: grip(look, 8, -6, [32, -22], [-26, -34], v(27, -21), 212, 22),
    carryB: grip(look, 8, -6, [-20, -36], [28, -16], v(27, -21), 212, 22),
    found: grip(look, -4, -14, [16, -16], [-16, -8], v(38, -62), 160, 22),
  });
  return p;
}

/** Draws it through the hands (as drawFighter's `prop`). */
export const stickInHands = (look: Look) => (c: CanvasRenderingContext2D, j: Joints) => {
  const up = unit(j.hip, j.shoulder), fwd = v(-up.y, up.x);
  const top = add(j.handF, mul(fwd, shift(look, NEAR))), low = add(j.handB, mul(fwd, shift(look, FAR)));
  drawStick(c, top, unit(top, low));
  for (const [h, light] of [[low, 0.86], [top, 1]] as const) { // the fingers go round it
    c.beginPath(); c.ellipse(h.x, h.y, 7.5, 6, Math.atan2(low.y - top.y, low.x - top.x), 0, Math.PI * 2);
    c.fillStyle = shade(look.skin, light); c.fill();
    c.strokeStyle = OUTLINE; c.lineWidth = 2.5; c.stroke();
  }
};

/** From the hand at its end, in direction `d`. The hook bends to the front of whoever holds it. */
export function drawStick(c: CanvasRenderingContext2D, top: V, d: V) {
  const at = (along: number, side = 0) => v(top.x + d.x * along + d.y * side, top.y + d.y * along - d.x * side);
  const a = at(-ABOVE), grip = at(22), b = at(LENGTH - ABOVE - HOOK), bend = at(LENGTH - ABOVE), tip = at(LENGTH - ABOVE - 6, HOOK), band = [at(74), at(78)];
  const line = (w: number, color: string, ...p: V[]) => {
    c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(p[0].x, p[0].y);
    if (p.length === 4) { c.lineTo(p[1].x, p[1].y); c.quadraticCurveTo(p[2].x, p[2].y, p[3].x, p[3].y); } else c.lineTo(p[1].x, p[1].y);
    c.stroke();
  };
  c.save(); c.lineCap = c.lineJoin = 'round';
  line(10.5, OUTLINE, a, b, bend, tip);
  line(6, '#c8975a', a, b, bend, tip);
  line(6, '#1c1c20', a, grip);
  c.lineCap = 'butt'; line(6, '#b3191f', band[0], band[1]);
  c.restore();
}
