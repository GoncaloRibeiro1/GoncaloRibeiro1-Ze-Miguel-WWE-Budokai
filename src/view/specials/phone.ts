import type { Look } from '../../data/characters';
import { ink, lines, unit, type Frame } from '../bodyShapes';
import { add, mul, v, type Joints } from '../rigMath';

const W = 6, H = 10.5;              // half the phone's width and height, in rig units
const LEATHER = '#7a4526', LINING = '#b98a5e';

const rect = (T: Frame, x0: number, y0: number, x1: number, y1: number) => {
  const p = new Path2D();
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const q = T(y, x); p.lineTo(q.x, q.y); }
  p.closePath();
  return p;
};

/**
 * A phone in a leather wallet case, in the near hand.
 * `open` 0 = cover shut, 1 = cover swung right round to the back, the way granddads do it.
 */
export function drawPhone(ctx: CanvasRenderingContext2D, j: Joints, L: Look, open: number, screen: string) {
  // the clothed body draws the near arm a little behind the joints: same shift here
  const up = unit(j.hip, j.shoulder), fwd = v(-up.y, up.x);
  const hand = add(j.handF, mul(fwd, -10 * L.bulk * 0.86));
  const grip = add(hand, mul(unit(j.elbowF, j.handF), 6));
  // upright, tilted back a little. F: along = up, out = away from him
  const c = Math.cos(0.15), sn = Math.sin(0.15), at = add(grip, v(3, -7));
  const F: Frame = (u, f) => add(at, v(u * sn + f * c, -u * c + f * sn));

  const turn = open * 240 * (Math.PI / 180);        // the cover's swing around the phone's far edge
  const reach = W - Math.cos(turn) * 2 * W;         // where its free edge is now
  const cover = rect(F, W, -H - 1, reach, H + 1);
  const inner = turn > Math.PI / 2;                 // we see the inside once it has passed the edge
  const behind = turn > Math.PI;

  const drawCover = () => ink(ctx, [[cover, inner && !behind ? LINING : LEATHER]]);
  if (behind) drawCover();
  ink(ctx, [[rect(F, -W - 1, -H - 1, W + 1, H + 1), LEATHER]]);
  ctx.fillStyle = screen; ctx.fill(rect(F, -W + 0.8, -H + 1.2, W - 0.8, H - 1.2));
  if (open > 0.5) { // a chat on the screen
    lines(ctx, F, 'rgba(255,255,255,0.9)', 2, [[5.5, -3], [5.5, 1]], [[1.5, -1], [1.5, 3]], [[-2.5, -3], [-2.5, 1]]);
  }
  if (!behind) drawCover();
  // thumb over the edge
  ctx.fillStyle = L.skin;
  const thumb = F(-H * 0.55, -W);
  ctx.beginPath(); ctx.ellipse(thumb.x + 1, thumb.y, 4.5, 2.8, -0.5, 0, Math.PI * 2);
  ctx.lineWidth = 2; ctx.strokeStyle = '#0b0b12'; ctx.stroke(); ctx.fill();
}
