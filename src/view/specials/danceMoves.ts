import type { Look } from '../../data/characters';
import { DANCE_POSES, lerpPose, type Pose } from '../rig';
import { OUTLINE } from '../rigMath';
import { blob, drawFrontBody, mix, NECK, type Ctx, type FrontPose, type P } from './frontBody';
import { frontPrint, frontTie } from './frontPrints';
import { shape } from './phoneCloseup';

// ============================================================
//  Rita's dance, copied step by step from a video of her and her
//  friends (art/videos_specials/video_special_rita, from 2.7 s on)
//  and made shorter, with a lap round each other and a last step of ours,
//  and what the phone that films it shows. Left and right are the
//  picture's.
// ============================================================

type Step = 'hang' | 'shoulder' | 'crossed' | 'roll' | 'swing' | 'left' | 'right';

/** When each step is reached, in seconds of the video. The same step twice in a row = held. */
const MOVES: readonly [at: number, step: Step][] = [
  [0, 'hang'], [0.12, 'hang'], [0.35, 'shoulder'], [0.5, 'shoulder'], [0.68, 'crossed'], [0.86, 'crossed'], [1, 'roll'], [1.4, 'roll'],
  [1.56, 'left'], [1.9, 'left'], [2.06, 'swing'], [2.22, 'right'], [2.56, 'right'], [2.72, 'swing'],
  [2.88, 'left'], [3.22, 'left'], [3.38, 'swing'], [3.54, 'right'], [3.88, 'right'], [4.06, 'swing'], [4.2, 'swing'],
];
const LENGTH = MOVES[MOVES.length - 1][0];
const LAP = 1.4 / LENGTH; // from here to the end they go round each other
const BEAT = 0.365;

const N = NECK, HANG: P = [128, -214], OVER: P = [-84, N + 14];
/** Hands on the left and right, x counting outwards (below 0 = across the body); `hips` to the right. */
const FRONT: Record<Step, { hands: [P, P]; hips: number }> = {
  hang:     { hands: [HANG, HANG], hips: 0 },
  shoulder: { hands: [HANG, OVER], hips: 12 },
  crossed:  { hands: [[-84, N + 24], OVER], hips: 0 },
  roll:     { hands: [[0, N + 90], [0, N + 90]], hips: 0 },
  swing:    { hands: [[22, -296], [22, -288]], hips: 0 },
  left:     { hands: [[142, -232], [-92, N - 14]], hips: 34 },
  right:    { hands: [[-92, N - 14], [142, -232]], hips: -34 },
};

const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** `k` 0..1 through the dance. */
function at(k: number) {
  const t = Math.min(LENGTH, Math.max(0, k * LENGTH));
  let i = 0;
  while (i < MOVES.length - 2 && t >= MOVES[i + 1][0]) i++;
  const [t0, from] = MOVES[i], [t1, to] = MOVES[i + 1];
  return { t, from, to, k: smooth((t - t0) / (t1 - t0)), bounce: k <= 0 || k >= 1 ? 0 : (1 - Math.cos((t / BEAT) * Math.PI * 2)) / 2 };
}
const turning = (step: Step, t: number, hand: number): P => {
  const p = FRONT[step].hands[hand];
  if (step !== 'roll') return p;
  const a = (t - 1) * 15 + hand * Math.PI; // round and round each other
  return [p[0] + Math.cos(a) * 26 * (hand ? 1 : -1), p[1] + Math.sin(a) * 42];
};

/** 0..1 through the lap round each other. */
export function lap(k: number) { const u = Math.min(1, Math.max(0, (k - LAP) / (1 - LAP))); return u - Math.sin(u * Math.PI * 2) / 14; }

/** From the front. `lost` 0..1: how badly they know the steps. */
export function drawDancer(c: Ctx, L: Look, k: number, lost: number, clock: number) {
  const m = at(k), a = FRONT[m.from], b = FRONT[m.to], hips = (a.hips + (b.hips - a.hips) * m.k) * (1 - lost * 0.5);
  const hands = [0, 1].map((h): P => {
    const [x, y] = mix(turning(m.from, m.t, h), turning(m.to, m.t, h), m.k);
    return [x + lost * 16 * Math.sin(clock * 5 + h * 2), y + lost * 20 * Math.sin(clock * 3.7 + h)];
  }) as [P, P];
  dancer(c, L, { hands, hips, bend: 3 + m.bounce * 15, nod: 2 + m.bounce * 4 });
}

function dancer(c: Ctx, L: Look, pose: FrontPose) {
  for (const { ha } of drawFrontBody(c, L, { ...pose, across: true }, () => { frontPrint(c, L); frontTie(c, L); })) {
    c.save(); c.translate(...ha); shape(c, blob(23, 21), L.skin, 8); c.restore();
  }
}

/**
 * The last step: her hips go away from the opponent (`wind` 0..1) and then right into them (`hit` 0..1);
 * after it, hands on her hips (`proud` 0..1). `dir`: 1 = the opponent is on the right of the picture, -1 = on the left.
 */
