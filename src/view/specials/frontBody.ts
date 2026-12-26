import type { Look } from '../../data/characters';
import { faceImage } from '../faces';
import { OUTLINE, shade } from '../rigMath';
import { poly, shape } from './phoneCloseup';

// ============================================================
//  A clothed fighter from the front, head to toe, for cutscenes:
//  the front head picture on a body with legs, arms and hands.
//  Each special poses it (warmupCloseup, beretCloseup).
//  Units: UNIT per metre, (0, 0) between the feet, y down.
// ============================================================

export const UNIT = 290, WIDTH = 860, HEIGHT = 860, FLOOR = 830; // the drawing, and where the mat is in it
export const NECK = -448, HEAD = 230; // bottom edge and size of the head picture, which brings its own shoulders
const HEM = -222;                    // bottom of the jumper
const SHOULDER: [number, number] = [108, NECK + 19]; // the arm carries on from where the picture's shoulder ends
const ARMPIT = NECK + 62;
const ARM = 107;                     // upper arm = forearm
export type Ctx = CanvasRenderingContext2D;
export type P = [number, number];

export interface FrontPose {
  hands: [P, P];  // on the left and on the right of the picture; x counts outwards from the middle
  hop?: number;   // 0 on the mat .. 1 top of a hop
  bend?: number;  // how far the knees give
  nod?: number;   // looking down
  hips?: number;  // pushed out to the right of the picture
  across?: boolean; // arms that cross the body go in front of all of it, elbows down
}

const lineOf = (d: [P, P, P]) => { const p = new Path2D(); p.moveTo(...d[0]); p.quadraticCurveTo(...d[1], ...d[2]); return p; };
export const mix = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/**
 * Clears the canvas and draws everything but the hands, which come back with their arms so the caller can draw them.
 * `hat`: drawn over the head but behind raised arms.
 */
export function drawFrontBody(ctx: Ctx, L: Look, pose: FrontPose, hat?: () => void): Arm[] {
  const o = L.outfit!, coat = o.jacket ?? L.top, { hop = 0, bend = 0, nod = 0, hips = 0 } = pose;
  const s = ctx.canvas.width / WIDTH;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.setTransform(s, 0, 0, s, (WIDTH / 2) * s, FLOOR * s);
  ctx.fillStyle = `rgba(20,16,50,${0.32 - hop * 0.14})`; // the shadow stays on the mat
  ctx.beginPath(); ctx.ellipse(0, 2, 135 - hop * 25, 15 - hop * 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -hop * 34);

  for (const side of [-1, 1]) leg(ctx, L, side, bend, hop, hips);
  ctx.translate(0, bend);
  const arms = pose.hands.map(([x, y], i) => { const side = i ? 1 : -1; return bones(side, [x * side, y], pose.across); });

  // body and arms share one outline, so the shoulders run into the sleeves
  const N = NECK, bare = o.sleeves !== 'long';
  const torso = poly([[-112, N - 8], [-108, N + 60], [-95, N + 140], [-94, HEM], [94, HEM], [95, N + 140], [108, N + 60], [112, N - 8]]);
  /** The body leans over to where the hips are; the neck stays. */
  const leaning = (draw: () => void) => { ctx.save(); const k = hips / (HEM - N); ctx.transform(1, 0, k, 1, -k * N, 0); draw(); ctx.restore(); };
  leaning(() => { ctx.lineWidth = 18; ctx.strokeStyle = OUTLINE; ctx.stroke(torso); });
  for (const a of arms) sleeve(ctx, L, coat, a, true);
  leaning(() => { ctx.fillStyle = coat; ctx.fill(torso); });
  for (const a of arms) sleeve(ctx, L, coat, a, false);
  leaning(() => { if (o.jacket) {
    ctx.fillStyle = L.top; ctx.fill(poly([[-52, N - 6], [52, N - 6], [34, N + 130], [40, HEM], [-40, HEM], [-34, N + 130]]));
    if (o.tie) { ctx.fillStyle = o.tie.color; ctx.fill(poly([[-9, N - 6], [9, N - 6], [14, N + 140], [0, N + 160], [-14, N + 140]])); }
    for (const side of [-1, 1]) {
      const edge = new Path2D(); edge.moveTo(52 * side, N - 6); edge.lineTo(34 * side, N + 130); edge.lineTo(40 * side, HEM);
      ctx.lineWidth = 7; ctx.strokeStyle = o.jacketTrim ?? shade(coat, 0.7); ctx.stroke(edge);
    }
  } else {
    ctx.fillStyle = o.trim; ctx.fillRect(-90, HEM - 13, 180, 13); // hem
  } });
  const face = faceImage(L.face?.front);
  if (face) ctx.drawImage(face, -HEAD / 2, N - HEAD + nod, HEAD, HEAD - nod);
  if (hat) leaning(hat);

  // the picture's shoulders stop square at its edges: carry their slope on, round into the sleeve
  for (const a of arms) {
    if (a.ha[1] < a.sh[1]) { sleeve(ctx, L, coat, a, false); continue; } // raised: the arm itself covers the corner
    const round = lineOf([[97 * a.side, N - 16], [129 * a.side, N - 11], [135 * a.side, N + 22]]);
    ctx.lineWidth = 8; ctx.strokeStyle = OUTLINE; ctx.stroke(round);
    round.lineTo(88 * a.side, N + 22);
    ctx.save(); ctx.clip(round); ctx.fillStyle = coat; ctx.fill(round); ctx.restore();
    ctx.stroke(lineOf([[97 * a.side, N - 16], [129 * a.side, N - 11], [135 * a.side, N + 22]]));
  }
  // from the armpit down the arms are in front of the body, with their own outline
  ctx.save();
  ctx.beginPath(); ctx.rect(-WIDTH, ARMPIT, WIDTH * 2, HEIGHT); ctx.clip();
  for (const a of arms) { sleeve(ctx, L, coat, a, true); sleeve(ctx, L, coat, a, false); }
  ctx.restore();
  // …and a forearm raised to the head goes in front of it
  for (const a of arms) if (a.ha[1] < NECK && Math.abs(a.ha[0]) < 160) {
    const fore = { ...a, sh: a.el };
    sleeve(ctx, L, coat, fore, true); sleeve(ctx, L, coat, a, false);
  }
  if (pose.across) for (const a of arms) if (a.ha[0] * a.side < 60 && a.ha[1] < HEM - 60) { sleeve(ctx, L, coat, { ...a, sh: a.el }, true); sleeve(ctx, L, coat, a, false); }
  if (!bare) for (const a of arms) cuff(ctx, o.costume?.forearms ?? (o.jacket ? L.top : o.trim), a);
  return arms;
}

