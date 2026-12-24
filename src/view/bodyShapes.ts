import { add, mul, OUTLINE, OUTLINE_W, v, type V } from './rigMath';

// ============================================================
//  Drawing tools shared by the detailed bodies (muscleBody.ts,
//  clothedBody.ts): cel-shaded shapes placed around the bones.
// ============================================================

export type Ctx = CanvasRenderingContext2D;
/** Maps (along the bone, out from it) to the canvas. */
export type Frame = (along: number, out: number) => V;

export const unit = (a: V, b: V): V => { const d = v(b.x - a.x, b.y - a.y), n = Math.hypot(d.x, d.y) || 1; return v(d.x / n, d.y / n); };
/** `along`: 0 = a, 1 = b. `out`: rig units × `thick`. */
export function bone(a: V, b: V, thick: number): Frame {
  const d = unit(a, b), f = v(d.y, -d.x), len = Math.hypot(b.x - a.x, b.y - a.y);
  return (t, o) => add(a, add(mul(d, t * len), mul(f, o * thick)));
}

/** A smooth closed shape through the points. */
export function blob(fr: Frame, pts: [number, number][]): Path2D {
  const p = pts.map(([a, o]) => fr(a, o)), n = p.length, path = new Path2D();
  path.moveTo(p[0].x, p[0].y);
  for (let i = 0; i < n; i++) {
    const p0 = p[(i + n - 1) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    path.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
  }
  path.closePath();
  return path;
}

/** Outlines first, then fills: shapes in one call merge into a single silhouette. */
export function ink(ctx: Ctx, shapes: [Path2D, string][]) {
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = OUTLINE_W;
  for (const [p] of shapes) ctx.stroke(p);
  for (const [p, c] of shapes) { ctx.fillStyle = c; ctx.fill(p); }
}
/** Paint `marks` only where they fall inside `shape` (shadows, highlights). */
export function inside(ctx: Ctx, shape: Path2D, marks: [Path2D, string][]) {
  ctx.save(); ctx.clip(shape);
  for (const [p, c] of marks) { ctx.fillStyle = c; ctx.fill(p); }
  ctx.restore();
}
export function lines(ctx: Ctx, fr: Frame, color: string, width: number, ...strokes: [number, number][][]) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  for (const s of strokes) {
    ctx.beginPath();
    s.forEach(([a, o], i) => { const p = fr(a, o); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
    ctx.stroke();
  }
}
/** A sleeve around a bent joint: knee pad, elbow pad. */
export function pad(ctx: Ctx, a: V, joint: V, b: V, w: number, color: string) {
  const path = new Path2D(); path.moveTo(a.x, a.y); path.lineTo(joint.x, joint.y); path.lineTo(b.x, b.y);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = w + OUTLINE_W; ctx.stroke(path);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(path);
}

/** The foot: flat when standing, square to the shin when kicking. along = towards the toes (rig units), out > 0 = up. */
export function soleFrame(kn: V, ft: V, m: number, floor: number): Frame {
  const d = unit(kn, ft), flat = Math.max(0, d.y) ** 2 * Math.max(0, Math.min(1, 1 - (floor - 8 - ft.y) / 16));
  const square = v(d.y, -d.x), toe = unit(v(0, 0), v(square.x * (1 - flat) + flat, square.y * (1 - flat)));
  return bone(ft, add(ft, toe), m);
}
