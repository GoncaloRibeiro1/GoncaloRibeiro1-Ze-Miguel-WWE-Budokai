import { swapChannels, type Look } from '../../data/characters';
import { NECK, type Ctx } from './frontBody';

const GOLD = '#e3c472';

function word(ctx: Ctx, text: string, y: number, size: number, color: string, wide = 150) {
  ctx.font = `900 ${size}px 'Arial Black', 'DejaVu Sans', sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(text, 0, y, wide);
}

/** What is printed on a shirt, seen from the front: the twin of view/prints.ts, for drawFrontBody's `hat`. Prints not listed here are left out. */
export function frontPrint(ctx: Ctx, L: Look) {
  const { print, trim, number } = L.outfit!;
  ctx.fillStyle = trim;
  if (print === 'boca') {
    ctx.fillRect(-97, NECK + 92, 194, 66);
    word(ctx, 'PEPSI', NECK + 127, 46, L.top);
  } else if (print === 'hoops') for (const y of [58, 134]) ctx.fillRect(-97, NECK + y, 194, 38);
  else if (print === 'diamonds') for (const y of [66, 122, 178]) for (const x of [-66, -22, 22, 66]) {
    ctx.beginPath(); ctx.moveTo(x, NECK + y - 22); ctx.lineTo(x + 14, NECK + y); ctx.lineTo(x, NECK + y + 22); ctx.lineTo(x - 14, NECK + y); ctx.fill();
  } else if (print === 'porto') for (const x of [-66, -13, 40]) ctx.fillRect(x, NECK + 2, 26, 220);
  else if (print === 'aefeup') word(ctx, 'AEFEUP', NECK + 110, 40, '#f3f0e9');
  else if (print === 'barca') { // halved, like the shoulders in the head picture
    ctx.fillStyle = swapChannels(L.top);
    ctx.fillRect(-95, NECK, 95, 213);
    if (number) word(ctx, number.text, NECK + 112, 74, GOLD);
  }
}

/** A tie worn without a jacket: it hangs from the knot in the head picture. */
export function frontTie(ctx: Ctx, L: Look) {
  const { tie, jacket } = L.outfit!;
  if (!tie || jacket) return;
  const p = new Path2D(); p.moveTo(-9, NECK - 6); p.lineTo(9, NECK - 6); p.lineTo(17, NECK + 142); p.lineTo(0, NECK + 164); p.lineTo(-17, NECK + 142); p.closePath();
  ctx.lineWidth = 7; ctx.strokeStyle = '#0b0b12'; ctx.stroke(p); ctx.fillStyle = tie.color; ctx.fill(p);
  ctx.save(); ctx.clip(p); ctx.lineWidth = 5; ctx.strokeStyle = tie.marks;
  for (let y = 10; y < 175; y += 24) { ctx.beginPath(); ctx.moveTo(-20, NECK + y + 9); ctx.lineTo(20, NECK + y - 9); ctx.stroke(); }
  ctx.restore();
}
