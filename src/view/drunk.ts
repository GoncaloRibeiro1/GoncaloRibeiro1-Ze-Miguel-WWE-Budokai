import type { Look } from '../data/characters';
import { clonePose, type Pose } from './rig';
import { OUTLINE, type Joints } from './rigMath';

// ============================================================
//  Had one too many at Leo's bar: the body sways, the cheeks are
//  red and bubbles come off the head. Looks only: the slow, wrong-
//  way-round part is FighterModel.drink().
// ============================================================

export function sway(p: Pose, clock: number): Pose {
  const out = clonePose(p), s = Math.sin(clock * 2.7), late = Math.sin(clock * 2.7 - 0.9);
  out.lean += s * 11; out.rot += s * 4; out.head += late * 14;
  return out;
}

const BUBBLES = 5, LIFE = 1.6;

/** Over the body, in rig units (facing right). `fade` 0..1: the last moments of it. */
export function drawDrunk(ctx: CanvasRenderingContext2D, j: Joints, L: Look, clock: number, fade: number) {
  const size = L.face?.size ?? 1, tall = L.face ? 58 * size : 46;
  ctx.save();
  ctx.translate(j.shoulder.x, j.shoulder.y); ctx.rotate((j.headAngle * Math.PI) / 180);
  ctx.globalAlpha = 0.6 * fade; ctx.fillStyle = '#ee2f3c'; // cheek, and the tip of the nose
  ctx.beginPath(); ctx.ellipse(9 * size, 6 - tall * 0.43, 6.5 * size, 4.4 * size, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // bubbles go straight up, whichever way the head hangs
  const a = (j.headAngle * Math.PI) / 180, top = { x: j.shoulder.x + Math.sin(a) * tall * 0.85, y: j.shoulder.y - Math.cos(a) * tall * 0.85 };
  for (let i = 0; i < BUBBLES; i++) {
    const age = (clock / LIFE + i / BUBBLES) % 1, r = (2.5 + (i % 3) * 1.3) * Math.min(1, age * 5) * fade;
    if (r < 0.8 || age > 0.94) continue; // pop
    const x = top.x + ((i * 7) % 5 - 2) * 8 + Math.sin(clock * 4 + i * 2) * 3, y = top.y + 6 - age * 34;
    ctx.beginPath(); ctx.arc(x, y, r + 1.4, 0, Math.PI * 2); ctx.fillStyle = OUTLINE; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#ffd76a'; ctx.fill();
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }
}
