import type { Look } from '../../data/characters';
import { OUTLINE, shade } from '../rigMath';
import { blob, drawFrontBody, fingers, HEAD, mix, NECK, palm, type Ctx, type P } from './frontBody';
import { shape } from './phoneCloseup';

// ============================================================
//  Zé Miguel's cutscene: locks of hair fall over his eyes, and a
//  hand takes them back. Drawn over his head picture, whichever of
//  the three it is (they share the viewBox). The body is frontBody.ts.
// ============================================================

const VIEW = { x: -14, y: -8, size: 228 };  // the viewBox of zemiguel-*front.svg
const K = HEAD / VIEW.size;
const PINK = '#ff7fb0', GOLD = '#ffe27a';

/** x of the root, length, and which way the tip leans (picture units). All start inside the hair, at the same height. */
const LOCKS = [[64, 50, -9], [82, 62, -7], [100, 56, 6], [117, 64, 5], [135, 48, 10]] as const;
const ROOT = 45;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };

export interface HairPose {
  down: number;   // 0 tidy .. 1 the locks hang over his eyes
  reach: number;  // 0 hand hanging .. 1 in his hair, at the front
  sweep: number;  // 0 at the front .. 1 at the back of his head
  charm: number;  // 0 .. 1 done, chin up, everything shines
  clock: number;
}

export function drawHairScene(ctx: Ctx, L: Look, p: HairPose) {
  const nod = 9 * p.down * (1 - p.sweep) - 7 * p.charm;
  /** From the head picture to the drawing. */
  const at = (x: number, y: number): P => [-HEAD / 2 + (x - VIEW.x) * K, NECK - HEAD + nod + ((y - VIEW.y) * (HEAD - nod)) / VIEW.size];

  // up over the forehead, over the top, and down behind the ear; afterwards on his hip
  const HANG: P = [126, -214], HIP: P = [100, -262];
  const s = ease(p.sweep), path = s < 0.5 ? mix(at(124, 62), at(142, 34), s * 2) : mix(at(142, 34), at(172, 72), s * 2 - 1);
  const away = ease((p.charm - 0.35) / 0.4);
  const right = mix(mix(HANG, path, p.reach), HIP, away);

  const arms = drawFrontBody(ctx, L, { hands: [HANG, right], nod, bend: p.charm * 3 }, () => {
    ctx.save();
    ctx.translate(-HEAD / 2, NECK - HEAD + nod); ctx.scale(K, (HEAD - nod) / VIEW.size); ctx.translate(-VIEW.x, -VIEW.y);
    locks(ctx, L, p);
    if (p.charm > 0) gleam(ctx, p);
    ctx.restore();
  });
  for (const { side, ha } of arms) {
    if (side > 0 && p.reach > 0.55 && away < 0.4) combHand(ctx, L.skin, ha, s);
    else palm(ctx, L.skin, ha, side, 1, 0);
  }
  if (p.charm <= 0) return;
  star(ctx, ...at(150, 24), 46 * twinkle(p.charm, 0.05), GOLD);
  star(ctx, ...at(112, 153), 32 * twinkle(p.charm, 0.35), '#ffffff'); // his teeth, of course
  star(ctx, ...at(58, 34), 26 * twinkle(p.charm, 0.55), GOLD);
  halo(ctx, p);
}

/** Seen from the front, a lock that goes back gets shorter, flips over the hairline and lies down on the rest. */
function locks(ctx: Ctx, L: Look, p: HairPose) {
  if (p.down <= 0) return;
  LOCKS.forEach(([x, length, lean], i) => {
    const back = ease(p.sweep * 1.7 - (LOCKS.length - 1 - i) * 0.14); // from the hand's side on
    const reach = p.down * Math.cos(back * Math.PI) * (back > 0.5 ? 0.24 : 1); // 1 hanging .. below 0 lying back
    const sway = Math.sin(p.clock * 3.1 + i * 1.3) * 4 * (1 - back);
    const tip: P = [x + lean + sway, ROOT + length * reach], w = 11;
    const lock = new Path2D();
    lock.moveTo(x - w, ROOT - 3);
    lock.quadraticCurveTo(x - w + lean * 0.2, ROOT + length * reach * 0.6, ...tip);
    lock.quadraticCurveTo(x + w + lean * 0.8, ROOT + length * reach * 0.5, x + w, ROOT - 3);
    lock.closePath();
    ctx.lineWidth = 4.5; ctx.strokeStyle = OUTLINE; ctx.stroke(lock);
    ctx.fillStyle = L.hairColor; ctx.fill(lock);
    ctx.lineWidth = 2.4; ctx.strokeStyle = shade(L.hairColor, 3); // a strand of light, as in the picture
    ctx.beginPath(); ctx.moveTo(x - 2, ROOT + length * reach * 0.1); ctx.quadraticCurveTo(x - 1 + lean * 0.3, ROOT + length * reach * 0.5, tip[0] - lean * 0.2, ROOT + length * reach * 0.78); ctx.stroke();
  });
}

/** Light running back through his hair. */
function gleam(ctx: Ctx, p: HairPose) {
  const run = (p.charm * 2.2) % 1.1;
  ctx.save();
  ctx.globalAlpha = Math.sin(clamp(run) * Math.PI) * 0.75;
  ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
  for (const [x, lift] of [[74, 0], [88, 5], [114, 5], [128, 0]]) {
    const y = 48 - lift - run * 8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (x - 100) * 0.12, y - 6, x + (x - 100) * 0.05, y - 11); ctx.stroke();
  }
  ctx.restore();
}

/** Fingers in his hair, pointing across his head, turning as they go back. */
function combHand(ctx: Ctx, skin: string, at: P, sweep: number) {
  ctx.save();
  ctx.translate(...at); ctx.rotate(-1.05 + sweep * 0.75);
  const lines = [-0.42, -0.14, 0.14, 0.42].map((a, i): [P, P] => [[Math.sin(a) * 14, -Math.cos(a) * 12], [Math.sin(a) * 50, -Math.cos(a) * (i % 3 ? 50 : 43)]]);
  fingers(ctx, skin, lines, 12);
  shape(ctx, blob(21, 22), skin, 8);
  fingers(ctx, skin, [[[10, 6], [30, -12]]], 13);
  ctx.restore();
}

/** Pops up at `from` and is gone 0.35 later. */
const twinkle = (charm: number, from: number) => Math.sin(clamp((charm - from) / 0.35) * Math.PI);

function star(ctx: Ctx, x: number, y: number, r: number, color: string) {
  if (r < 1) return;
  const s = new Path2D();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.16 : r;
    s.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q);
  }
  s.closePath();
  shape(ctx, s, color, 5);
}

/** Behind him: pink light, rays turning in it. */
function halo(ctx: Ctx, p: HairPose) {
  const y = NECK - HEAD * 0.45, r = 330;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over'; // under everything drawn so far
  const g = ctx.createRadialGradient(0, y, 60, 0, y, r);
  g.addColorStop(0, `rgba(255,240,190,${0.9 * ease(p.charm * 3)})`); g.addColorStop(0.45, `rgba(255,127,176,${0.55 * ease(p.charm * 3)})`); g.addColorStop(1, 'rgba(255,127,176,0)');
  ctx.fillStyle = g;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + p.clock * 0.5;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.arc(0, y, r, a, a + 0.26); ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, y, r * 0.75, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
