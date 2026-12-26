import type { Look } from '../../data/characters';
import { unit } from '../bodyShapes';
import { drawFighter, PHOTO_POSES } from '../rig';
import { add, mul, OUTLINE, shade, v, type Joints } from '../rigMath';
import { blob, drawFrontBody, HEIGHT, mix, NECK, palm, WIDTH, type Ctx, type P } from './frontBody';
import { frontPrint, frontTie } from './frontPrints';
import { shape } from './phoneCloseup';

// ============================================================
//  Everything Márcia needs to take a picture: her phone (from the
//  side, from behind the screen, and in her hands seen from above),
//  whoever is posing (from the front), the picture, the flash that
//  blows up, and what it does to them.
// ============================================================

const DARK = '#23232c', CASE = '#e8743a';
/** 0..1, the same for the same number. */
const luck = (n: number) => { const x = Math.sin(n * 91.7 + 4.3) * 24634.6345; return x - Math.floor(x); };
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const box = (x: number, y: number, w: number, h: number, r: number) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };

/** The phone in her far hand, edge on (rig units, facing right). `up`: 0 tilted back to read it .. 1 upright, pointing at someone. */
export function drawSidePhone(ctx: Ctx, j: Joints, L: Look, up: number) {
  const back = unit(j.hip, j.shoulder), fwd = v(-back.y, back.x), hand = add(j.handB, mul(fwd, 7 * L.bulk * 0.86));
  ctx.save();
  ctx.translate(hand.x + 5, hand.y - 4); ctx.rotate(0.95 * (1 - up));
  shape(ctx, box(-2.5, -20, 6, 27, 2), CASE, 4);
  ctx.fillStyle = '#bfe9ff'; ctx.fillRect(-2.5, -18, 1.8, 23); // the lit screen, on her side
  ctx.fillStyle = L.skin; ctx.beginPath(); ctx.ellipse(-1.5, 2, 4.5, 3, 0, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = OUTLINE; ctx.stroke(); ctx.fill(); // thumb
  ctx.restore();
}

// ---------------- posing ----------------

export interface Posing {
  /** 0: what does she want? 1, 2, 3: hands on the hips, muscles, V for victory. In between: on the way from one to the next. */
  step: number;
  /** 0..1: arms getting tired of it. */
  tired: number;
  clock: number;
}

const HIP: P = [102, -262];
const HANDS: [P, P][] = [[[126, -214], [172, -330]], [HIP, HIP], [[150, NECK - 66], [150, NECK - 66]], [HIP, [156, NECK - 78]]];

/** Only everyday clothes can be drawn from the front: the others pose from the side. */
export const canPose = (L: Look) => !!L.outfit && !!L.face?.front;

/** The opponent, from the front. */
export function drawPosing(c: Ctx, L: Look, { step, tired, clock }: Posing) {
  const from = Math.min(HANDS.length - 1, Math.floor(step)), to = Math.min(HANDS.length - 1, from + 1), k = smooth(step - from);
  const shake = Math.sin(clock * 47) * 5 * tired;
  const hands = [0, 1].map((i): P => { const [x, y] = mix(HANDS[from][i], HANDS[to][i], k); return [x + (i ? shake : -shake), y + shake * 0.6]; }) as [P, P];
  const arms = drawFrontBody(c, L, { hands, bend: 3 + 3 * Math.sin(clock * 3), nod: step < 0.5 ? 2 + 3 * Math.sin(clock * 2.3) : 0 }, () => { frontPrint(c, L); frontTie(c, L); });
  arms.forEach(({ side, ha }, i) => {
    if (step > 2.5 && i === 1) vSign(c, L.skin, ha);
    else if (step > 0.5) { c.save(); c.translate(...ha); shape(c, blob(24, 22), L.skin, 8); c.restore(); }
    else palm(c, L.skin, ha, side, 0.95, i ? 0.9 : 0);
  });
  if (tired > 0.35) for (const [x, delay] of [[-84, 0], [90, 0.5]]) { // sweat
    const u = (clock * 1.1 + delay) % 1, y = NECK - 150 + u * 80, p = new Path2D(`M0 -15C-10 0 -9 11 0 11C9 11 10 0 0 -15Z`);
    c.save(); c.translate(x, y); c.globalAlpha = 1 - u * u; shape(c, p, '#8fd3ff', 6); c.restore();
  }
}

function vSign(c: Ctx, skin: string, at: P) {
  c.save(); c.translate(...at); c.rotate(0.08);
  for (const [w, color] of [[23, OUTLINE], [15, skin]] as const) {
    c.lineWidth = w; c.strokeStyle = color;
    for (const x of [-19, 19]) { c.beginPath(); c.moveTo(x * 0.4, -8); c.lineTo(x, -62); c.stroke(); }
  }
  shape(c, blob(23, 23), skin, 8);
  c.fillStyle = skin; c.fillRect(-13, -22, 25, 12); // the fingers run into the hand
  c.lineWidth = 3; c.strokeStyle = shade(skin, 0.68); c.beginPath(); c.moveTo(-12, 2); c.quadraticCurveTo(0, 8, 13, 0); c.stroke();
  c.restore();
}

// ---------------- the picture ----------------

export const PHOTO_W = 512, PHOTO_H = 1000;

/** How it came out: the edge of the picture cuts them in half. `aura`: a colour for behind them. */
export function takePicture(photo: HTMLCanvasElement, L: Look, aura: number) {
  const them = document.createElement('canvas'), own = canPose(L);
  them.width = own ? WIDTH : 768; them.height = own ? HEIGHT : 768;
  const t = them.getContext('2d')!;
  if (own) drawPosing(t, L, { step: 0.35, tired: 0, clock: 0.4 });
  else drawFighter(t, PHOTO_POSES.huh, { ...L, height: 1 }, -1);

  const c = photo.getContext('2d')!, hue = `#${aura.toString(16).padStart(6, '0')}`, ground = PHOTO_H * 0.74;
  const g = c.createLinearGradient(0, 0, 0, ground);
  g.addColorStop(0, shade(hue, 0.7)); g.addColorStop(1, '#fff1cf');
  c.fillStyle = g; c.fillRect(0, 0, PHOTO_W, PHOTO_H);
  for (let i = 0; i < 22; i++) { // lights, out of focus
    c.beginPath(); c.arc(luck(i) * PHOTO_W, luck(i + 40) * ground, 14 + luck(i + 80) * 32, 0, Math.PI * 2);
    c.fillStyle = `rgba(255,255,255,${0.08 + luck(i + 120) * 0.16})`; c.fill();
  }
  c.fillStyle = '#cfd3ea'; c.fillRect(0, ground, PHOTO_W, PHOTO_H - ground);
  const k = own ? 1.12 : 1.2, feet = own ? 830 : 738; // where the floor is in `them`
  c.drawImage(them, PHOTO_W * 0.97 - (them.width / 2) * k, PHOTO_H * 0.87 - feet * k, them.width * k, them.height * k);
}

// ---------------- the phone, over the whole picture (1280 × 720, of which the black bars leave 80..640) ----------------

/** What she sees while taking it: the arena through the screen, and dimmed round the phone. `sharp` 0..1: in focus. `press` 0..1: the button. */
export function drawPhoneFinder(c: Ctx, sharp: number, press: number, clock: number) {
  const x = 472, y = 98, w = 336, h = 524, round = new Path2D();
  round.rect(0, 0, 1280, 720); round.roundRect(x, y, w, h, 26);
  c.fillStyle = 'rgba(12,10,24,0.62)'; c.fill(round, 'evenodd');
  const rim = new Path2D(); rim.roundRect(x - 15, y - 15, w + 30, h + 30, 40); rim.roundRect(x, y, w, h, 26);
  c.lineWidth = 9; c.strokeStyle = OUTLINE; c.stroke(rim); c.fillStyle = DARK; c.fill(rim, 'evenodd');
  c.fillStyle = DARK; c.fill(box(640 - 38, y + 8, 76, 15, 8));
  c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2; // thirds
  for (const k of [1 / 3, 2 / 3]) { c.beginPath(); c.moveTo(x + w * k, y); c.lineTo(x + w * k, y + h); c.moveTo(x, y + h * k); c.lineTo(x + w, y + h * k); c.stroke(); }
  const r = 50 + (1 - sharp) * (22 + 16 * Math.sin(clock * 9)); // hunting
  c.strokeStyle = sharp > 0.95 ? '#5dff7a' : '#ffd84a'; c.lineWidth = 5; c.strokeRect(640 - r, 215 - r, r * 2, r * 2);
  c.beginPath(); c.arc(640, y + h - 46, 31, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke();
  c.beginPath(); c.arc(640, y + h - 46, 24 - 7 * press, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
}

/** Her own hands holding it, looking down at them. `rise` 0..1: coming into view. */
export function drawPhoneInHands(c: Ctx, L: Look, photo: HTMLCanvasElement, rise: number, clock: number) {
  const w = 264, h = 516, x = -w / 2, y = -h / 2;
  c.save();
  c.translate(640 + Math.sin(clock * 1.3) * 5, 362 + 620 * (1 - rise) + Math.sin(clock * 1.9) * 4); c.rotate(-0.04 + Math.sin(clock * 1.1) * 0.012);
  c.lineCap = c.lineJoin = 'round';
  for (const s of [-1, 1]) { // forearms from below, and the fingers round the back of it
    const arm = new Path2D(); arm.moveTo(s * 330, 480); arm.quadraticCurveTo(s * 265, 260, s * 168, 130);
    c.lineWidth = 104; c.strokeStyle = OUTLINE; c.stroke(arm); c.lineWidth = 86; c.strokeStyle = L.skin; c.stroke(arm);
    const back = new Path2D(); back.ellipse(s * 152, 112, 54, 78, -s * 0.35, 0, Math.PI * 2); shape(c, back, L.skin, 18);
    for (let i = 0; i < 4; i++) { const f = new Path2D(); f.ellipse(s * 138, -4 + i * 37 - 44, 27, 17, s * 0.16, 0, Math.PI * 2); shape(c, f, shade(L.skin, 0.93), 14); }
  }
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill(box(x + 8, y + 16, w, h, 36));
  shape(c, box(x, y, w, h, 36), CASE, 14);
  c.fillStyle = DARK; c.fill(box(x + 7, y + 7, w - 14, h - 14, 30));
  const sx = x + 13, sy = y + 13, sw = w - 26, sh = h - 26;
  c.save(); c.clip(box(sx, sy, sw, sh, 24));
  c.drawImage(photo, sx, sy, sw, sh);
  c.fillStyle = 'rgba(255,255,255,0.13)'; c.beginPath(); c.moveTo(sx + sw * 0.55, sy); c.lineTo(sx + sw, sy); c.lineTo(sx + sw, sy + 130); c.closePath(); c.fill(); // a reflection
  c.restore();
  c.fillStyle = DARK; c.fill(box(-32, y + 21, 64, 13, 7));
  for (const s of [-1, 1]) { // thumbs, over the front
    const from: P = [s * 158, 142], to: P = [s * 106, 58], bend: P = [s * 128, 80];
    const t = new Path2D(); t.moveTo(...from); t.quadraticCurveTo(...bend, ...to);
    c.lineWidth = 50; c.strokeStyle = OUTLINE; c.stroke(t); c.lineWidth = 36; c.strokeStyle = L.skin; c.stroke(t);
    c.beginPath(); c.arc(...from, 30, 0, Math.PI * 2); c.fillStyle = L.skin; c.fill(); // …running into the hand
    c.save(); c.translate(...to); c.rotate(Math.atan2(to[1] - bend[1], to[0] - bend[0])); c.beginPath(); c.ellipse(4, 0, 11, 9, 0, 0, Math.PI * 2); c.fillStyle = '#f6c9b4'; c.fill(); c.lineWidth = 2; c.strokeStyle = shade(L.skin, 0.7); c.stroke(); c.restore(); // nail
  }
  c.restore();
}

// ---------------- the last flash ----------------

/** The flash at (x, y) on the screen. `grow` 0..1: until it blows up. `gone` 0..1: the white that's left afterwards. */
export function drawFlash(c: Ctx, x: number, y: number, grow: number, gone: number, clock: number) {
  if (gone > 0) { c.fillStyle = `rgba(255,255,255,${(1 - gone) ** 1.5})`; c.fillRect(0, 0, 1280, 720); return; }
  c.fillStyle = `rgba(10,8,26,${0.62 * smooth(grow * 2.5)})`; c.fillRect(0, 0, 1280, 720); // everything else goes dark
  const beat = 1 + 0.16 * Math.sin(clock * (22 + 30 * grow)), r = (26 + 210 * grow ** 2 + 900 * clamp01((grow - 0.86) / 0.14) ** 2) * beat;
  c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter';
  const beam = c.createRadialGradient(0, 0, 0, 0, 0, r * 3.2);
  beam.addColorStop(0, `rgba(255,238,170,${0.3 + 0.5 * grow})`); beam.addColorStop(1, 'rgba(255,238,170,0)');
  c.fillStyle = beam;
  for (let i = 0; i < 14; i++) { // rays
    const a = (i / 14) * Math.PI * 2 + clock * (i % 2 ? 0.7 : -0.5), out = r * (1.7 + 1.5 * luck(i + 3)), wide = 0.05 + 0.05 * luck(i + 30);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - wide) * out, Math.sin(a - wide) * out); c.lineTo(Math.cos(a + wide) * out, Math.sin(a + wide) * out); c.fill();
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.5);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, 'rgba(255,255,255,0.95)'); g.addColorStop(0.7, 'rgba(255,240,180,0.45)'); g.addColorStop(1, 'rgba(255,220,120,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 1.5, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** Smudges of soot and ash over a body already drawn (`k` 0..1): in patches, the face and the clothes still show. */
export function drawSoot(ctx: Ctx, k: number) {
  if (k <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = `rgba(70,66,74,${0.2 * k})`; ctx.fillRect(-256, -256, 768, 768);
  for (let i = 0; i < 64; i++) {
    ctx.beginPath(); ctx.ellipse(40 + luck(i + 11) * 176, 20 + luck(i + 61) * 226, 4 + luck(i + 111) * 9, 2.5 + luck(i + 161) * 5, luck(i + 211) * 3, 0, Math.PI * 2);
    ctx.fillStyle = i % 4 ? `rgba(38,34,42,${0.55 * k})` : `rgba(168,162,164,${0.5 * k})`; ctx.fill();
  }
  ctx.restore();
}

/** Stars going round their head (`k` 0..1), the far ones behind it. */
export function drawStars(ctx: Ctx, j: Joints, L: Look, k: number, clock: number) {
  if (k < 0.35) return;
  const a = (j.headAngle * Math.PI) / 180, up = 36 * (L.face?.size ?? 1), x = j.shoulder.x + Math.sin(a) * up, y = j.shoulder.y - Math.cos(a) * up - 24;
  for (let i = 0; i < 5; i++) {
    const turn = clock * 4.2 + (i / 5) * Math.PI * 2, near = Math.sin(turn), r = (7 + 2 * near) * k, star = new Path2D();
    for (let p = 0; p < 10; p++) { const b = (p * Math.PI) / 5 + clock * 2, q = p % 2 ? r * 0.45 : r; star.lineTo(Math.sin(b) * q, -Math.cos(b) * q); }
    star.closePath();
    ctx.save(); ctx.translate(x + Math.cos(turn) * 37, y + near * 9);
    if (near < 0) { ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#ffd84a'; ctx.fill(star); ctx.lineWidth = 4; ctx.strokeStyle = OUTLINE; ctx.stroke(star); }
    else shape(ctx, star, '#ffd84a', 4);
    ctx.restore();
  }
}
