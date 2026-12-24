import { OUTLINE } from '../rigMath';
import { poly, shape } from './phoneCloseup';

// ============================================================
//  What Leo serves: shot glasses, the white AEFEUP cups (from the
//  photos) and the bottles. (0, 0) = middle of the bottom, y down.
//  Used from the front, in the fighters' hands and on the bar.
// ============================================================

type Ctx = CanvasRenderingContext2D;
export const CUP_H = 60, SHOT_H = 34, BOTTLE_H = 128, GRIP_H = 45; // GRIP_H: where a bottle is held
export type Drink = 'vodka' | 'beer' | 'juice';
const COLOR: Record<Drink, string> = { vodka: '#eef7ff', beer: '#eaa51f', juice: '#ff9a1f' };

/** Text stays readable on a fighter who is drawn mirrored. */
function unmirror(ctx: Ctx) {
  const m = ctx.getTransform();
  if (m.a * m.d - m.b * m.c < 0) ctx.scale(-1, 1);
}
function label(ctx: Ctx, text: string, x: number, y: number, px: number, color: string) {
  ctx.font = `italic 900 ${px}px 'Arial Black', 'DejaVu Sans', sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}

/** `level` 0..1. The cup lets a little of the drink show through, so you can see how much is left. */
export function drawCup(ctx: Ctx, level: number, drink: Drink) {
  ctx.save(); unmirror(ctx);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (level > 0.9 && drink === 'beer') { // foam over the rim
    const foam = new Path2D();
    for (const [x, r] of [[-14, 8], [-2, 10], [11, 9]]) { foam.moveTo(x + r, -CUP_H - 1); foam.arc(x, -CUP_H - 1, r, 0, Math.PI * 2); }
    shape(ctx, foam, '#fffaf0', 6);
  }
  const cup = poly([[-24, -CUP_H], [24, -CUP_H], [17, 0], [-17, 0]]);
  shape(ctx, cup, '#f4f2ec', 7);
  ctx.save(); ctx.clip(cup);
  if (level > 0) {
    ctx.globalAlpha = 0.6; ctx.fillStyle = COLOR[drink]; ctx.fillRect(-30, -CUP_H * level, 60, CUP_H); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(-30, -CUP_H * level, 60, drink === 'beer' ? 5 : 1.5);
  }
  // the pencil drawing of Porto: hills of houses, the bridge
  ctx.strokeStyle = 'rgba(70,72,84,0.75)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-22, -24); for (const [x, y] of [[-16, -31], [-11, -27], [-6, -34], [0, -28], [5, -33], [10, -26], [22, -30]]) ctx.lineTo(x, y);
  ctx.moveTo(-20, -12); ctx.quadraticCurveTo(0, -28, 20, -12); ctx.moveTo(-20, -20); ctx.lineTo(20, -20);
  for (const x of [-12, -4, 4, 12]) { ctx.moveTo(x, -20); ctx.lineTo(x, -16); }
  for (const x of [-10, 0, 9]) ctx.rect(x - 2.5, -9, 5, 6);
  ctx.stroke();
  ctx.fillStyle = 'rgba(30,24,60,0.13)'; ctx.fillRect(10, -CUP_H, 20, CUP_H);
  ctx.restore();
  label(ctx, 'aefeup', 0, -47, 11.5, '#b23a22');
  ctx.restore();
}

export function drawShot(ctx: Ctx, level: number, drink: Drink) {
  ctx.lineJoin = 'round';
  const glass = poly([[-14, -SHOT_H], [14, -SHOT_H], [10, 0], [-10, 0]]);
  ctx.lineWidth = 6; ctx.strokeStyle = OUTLINE; ctx.stroke(glass);
  ctx.fillStyle = '#9fb9cc'; ctx.fill(glass);
  ctx.save(); ctx.clip(glass);
  if (level > 0) { ctx.fillStyle = COLOR[drink]; ctx.fillRect(-20, -6 - (SHOT_H - 9) * level, 40, (SHOT_H - 9) * level); }
  ctx.fillStyle = '#d5e6f1'; ctx.fillRect(-20, -6, 40, 6); // thick bottom
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-8, -SHOT_H + 4, 3.5, SHOT_H - 12);
  ctx.restore();
}

const GLASS: Record<Drink, string> = { vodka: '#cfe2ee', beer: '#6d3a14', juice: '#ff9a1f' };
export function drawBottle(ctx: Ctx, drink: Drink) {
  const p = new Path2D();
  p.moveTo(-20, 0); p.lineTo(-20, -68); p.quadraticCurveTo(-19, -84, -8, -92); p.lineTo(-7, -BOTTLE_H); p.lineTo(7, -BOTTLE_H);
  p.lineTo(8, -92); p.quadraticCurveTo(19, -84, 20, -68); p.lineTo(20, 0); p.closePath();
  shape(ctx, p, GLASS[drink], 7);
  if (drink === 'vodka') { // written down the bottle, or it wouldn't fit
    ctx.fillStyle = '#fff'; ctx.fillRect(-13, -76, 26, 71);
    ctx.fillStyle = '#c01d2c'; ctx.fillRect(-13, -76, 26, 3); ctx.fillRect(-13, -8, 26, 3);
    ctx.save(); ctx.translate(0, -40); ctx.rotate(Math.PI / 2);
    ctx.font = `900 14px 'Arial Black', 'DejaVu Sans', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#14141c'; ctx.fillText('Leoristoff', 0, 1, 60);
    ctx.restore();
  } else if (drink === 'beer') {
    ctx.fillStyle = '#c4161f'; ctx.fillRect(-20, -62, 40, 50);
    ctx.fillStyle = '#fff'; ctx.fillRect(-20, -62, 40, 3); ctx.fillRect(-20, -15, 40, 3);
    ctx.font = `900 12px 'Arial Black', 'DejaVu Sans', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SUPER', 0, -45, 36);
    ctx.font = `900 16px 'Arial Black', 'DejaVu Sans', sans-serif`; ctx.fillText('LEO', 0, -28, 36);
  } else {
    ctx.fillStyle = '#fff6da'; ctx.fillRect(-20, -52, 40, 34);
    ctx.fillStyle = '#2c7a34'; ctx.fillRect(-20, -52, 40, 4); ctx.fillRect(-20, -22, 40, 4);
    label(ctx, 'SUMO', 0, -35, 10.5, '#2c7a34');
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-17, -72, 3, 14);
}
