import type { Look } from '../../data/characters';
import { POUR, type ToastSpecial } from '../../model/specials/ToastSpecial';
import { OUTLINE, shade } from '../rigMath';
import { BOTTLE_H, CUP_H, drawBottle, drawCup, drawShot, GRIP_H, SHOT_H, type Drink } from './drinks';
import { blob, drawFrontBody, fingers, FLOOR, mix, NECK, WIDTH, type Ctx, type P } from './frontBody';
import { shape } from './phoneCloseup';

// ============================================================
//  Leo behind his bar, from the front: ducks for the glasses and
//  fills them with his left hand (on the right of the picture).
//  Only the moves; the body is frontBody.ts.
// ============================================================

export const RED = '#c4161f', RED_TOP = '#7d0d15', RAIL = '#e9ebf2';
const TOP = -258;                     // the surface things stand on
const EDGE = TOP + 12;                // front edge of the top
const HALF = 395;
const GLASS_X = [-66, 6, -152, 82];   // two shots, two cups
const BOTTLE_X = [196, 262];          // where they stand: for the shots, for the cups
const TILT = (-115 * Math.PI) / 180;  // a bottle being poured
const DUCK = 440;                     // far enough to disappear

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const heightOf = (i: number) => (i < 2 ? SHOT_H : CUP_H);

export function drawBarScene(ctx: Ctx, L: Look, s: ToastSpecial, drinks: [Drink, Drink]) {
  const { t, def } = s;
  // the two trips under the bar
  const half = def.fetchTime / 2, trip = t < half ? 0 : 1, u = (t - trip * half) / half, fetching = t < def.fetchTime;
  const bend = fetching ? DUCK * (ease(u / 0.3) - ease((u - 0.4) / 0.28)) : 0;
  const carrying = fetching && u > 0.35 && u < 0.92, put = ease((u - 0.68) / 0.2);

  // the bottle in his left hand: which one, where, and how far tipped
  const round = t < s.beersAt ? 0 : 1, from = round ? s.beersAt : def.fetchTime, v = fetching ? -1 : (t - from) / (round ? def.beersTime : def.shotsTime);
  const home: P = [BOTTLE_X[round], TOP - GRIP_H], over = (i: number): P => [GLASS_X[i] + 84, TOP - heightOf(i) - 54];
  const [a0, a1] = POUR.first, [b0, b1] = POUR.second, a = round * 2;
  const lifted = v > POUR.grab && v < 0.97;
  let grip = home;
  if (lifted) grip = v < a1 ? mix(home, over(a), ease((v - POUR.grab) / (a0 - POUR.grab))) : mix(mix(over(a), over(a + 1), ease((v - a1) / (b0 - a1))), home, ease((v - b1) / (0.97 - b1)));
  const tip = lifted ? ease((v - POUR.grab) / (a0 - POUR.grab)) * (1 - 0.35 * Math.sin(Math.PI * clamp((v - a1) / (b0 - a1)))) * (1 - ease((v - b1) / (0.95 - b1))) : 0;

  const REST: P = [172, TOP - 14];
  const holdAt = (i: number): P => [GLASS_X[i], TOP - heightOf(i) * 0.5];
  const hands = [-1, 1].map((side, h): P => {
    let at: P;
    if (carrying) { const g = holdAt(trip * 2 + h); at = mix([side * 62, g[1] - 60], g, put); }
    else if (fetching) at = u >= 0.92 ? mix(holdAt(trip * 2 + h), [REST[0] * side, REST[1]], ease((u - 0.92) / 0.08)) : [REST[0] * side, REST[1]];
    else if (side < 0) at = [-REST[0], REST[1]];
    else at = v < POUR.grab ? mix(REST, home, ease(v / POUR.grab)) : grip;
    return [at[0] * side, at[1]];
  }) as [P, P];

  // the body, cut off at the bar
  const k = ctx.canvas.width / WIDTH;
  const onMat = () => ctx.setTransform(k, 0, 0, k, (WIDTH / 2) * k, FLOOR * k);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  onMat();
  ctx.beginPath(); ctx.rect(-WIDTH, -FLOOR, WIDTH * 2, FLOOR + TOP + 4); ctx.clip();
  const arms = drawFrontBody(ctx, L, { hands, bend, nod: fetching ? 0 : 4 }, () => shirt(ctx, L));
  ctx.restore();
  onMat();
  bar(ctx);

  // what stands on it
  [0, 1].forEach((i) => { if (!(round === i && lifted)) at(ctx, [BOTTLE_X[i], TOP], () => drawBottle(ctx, drinks[i])); });
  for (let i = 0; i < 4; i++) {
    const mine = i >> 1, there = !fetching || trip > mine || (trip === mine && u >= 0.92);
    if (!there) continue;
    const [p0, p1] = s.pours(i), level = clamp((t - p0) / (p1 - p0));
    if (level > 0 && level < 1) stream(ctx, GLASS_X[i], grip, heightOf(i), level, drinks[mine]);
    at(ctx, [GLASS_X[i], TOP], () => glass(ctx, i, level, drinks[mine]));
  }

  // hands, with what they carry
  ctx.save();
  ctx.beginPath(); ctx.rect(-WIDTH, -FLOOR, WIDTH * 2, FLOOR + TOP + (bend ? 0 : 40)); ctx.clip(); // still under the bar
  ctx.translate(0, bend);
  arms.forEach(({ side, ha }, h) => {
    if (carrying) {
      const i = trip * 2 + h;
      at(ctx, [ha[0], ha[1] + heightOf(i) * 0.5], () => glass(ctx, i, 0, drinks[trip]));
    } else if (side > 0 && lifted) at(ctx, ha, () => { ctx.rotate(TILT * tip); ctx.translate(0, GRIP_H); drawBottle(ctx, drinks[round]); });
    const holding = carrying || (side > 0 && !fetching && v > POUR.grab * 0.8 && v < 1);
    hand(ctx, L.skin, ha, side, holding, side > 0 && lifted ? TILT * tip : 0);
  });
  ctx.restore();
}

