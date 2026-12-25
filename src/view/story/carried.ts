import type { TableItem } from '../../data/storySets';
import type { Look } from '../../data/characters';
import type { KidProp } from '../KidView';
import { OUTLINE, shade, v, type V } from '../rigMath';

// ============================================================
//  What people in the story have in their hands or on their back,
//  drawn over them (view/KidView.ts). Rig units, y down.
// ============================================================

type Ctx = CanvasRenderingContext2D;

function ink(c: Ctx, p: Path2D, fill: string, w = 2.5) {
  c.lineWidth = w * 2; c.strokeStyle = OUTLINE; c.stroke(p);
  c.fillStyle = fill; c.fill(p);
}
const box = (x: number, y: number, w: number, h: number, r = 2) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };

/** Standing on (0, 0), about 45 wide. */
const DRAW: Record<TableItem, (c: Ctx) => void> = {
  plates: (c) => { for (let i = 0; i < 5; i++) { const y = -4 - i * 5; ink(c, box(-23, y, 46, 4, 2), '#fbfbf8', 1.6); c.fillStyle = '#3b63a8'; c.fillRect(-19, y + 1, 38, 1.4); } },
  glasses: (c) => { tray(c); for (const x of [-15, -5, 5, 15]) { ink(c, box(x - 4, -20, 8, 15), '#cfeaf5', 1.6); c.fillStyle = '#f29a2e'; c.fillRect(x - 3, -12, 6, 6); } },
  cutlery: (c) => { for (const [i, x] of [-12, -6, 0, 6, 12].entries()) ink(c, box(x - 1.5, -29 + (i % 2) * 5, 3, 26, 1.5), '#c9cfd6', 1.4); ink(c, box(-16, -14, 32, 14, 3), '#8c5a33', 2); },
  jug: (c) => {
    c.lineWidth = 7; c.strokeStyle = OUTLINE; c.beginPath(); c.arc(16, -17, 9, -1.4, 1.4); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#cfeaf5'; c.stroke();
    ink(c, box(-14, -34, 28, 34, 5), '#cfeaf5', 2); c.fillStyle = '#f29a2e'; c.fillRect(-12, -23, 24, 21);
  },
  bread: (c) => { for (const x of [-11, 0, 11]) { const p = new Path2D(); p.ellipse(x, -13, 10, 8, 0, 0, Math.PI * 2); ink(c, p, '#d99a4e', 1.8); } ink(c, box(-22, -11, 44, 11, 5), '#a9763f', 2); },
  dinner: (c) => { ink(c, box(-21, -22, 42, 22, 5), '#c23a2b', 2); ink(c, box(-23, -25, 46, 5, 2), '#8e2419', 1.6); },
};
const tray = (c: Ctx) => ink(c, box(-24, -4, 48, 4, 2), '#8c5a33', 1.8);

/** Held in front of them on both hands. From behind only the arms show it. */
export const carried = (item: TableItem, look: Look): KidProp => ({
  front: true,
  side(c, j) {
    // the drawn arms are a little beside the bones, one on each side: between them is right
    const at = v((j.handF.x + j.handB.x) / 2 + 5, (j.handF.y + j.handB.y) / 2 - 2);
    c.save(); c.translate(at.x, at.y); c.lineJoin = 'round'; DRAW[item](c); c.restore();
    for (const x of [-9, 7]) hand(c, v(at.x + x, at.y + 3), look.skin);
  },
});

function hand(c: Ctx, at: V, skin: string) {
  const p = new Path2D(); p.ellipse(at.x, at.y, 7, 5, 0, 0, Math.PI * 2);
  ink(c, p, skin, 1.8);
}

const BAG = '#2f5fa8';
export const SCHOOLBAG: KidProp = {
  side(c, j) {
    const a = Math.atan2(j.shoulder.x - j.hip.x, j.hip.y - j.shoulder.y);
    c.save(); c.translate(j.shoulder.x, j.shoulder.y); c.rotate(a); c.lineJoin = 'round';
    ink(c, box(-46, 6, 25, 46, 9), BAG);
    ink(c, box(-49, 27, 14, 20, 5), shade(BAG, 0.78), 1.8);
    c.lineWidth = 9; c.strokeStyle = OUTLINE; c.lineCap = 'round'; // the strap goes over the shoulder and back under the arm
    c.beginPath(); c.moveTo(-24, 10); c.quadraticCurveTo(-4, -2, 1, 14); c.stroke();
    c.lineWidth = 4.5; c.strokeStyle = shade(BAG, 0.78); c.stroke();
    c.restore();
  },
  back(c) {
    ink(c, box(-21, -140, 42, 52, 11), BAG);
    ink(c, box(-15, -114, 30, 21, 5), shade(BAG, 0.78), 1.8);
    ink(c, box(-6, -146, 12, 6, 3), shade(BAG, 0.78), 1.8);
  },
};
/** The straps, from the front (units of view/specials/frontBody.ts). */
export function schoolbagStraps(c: Ctx, neck: number) {
  for (const s of [-1, 1]) {
    const p = new Path2D(); p.moveTo(s * 72, neck - 12); p.quadraticCurveTo(s * 66, neck + 80, s * 90, neck + 150);
    c.lineCap = 'butt'; c.lineWidth = 27; c.strokeStyle = OUTLINE; c.stroke(p); c.lineWidth = 17; c.strokeStyle = BAG; c.stroke(p);
  }
  c.lineCap = 'round';
}
