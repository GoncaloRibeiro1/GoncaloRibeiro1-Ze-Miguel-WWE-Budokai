import type { Look } from '../../data/characters';
import { add, OUTLINE, OUTLINE_W, v, type Joints } from '../rigMath';

type Ctx = CanvasRenderingContext2D;
const WHITE = '#f1f2f6', GREY = '#c3c7d3';

function shape(ctx: Ctx, path: Path2D, color: string) {
  ctx.lineJoin = 'round'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = OUTLINE_W; ctx.stroke(path);
  ctx.fillStyle = color; ctx.fill(path);
}

/** A white beard that grows, over the side view of any head (rig units, facing right). `age` 0..1. `sway`: small swing of its tip. */
export function drawBeard(ctx: Ctx, j: Joints, L: Look, age: number, sway: number) {
  if (age <= 0.02) return;
  const size = L.face?.size ?? 1, tall = L.face ? 58 * size : 46;
  const a = (j.headAngle * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  /** A point of the head: x = towards the nose, y = 0 at the neck, 1 at the top. */
  const at = (x: number, y: number) => { const px = x * size, py = 6 - tall * y; return v(j.shoulder.x + px * cos - py * sin, j.shoulder.y + px * sin + py * cos); };
  const ear = at(-3, 0.36), lip = at(15, 0.3), chin = at(12, 0.16), jaw = at(0, 0.18);
  // it hangs straight down whichever way the head leans, except lying down, where it lies along the body
  const long = 6 + 40 * age, lying = Math.abs(j.headAngle) > 60;
  const down = lying ? v(-sin * long * 0.8, cos * long * 0.8) : v(sway, long);
  const tip = add(chin, down), mid = add(jaw, v(down.x * 0.55, down.y * 0.55)), front = add(chin, v(down.x * 0.5 + 6 * cos, down.y * 0.5 + 6 * sin));
  const p = new Path2D();
  p.moveTo(ear.x, ear.y);
  p.quadraticCurveTo(jaw.x - 3 * cos, jaw.y - 3 * sin, mid.x, mid.y);
  p.quadraticCurveTo(tip.x - 5 * cos, tip.y - 5 * sin, tip.x, tip.y);
  p.quadraticCurveTo(front.x, front.y, lip.x, lip.y);
  const cheek = at(6, 0.3);
  p.quadraticCurveTo(cheek.x, cheek.y, ear.x, ear.y);
  p.closePath();
  shape(ctx, p, WHITE);
  ctx.save(); ctx.clip(p);
  ctx.strokeStyle = GREY; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  for (const k of [0.25, 0.5, 0.75]) {
    const top = add(jaw, v((chin.x - jaw.x) * k, (chin.y - jaw.y) * k)), end = add(top, v(down.x * 0.75, down.y * 0.75));
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.quadraticCurveTo(top.x + 2, (top.y + end.y) / 2, end.x, end.y); ctx.stroke();
  }
  ctx.restore();

  const stroke = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    const a0 = at(x0, y0), a1 = at(x1, y1);
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = w + 2.4; ctx.stroke(); ctx.strokeStyle = WHITE; ctx.lineWidth = w; ctx.stroke();
  };
  if (age > 0.3) stroke(8, 0.3, 17, 0.325, 4 * size); // moustache
}

/** A walking stick in the near hand, down to the floor (`floor` in rig units). */
export function drawCane(ctx: Ctx, j: Joints, floor: number) {
  const h = j.handF, foot = v(h.x + 7, Math.max(floor - 1, h.y + 10));
  const p = new Path2D();
  p.moveTo(foot.x, foot.y); p.lineTo(h.x + 1, h.y - 8);
  p.bezierCurveTo(h.x, h.y - 20, h.x - 15, h.y - 20, h.x - 14, h.y - 8);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 9.5; ctx.stroke(p);
  ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 5; ctx.stroke(p);
}

/** Snow settled on the head and shoulders. `k` 0..1. */
export function drawSnowCap(ctx: Ctx, j: Joints, L: Look, k: number) {
  if (k <= 0.05) return;
  const size = L.face?.size ?? 1, tall = L.face ? 58 * size : 46;
  ctx.save();
  ctx.translate(j.shoulder.x, j.shoulder.y); ctx.rotate((j.headAngle * Math.PI) / 180);
  const y = 6 - tall * 0.93, w = 15 * size, h = 9 * k * size, p = new Path2D();
  p.moveTo(-w, y + 5); p.bezierCurveTo(-w, y - h, w * 0.9, y - h * 1.3, w, y + 4);
  p.quadraticCurveTo(w * 0.6, y + 8, w * 0.3, y + 4); p.quadraticCurveTo(0, y + 9, -w * 0.4, y + 4); p.quadraticCurveTo(-w * 0.7, y + 9, -w, y + 5);
  shape(ctx, p, '#ffffff');
  ctx.restore();
}