export function drawBump(c: Ctx, L: Look, dir: number, wind: number, hit: number, proud: number, clock: number) {
  const three = (a: P, b: P, d: P, e: P) => mix(mix(mix(a, b, wind), d, hit), e, proud), start = FRONT.swing.hands[0], hip: P = [112, -268];
  const near = three(start, [40, N + 90], [178, N - 40], hip), far = three(start, [40, N + 90], hip, hip); // the arm next to them goes up, out of the way
  const between = (a: number, b: number, d: number) => { const x = a * wind + (b - a * wind) * hit; return x + (d - x) * proud; };
  dancer(c, L, { hands: dir > 0 ? [far, near] : [near, far], hips: dir * between(-46, 84, 14 * Math.sin(clock * 7)), bend: 3 + between(20, 12, 4), nod: 3 });
}

/** From the side, for whoever can't be drawn from the front. */
export function dancePose(k: number): Pose {
  const m = at(k), p = lerpPose(DANCE_POSES[m.from], DANCE_POSES[m.to], m.k);
  if (m.from === 'roll' || m.to === 'roll') { p.armF[1] += Math.sin(m.t * 15) * 24; p.armB[1] -= Math.sin(m.t * 15) * 24; }
  p.legF[0] += m.bounce * 7; p.legF[1] -= m.bounce * 14; p.legB[0] += m.bounce * 5; p.legB[1] -= m.bounce * 14;
  return p;
}

// ---------------- the phone, upright in the middle of a 1280 × 720 picture ----------------

/** Its screen: whatever happens in the arena is seen only in here. */
export const PHONE = { x: 440, y: 44, w: 400, h: 662 };

const NOTE = new Path2D('M-9 12A7 5.5 0 1 0 1 9L1 -12L12 -8L12 -15L-3 -20L-3 6Z');

/** `count` 3, 2, 1, or 0 once it's recording; `pulse` 1..0 within each. `k` 0..1: how much is recorded. */
export function drawRecording(c: Ctx, count: number, pulse: number, k: number, clock: number, color: string) {
  const { x, y, w, h } = PHONE, mid = x + w / 2, bottom = y + h;
  c.save(); c.lineCap = c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const text = (s: string, tx: number, ty: number, size: number) => {
    c.font = `900 ${size}px 'Arial Black', 'DejaVu Sans', sans-serif`;
    c.lineWidth = size * 0.16; c.strokeStyle = OUTLINE; c.strokeText(s, tx, ty); c.fillStyle = '#fff'; c.fillText(s, tx, ty);
  };
  const disc = (dx: number, dy: number, r: number, fill: string | null, line = 0, stroke = OUTLINE) => {
    c.beginPath(); c.arc(dx, dy, r, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (line) { c.lineWidth = line; c.strokeStyle = stroke; c.stroke(); }
  };

  // on the screen: how much is recorded, REC, the red button and the record going round
  const bar = (len: number, fill: string) => { c.beginPath(); c.roundRect(x + 26, y + 20, len, 7, 3.5); c.fillStyle = fill; c.fill(); };
  bar(w - 52, 'rgba(255,255,255,0.4)');
  if (k > 0) bar(Math.max(7, (w - 52) * k), '#ff3b5c');
  if (count > 0) { c.fillStyle = 'rgba(10,8,24,0.3)'; c.fillRect(x, y, w, h); text(`${count}`, mid, y + h * 0.42, 130 + 80 * pulse); }
  else {
    if (Math.sin(clock * 6) > -0.4) disc(x + 40, y + 52, 9, '#ff2b3f', 3);
    text('REC', x + 82, y + 53, 20);
  }
  disc(mid, bottom - 56, 33, null, 11); disc(mid, bottom - 56, 33, null, 5, '#fff');
  const r = count > 0 ? 24 : 13; // round = about to record, square = recording
  c.beginPath(); c.roundRect(mid - r, bottom - 56 - r, r * 2, r * 2, count > 0 ? r : 5); c.fillStyle = '#ff2b3f'; c.fill();
  c.save(); c.translate(x + w - 52, bottom - 56); c.rotate(clock * 2.4);
  disc(0, 0, 24, '#1b1b24', 4, '#fff'); disc(0, 0, 9, color);
  c.beginPath(); c.arc(0, 0, 16, 0.2, 1.3); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.restore();

  // round it: nothing but colour, with the music coming out
  const out = new Path2D(); out.rect(-1280, -720, 3840, 2160); out.roundRect(x, y, w, h, 34);
  const glow = c.createRadialGradient(mid, 360, 150, mid, 360, 720);
  glow.addColorStop(0, '#8a2f5c'); glow.addColorStop(1, '#1c0d26');
  c.fillStyle = glow; c.fill(out, 'evenodd');
  if (count === 0) for (let i = 0; i < 8; i++) {
    const u = (clock * 0.3 + i * 0.37) % 1, dir = i % 2 ? 1 : -1;
    c.save(); c.globalAlpha = Math.sin(u * Math.PI) * 0.75;
    c.translate(mid + dir * (w / 2 + 50 + ((i * 97) % 300) + u * 40), 640 - u * 480 - ((i * 53) % 90)); c.rotate(Math.sin(u * 7 + i) * 0.35); c.scale(2, 2);
    c.lineWidth = 5; c.strokeStyle = OUTLINE; c.stroke(NOTE); c.fillStyle = i % 3 ? '#fff' : color; c.fill(NOTE); c.restore();
  }
  // the phone itself
  const edge = new Path2D(); edge.roundRect(x - 5, y - 5, w + 10, h + 10, 39);
  c.lineWidth = 18; c.strokeStyle = OUTLINE; c.stroke(edge); c.lineWidth = 7; c.strokeStyle = '#4a4a5c'; c.stroke(edge);
  c.restore();
}
