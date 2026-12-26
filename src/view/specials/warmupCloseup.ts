import type { Look } from '../../data/characters';
import { OUTLINE } from '../rigMath';
import { blob, drawFrontBody, fingers, flatHand, mix, palm, type Ctx, type P } from './frontBody';
import { frontPrint } from './frontPrints';
import { shape } from './phoneCloseup';

// ============================================================
//  Pedro's cutscene, copied from a video of him doing it: how the
//  front body (frontBody.ts) moves, and the ball in his hands.
// ============================================================

export const CHEST = -350;           // where he rubs his hands and the ball grows

export interface WarmupPose {
  hop: number;    // 0 on the mat .. 1 top of the hop
  snap: number;   // 0 arms loose .. 1 hands ready to snap
  click: number;  // 1 the moment his fingers snap .. 0
  rub: number;    // 0 .. 1 hands together at the chest
  slide: number;  // -1 .. 1 one hand up, the other down
  open: number;   // 0 .. 1 arms thrown open
  ball: number;   // radius of the ball, in units
  color: number;  // …and its colour
  clock: number;
}

export function drawWarmup(ctx: Ctx, L: Look, p: WarmupPose) {
  const hand = (side: number): P => {
    let at: P = [126, -214 - p.hop * 3];                                              // hanging, swinging a little with the hop
    at = mix(at, [140 + p.click * 8, -222 + p.click * 6], p.snap);
    at = mix(at, [15, CHEST + p.slide * side * 15], p.rub);
    return mix(at, [290 + Math.sin(p.clock * 40) * 2, -500], p.open);
  };
  const arms = drawFrontBody(ctx, L, {
    hands: [hand(-1), hand(1)], hop: p.hop, bend: (1 - p.hop) ** 2 * 18, // knees bend on the mat, feet hang in the air
    nod: p.rub * (1 - p.open) * 10,                                       // looking down at his hands while he rubs them
  }, () => frontPrint(ctx, L));
  if (p.ball > 1) { shine(ctx, p); ball(ctx, p); }
  for (const { side, ha: at } of arms) {
    if (p.rub > 0.6 && p.open < 0.2) flatHand(ctx, L.skin, at, side);
    else if (p.snap > 0.5 && p.rub < 0.4) snapHand(ctx, L.skin, at, side, p.click);
    else palm(ctx, L.skin, at, side, 1 + p.open * 0.55, p.open);
  }
}

/** Thumb against the middle finger; on the click they part, with little lines flying off. */
function snapHand(ctx: Ctx, skin: string, at: P, side: number, click: number) {
  ctx.save();
  ctx.translate(...at); ctx.scale(side, 1); ctx.rotate(0.5);
  fingers(ctx, skin, [[[8, -12], [24, -40]], [[-2, -14], [2 + click * 6, -36 + click * 26]]]);
  shape(ctx, blob(22, 20), skin, 8);
  fingers(ctx, skin, [[[-12, -4], [-4 - click * 16, -34 + click * 4]]], 14);
  if (click > 0.15) {
    ctx.globalAlpha = Math.min(1, click * 1.6);
    const r = 40 + (1 - click) * 26;
    for (const a of [-1.15, -0.6, 0, 0.6, 1.15]) for (const [w, c] of [[14, OUTLINE], [7, '#ffe27a']] as const) {
      ctx.lineWidth = w; ctx.strokeStyle = c;
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * (r + 12), -Math.cos(a) * (r + 12)); ctx.lineTo(Math.sin(a) * (r + 38), -Math.cos(a) * (r + 38)); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------- the ball ----------------

const rgb = (hex: number, a: number) => `rgba(${hex >> 16},${(hex >> 8) & 255},${hex & 255},${a})`;

/** Its light on his body. */
function shine(ctx: Ctx, p: WarmupPose) {
  const r = 130 + p.ball * 2, g = ctx.createRadialGradient(0, CHEST, 10, 0, CHEST, r);
  g.addColorStop(0, rgb(p.color, 0.65)); g.addColorStop(1, rgb(p.color, 0));
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(-r, CHEST - r, r * 2, r * 2); ctx.restore();
}

function ball(ctx: Ctx, p: WarmupPose) {
  const r = p.ball * (1 + Math.sin(p.clock * 50) * 0.05);
  const halo = ctx.createRadialGradient(0, CHEST, r * 0.5, 0, CHEST, r * 1.7);
  halo.addColorStop(0, rgb(p.color, 0.9)); halo.addColorStop(1, rgb(p.color, 0));
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, CHEST, r * 1.7, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(0, CHEST, 0, 0, CHEST, r);
  core.addColorStop(0, '#fff'); core.addColorStop(0.45, '#fff'); core.addColorStop(0.8, rgb(p.color, 1)); core.addColorStop(1, rgb(p.color, 0.85));
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, CHEST, r, 0, Math.PI * 2); ctx.fill();
  // little bolts crawling round it, new ones 20 times a second
  const frame = Math.floor(p.clock * 20);
  ctx.lineWidth = 4; ctx.strokeStyle = '#fff';
  for (let i = 0; i < 5; i++) {
    let a = i * 1.257 + frame * 2.4, q = r * 0.85;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * q, CHEST + Math.sin(a) * q);
    for (let j = 1; j <= 3; j++) { a += Math.sin(frame * 7 + i * 5 + j * 3) * 0.3; q += r * 0.18; ctx.lineTo(Math.cos(a) * q, CHEST + Math.sin(a) * q); }
    ctx.stroke();
  }
}