/** What is printed on his shirt, from the front: the Boca band, or the Porto stripes of the Kid version. */
function shirt(ctx: Ctx, L: Look) {
  const { print, trim } = L.outfit!;
  ctx.fillStyle = trim;
  if (print === 'boca') {
    ctx.fillRect(-97, NECK + 92, 194, 66);
    ctx.font = `900 46px 'Arial Black', 'DejaVu Sans', sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = L.top; ctx.fillText('PEPSI', 0, NECK + 127, 150);
  } else if (print === 'porto') for (const x of [-66, -13, 40]) ctx.fillRect(x, NECK + 2, 26, 220);
}

function at(ctx: Ctx, [x, y]: P, draw: () => void) { ctx.save(); ctx.translate(x, y); draw(); ctx.restore(); }
function glass(ctx: Ctx, i: number, level: number, drink: Drink) { if (i < 2) drawShot(ctx, level, drink); else drawCup(ctx, level, drink); }

/** From the mouth of the tipped bottle down into the glass. */
function stream(ctx: Ctx, x: number, grip: P, height: number, level: number, drink: Drink) {
  const reach = BOTTLE_H - GRIP_H, from: P = [grip[0] + Math.sin(TILT) * reach, grip[1] - Math.cos(TILT) * reach];
  const p = new Path2D(); p.moveTo(...from); p.quadraticCurveTo(x + 1, from[1] + 4, x, TOP - height * Math.max(0.15, level));
  ctx.lineCap = 'round';
  ctx.lineWidth = 12; ctx.strokeStyle = OUTLINE; ctx.stroke(p);
  ctx.lineWidth = 7; ctx.strokeStyle = { vodka: '#e8f5ff', beer: '#f2b632', juice: '#ff9a1f' }[drink]; ctx.stroke(p);
}

/** A closed hand: round something (fingers across it), or resting on the bar. */
function hand(ctx: Ctx, skin: string, ha: P, side: number, holding: boolean, turn: number) {
  at(ctx, ha, () => {
    ctx.rotate(turn);
    if (!holding) { shape(ctx, blob(27, 19), skin, 8); ctx.lineWidth = 3; ctx.strokeStyle = shade(skin, 0.7); for (const x of [-9, 1, 11]) { ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x, 15); ctx.stroke(); } return; }
    ctx.save(); ctx.translate(side * 20, 0); shape(ctx, blob(14, 22), skin, 8); ctx.restore();
    fingers(ctx, skin, [-13, 0, 13].map((y): [P, P] => [[side * 20, y], [side * -10, y + 1]]), 10);
  });
}

/** The brand: a white ring with SUPER LEO inside, centred on (0, 0), `r` to the outside of the ring. */
export function drawLogo(ctx: Ctx, r: number) {
  ctx.lineWidth = r * 0.13; ctx.strokeStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.935, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  for (const [text, y, px] of [['SUPER', -0.24, 0.5], ['LEO', 0.32, 0.62]] as const) {
    ctx.font = `900 ${r * px}px Rockwell, 'Roboto Slab', 'Arial Black', 'DejaVu Sans', sans-serif`;
    ctx.fillText(text, 0, r * y, r * 1.5);
  }
}

function bar(ctx: Ctx) {
  const rect = (x: number, y: number, w: number, h: number, r = 4) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  ctx.lineJoin = 'round';
  shape(ctx, rect(-HALF + 14, EDGE, (HALF - 14) * 2, -EDGE), RED, 10);
  ctx.fillStyle = shade(RED, 0.78); ctx.fillRect(-HALF + 19, -34, (HALF - 19) * 2, 30); // plinth
  shape(ctx, rect(-HALF, TOP - 8, HALF * 2, EDGE - TOP + 26, 8), RED_TOP, 10);
  ctx.fillStyle = shade(RED_TOP, 1.5); ctx.fillRect(-HALF + 6, TOP - 4, HALF * 2 - 12, 9);
  shape(ctx, rect(-HALF + 14, -44, (HALF - 14) * 2, 9), RAIL, 6); // foot rail
  at(ctx, [0, -148], () => drawLogo(ctx, 74));
}