function leg(ctx: Ctx, L: Look, side: number, bend: number, hop: number, hips: number) {
  const hip: P = [46 * side + hips, HEM - 6 + bend], knee: P = [(53 + bend * 0.8) * side + hips * 0.5, -122 + bend * 0.4], foot: P = [56 * side, -34];
  const line = new Path2D(); line.moveTo(...hip); line.lineTo(...knee); line.lineTo(...foot);
  const shoe = new Path2D(); shoe.ellipse(62 * side, -20 + hop * 6, 34, 17 + hop * 8, 0, 0, Math.PI * 2);
  shape(ctx, shoe, L.boots, 9);
  if (L.outfit?.shorts) return bareLeg(ctx, L, hip, knee, foot);
  ctx.lineCap = 'butt';
  ctx.lineWidth = 82; ctx.strokeStyle = OUTLINE; ctx.stroke(line);
  ctx.lineWidth = 66; ctx.strokeStyle = L.pants ?? '#333'; ctx.stroke(line);
  ctx.lineWidth = 3; ctx.strokeStyle = shade(L.pants ?? '#333', 0.72); // crease at the knee
  ctx.beginPath(); ctx.moveTo(knee[0] - 24, knee[1]); ctx.lineTo(knee[0] + 14, knee[1] + 7); ctx.stroke();
  ctx.lineCap = 'round';
}

