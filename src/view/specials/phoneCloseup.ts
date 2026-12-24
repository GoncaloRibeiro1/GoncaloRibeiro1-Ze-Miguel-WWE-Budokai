import type { Look } from '../../data/characters';
import { faceImage } from '../faces';
import { OUTLINE, shade } from '../rigMath';

// ============================================================
//  Nandão from the front, waist up, holding his phone out: only
//  for the close-up of his special. The front head picture brings
//  its own shoulders, so the body carries on from there.
//  Drawn in a 512 × 512 square.
// ============================================================

const LEATHER = '#7a4526', LEATHER_IN = '#b98a5e', PHONE = '#20222c';
const HEAD = { x: 121, y: 42, size: 270 };       // the head picture
const NECK = HEAD.y + HEAD.size;                 // …and its bottom edge
type Ctx = CanvasRenderingContext2D;

export const poly = (pts: [number, number][]) => { const p = new Path2D(); for (const [x, y] of pts) p.lineTo(x, y); p.closePath(); return p; };
export function shape(ctx: Ctx, p: Path2D, color: string, line = 9) {
  ctx.lineWidth = line; ctx.strokeStyle = OUTLINE; ctx.stroke(p);
  ctx.fillStyle = color; ctx.fill(p);
}

/**
 * `raise` 0..1: the phone comes up from the pocket. `open` 0..1: the cover swings right round, to the back (towards us).
 * `tap` 0..1: the finger of the other hand on the screen.
 */
export function drawPhoneCloseup(ctx: Ctx, L: Look, raise: number, open: number, tap: number, clock: number) {
  const o = L.outfit!, coat = o.jacket ?? L.top, trim = o.jacketTrim ?? shade(coat, 1.5);
  const s = ctx.canvas.width / 512;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.clearRect(0, 0, 512, 512);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.translate(0, Math.sin(clock * 3) * 2);

  // jacket, and the open front with the striped jumper
  const N = NECK - 2;
  shape(ctx, poly([[121, N - 30], [84, N + 14], [62, N + 80], [58, 540], [454, 540], [450, N + 80], [428, N + 14], [391, N - 30]]), coat);
  const front = poly([[196, N - 4], [338, N - 4], [352, N + 90], [356, 540], [160, 540], [172, N + 90]]);
  ctx.fillStyle = L.top; ctx.fill(front);
  ctx.fillStyle = o.trim; ctx.fill(poly([[234, N - 4], [284, N - 4], [290, 540], [226, 540]]));
  for (const x of [[202, 174, 160], [332, 350, 356]]) {
    const edge = new Path2D(); edge.moveTo(x[0], N - 6); edge.quadraticCurveTo(x[1], N + 80, x[2], 540);
    ctx.lineWidth = 19; ctx.strokeStyle = OUTLINE; ctx.stroke(edge);
    ctx.lineWidth = 10; ctx.strokeStyle = trim; ctx.stroke(edge);
  }
  const face = faceImage(L.face?.front);
  if (face) ctx.drawImage(face, HEAD.x, HEAD.y, HEAD.size, HEAD.size);

  // the lit screen shines on his chin and chest
  if (open > 0.4) {
    const g = ctx.createRadialGradient(262, 385, 20, 262, 385, 210);
    g.addColorStop(0, `rgba(110,255,170,${0.4 * open})`); g.addColorStop(1, 'rgba(110,255,170,0)');
    ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512); ctx.restore();
  }

  const drop = (1 - raise) * 260, px = 262, py = 390 + drop;
  arm(ctx, coat, trim, [98, N + 50], [92, 500], [px - 62, py + 62]);
  // the other hand comes in from its side and pokes the screen: from here, a finger going behind the phone
  const fx = px + 92 - tap * 34, fy = py + 40 - tap * 26;
  arm(ctx, coat, trim, [414, N + 50], [436, 510], [fx + 26, fy + 44]);
  finger(ctx, L.skin, fx + 14, fy + 26, fx - 26, fy - 8);
  fist(ctx, L.skin, fx + 20, fy + 34);

  phone(ctx, px, py, open);
  // the holding hand: palm behind, fingers wrapped round the near side
  fist(ctx, L.skin, px - 50, py + 44);
  for (let i = 0; i < 3; i++) finger(ctx, L.skin, px - 54, py + 14 + i * 19, px - 24, py + 10 + i * 19);
}

/** The back of the phone, and the cover: out from the far edge, then folded over the back like granddads do. */
function phone(ctx: Ctx, x: number, y: number, open: number) {
  const W = 36, H = 66, turn = open * 312 * (Math.PI / 180);
  const reach = W - Math.cos(turn) * 2 * W;          // its free edge; the hinge is the right edge
  const lift = Math.sin(turn) * -14;                 // perspective: bigger while it swings towards us
  const cover = poly([[x + W, y - H - 3], [x + reach, y - H - 3 - lift], [x + reach, y + H + 3 + lift], [x + W, y + H + 3]]);
  const ours = turn > Math.PI;                       // it has come round to our side
  if (!ours) shape(ctx, cover, turn > 0.2 ? LEATHER : LEATHER_IN, 8);
  const body = new Path2D(); body.roundRect(x - W, y - H, W * 2, H * 2, 12);
  shape(ctx, body, LEATHER, 8);
  // camera hole in the case
  const hole = new Path2D(); hole.roundRect(x - W + 9, y - H + 9, 26, 34, 8);
  shape(ctx, hole, PHONE, 3);
  ctx.fillStyle = '#6f86b8';
  for (const dy of [18, 33]) { ctx.beginPath(); ctx.arc(x - W + 22, y - H + dy, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.setLineDash([5, 5]); ctx.lineWidth = 2; ctx.strokeStyle = LEATHER_IN; // stitching
  ctx.strokeRect(x - W + 5, y - H + 5, W * 2 - 10, H * 2 - 10); ctx.setLineDash([]);
  if (ours) shape(ctx, cover, LEATHER_IN, 8);
}

function arm(ctx: Ctx, coat: string, trim: string, sh: [number, number], el: [number, number], ha: [number, number]) {
  const p = new Path2D(); p.moveTo(...sh); p.quadraticCurveTo(...el, ...ha);
  ctx.lineWidth = 83; ctx.strokeStyle = OUTLINE; ctx.stroke(p);
  ctx.lineWidth = 65; ctx.strokeStyle = coat; ctx.stroke(p);
  const d = Math.hypot(ha[0] - el[0], ha[1] - el[1]) || 1, ux = (ha[0] - el[0]) / d, uy = (ha[1] - el[1]) / d;
  ctx.lineCap = 'butt'; ctx.lineWidth = 12; ctx.strokeStyle = trim; // cuff
  ctx.beginPath(); ctx.moveTo(ha[0] + ux * 16 - uy * 30, ha[1] + uy * 16 + ux * 30); ctx.lineTo(ha[0] + ux * 16 + uy * 30, ha[1] + uy * 16 - ux * 30); ctx.stroke();
  ctx.lineCap = 'round';
}
function fist(ctx: Ctx, skin: string, x: number, y: number) {
  const p = new Path2D(); p.ellipse(x, y, 25, 29, 0.3, 0, Math.PI * 2);
  shape(ctx, p, skin, 8);
}
function finger(ctx: Ctx, skin: string, x0: number, y0: number, x1: number, y1: number) {
  for (const [w, c] of [[24, OUTLINE], [16, skin]] as const) {
    ctx.lineWidth = w; ctx.strokeStyle = c;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
}
