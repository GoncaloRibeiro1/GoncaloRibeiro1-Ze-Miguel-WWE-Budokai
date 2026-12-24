import { OUTLINE } from '../rigMath';

// ============================================================
//  A navy military beret with a silver badge, drawn over a head
//  picture, in that picture's own SVG units (Maurício's heads:
//  mauricio-front.svg and mauricio-side.svg).
// ============================================================

type Ctx = CanvasRenderingContext2D;
const NAVY = '#1b2140', LIGHT = '#36406e', BAND = '#0f1226', SILVER = '#c9ccd6';

/** From the front: flat on top, pulled down over one ear, the badge above the other eye. */
export function drawBeretFront(ctx: Ctx) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  paint(ctx, new Path2D('M157 66C163 40 146 4 106 -1C64 -6 20 12 8 46C3 64 14 78 32 76C40 75 45 71 50 66C80 56 124 55 157 66Z'), NAVY, 6);
  stroke(ctx, 'M26 44C40 22 70 10 100 12M34 58C50 40 76 30 100 30M128 14C140 22 146 32 148 44', LIGHT, 3.5);
  stroke(ctx, 'M156 64C124 53 80 54 48 66', BAND, 8);
  badge(ctx, 124, 34, 1);
  ctx.restore();
}

/** From the side, facing right. */
export function drawBeretSide(ctx: Ctx) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  stroke(ctx, 'M28 88C20 98 20 108 12 118M30 90C28 102 32 108 28 122', BAND, 4.5); // the ribbon at the back
  paint(ctx, new Path2D('M170 66C166 38 142 9 98 7C54 5 18 28 10 62C6 82 18 98 38 98C54 97 64 86 82 80C112 71 144 69 170 66Z'), NAVY, 5.5);
  stroke(ctx, 'M26 60C38 38 66 24 98 24M34 78C48 58 74 46 104 44', LIGHT, 3.5);
  stroke(ctx, 'M168 65C142 68 110 70 80 79', BAND, 7);
  badge(ctx, 142, 44, 0.9);
  ctx.restore();
}

/** A silver wreath round a crossed anchor. */
function badge(ctx: Ctx, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(size, size);
  paint(ctx, new Path2D('M0 -15C9 -15 12 -7 12 1C12 9 7 15 0 15C-7 15 -12 9 -12 1C-12 -7 -9 -15 0 -15Z'), BAND, 2);
  stroke(ctx, 'M0 -13C8 -13 10 -6 10 1C10 8 6 13 0 13C-6 13 -10 8 -10 1C-10 -6 -8 -13 0 -13Z', SILVER, 3);
  stroke(ctx, 'M0 -7V8M-4 -4H4M-6 3C-4 8 4 8 6 3M-6 -6L6 6M6 -6L-6 6', SILVER, 1.8);
  ctx.restore();
}

function paint(ctx: Ctx, p: Path2D, color: string, line: number) {
  ctx.fillStyle = color; ctx.fill(p);
  ctx.lineWidth = line; ctx.strokeStyle = OUTLINE; ctx.stroke(p);
}
function stroke(ctx: Ctx, d: string, color: string, width: number) {
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(new Path2D(d));
}