/** Shorts to the knee, a bare shin and a white sock. */
function bareLeg(ctx: Ctx, L: Look, hip: P, knee: P, foot: P) {
  const bar = (a: P, b: P, w: number, color: string) => {
    for (const [width, c] of [[w + 16, OUTLINE], [w, color]] as const) { ctx.lineWidth = width; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  };
  ctx.lineCap = 'butt';
  bar(mix(hip, knee, 0.6), foot, 44, L.skin);
  bar(mix(knee, foot, 0.52), foot, 47, '#f4f5fa');
  bar(hip, mix(hip, knee, 0.88), 72, L.pants ?? '#333');
  const hem = mix(hip, knee, 0.88);
  ctx.lineWidth = 8; ctx.strokeStyle = OUTLINE; ctx.beginPath(); ctx.moveTo(hem[0] - 44, hem[1]); ctx.lineTo(hem[0] + 44, hem[1]); ctx.stroke();
  ctx.lineCap = 'round';
}

export interface Arm { side: number; sh: P; el: P; ha: P }

/** From the shoulder to the hand in two bones, the elbow pointing out. */
function bones(side: number, ha: P, across = false): Arm {
  const sh: P = [SHOULDER[0] * side, SHOULDER[1]];
  const dx = ha[0] - sh[0], dy = ha[1] - sh[1], len = Math.hypot(dx, dy) || 1;
  const h = Math.sqrt(Math.max(0, ARM * ARM - (len / 2) ** 2));
  let nx = -dy / len, ny = dx / len;
  if (across && ha[0] * side < sh[0] * side ? ny < 0 : nx * side < 0) { nx = -nx; ny = -ny; }
  return { side, sh, el: [sh[0] + dx / 2 + nx * h, sh[1] + dy / 2 + ny * h], ha };
}

function sleeve(ctx: Ctx, L: Look, coat: string, { sh, el, ha }: Arm, outline: boolean) {
  const line = (...pts: P[]) => { const p = new Path2D(); for (const q of pts) p.lineTo(...q); return p; };
  if (outline) { ctx.lineWidth = 62; ctx.strokeStyle = OUTLINE; ctx.stroke(line(sh, el, ha)); return; }
  ctx.lineWidth = 46; ctx.strokeStyle = coat;
  const forearms = L.outfit!.costume?.forearms;
  if (forearms) { ctx.strokeStyle = forearms; ctx.stroke(line(el, ha)); ctx.strokeStyle = coat; ctx.stroke(line(sh, el)); return; }
  if (L.outfit!.sleeves === 'long') { ctx.stroke(line(sh, el, ha)); return; }
  ctx.strokeStyle = L.skin; ctx.stroke(line(el, ha));
  ctx.strokeStyle = coat; ctx.stroke(line(sh, el));
}

function cuff(ctx: Ctx, color: string, { el, ha }: Arm) {
  const d = Math.hypot(ha[0] - el[0], ha[1] - el[1]) || 1, ux = (ha[0] - el[0]) / d, uy = (ha[1] - el[1]) / d;
  ctx.lineCap = 'butt'; ctx.lineWidth = 12; ctx.strokeStyle = color;
  ctx.beginPath(); ctx.moveTo(ha[0] - ux * 6 - uy * 23, ha[1] - uy * 6 + ux * 23); ctx.lineTo(ha[0] - ux * 6 + uy * 23, ha[1] - uy * 6 - ux * 23); ctx.stroke();
  ctx.lineCap = 'round';
}

// ---------------- hands ----------------

export function fingers(ctx: Ctx, skin: string, lines: [P, P][], w = 13) {
  for (const [width, color] of [[w + 8, OUTLINE], [w, skin]] as const) {
    ctx.lineWidth = width; ctx.strokeStyle = color;
    for (const [a, b] of lines) { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  }
}
export const blob = (rx: number, ry: number, turn = 0) => { const p = new Path2D(); p.ellipse(0, 0, rx, ry, turn, 0, Math.PI * 2); return p; };

/** Open hand. `up`: 0 hanging, fingers down .. 1 palm to the camera, fingers spread upwards. */
export function palm(ctx: Ctx, skin: string, at: P, side: number, size: number, up: number) {
  ctx.save();
  ctx.translate(...at); ctx.scale(side * size, size); ctx.rotate(Math.PI * (1 - up) * 0.92 + up * 0.35);
  // outline everything first, then the skin, so palm and fingers are one shape
  const lines = [-0.6, -0.2, 0.2, 0.6].map((a, i): [P, P] => [[Math.sin(a) * 12, -Math.cos(a) * 12], [Math.sin(a) * (i % 3 ? 52 : 46), -Math.cos(a) * (i % 3 ? 52 : 46)]]);
  lines.push([[-6, 6], [-38, -8]]);
  for (const [w, color] of [[8, OUTLINE], [0, skin]] as const) {
    ctx.lineWidth = 12 + w; ctx.strokeStyle = ctx.fillStyle = color;
    for (const [from, to] of lines) { ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...to); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, 0, 20 + w / 2, 22 + w / 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** A flat hand seen edge on, fingers up: two make a pair of palms pressed together. */
export function flatHand(ctx: Ctx, skin: string, at: P, side: number, turn = -0.12) {
  ctx.save();
  ctx.translate(...at); ctx.scale(side, 1); ctx.rotate(turn);
  const mitt = new Path2D(); mitt.roundRect(-13, -46, 29, 78, 14);
  shape(ctx, mitt, skin, 8);
  ctx.lineWidth = 3; ctx.strokeStyle = shade(skin, 0.7);
  for (const y of [-26, -11, 4]) { ctx.beginPath(); ctx.moveTo(3, y); ctx.lineTo(14, y + 3); ctx.stroke(); }
  ctx.restore();
}
