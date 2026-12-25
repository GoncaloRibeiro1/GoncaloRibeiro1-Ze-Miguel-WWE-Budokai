import type { Look } from '../../data/characters';
import { OUTLINE, shade } from '../rigMath';
import { blob, drawFrontBody, HEAD, mix, NECK, palm, type Ctx, type P } from './frontBody';
import { frontPrint } from './frontPrints';
import { shape } from './phoneCloseup';

// ============================================================
//  Tomás from the front, sad and then screaming, and his friends
//  getting the fright of their lives. The new expressions are drawn
//  over the front head pictures; his is in the units of
//  tomas-front.svg: if that file's viewBox or face changes, check here.
// ============================================================

const VIEW = { x: -14, y: -8, size: 228 };
const LID = '#dc9f7e', RED = '#e8937a', TEAR = '#8fd3ff';

const line = (c: Ctx, color: string, w: number, d: string) => { c.strokeStyle = color; c.lineWidth = w; c.stroke(new Path2D(d)); };
const fill = (c: Ctx, color: string, d: string) => { c.fillStyle = color; c.fill(new Path2D(d)); };
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The front body has both sleeves the same colour: so must the shoulders in his head picture (`c`: the picture). */
export function plainSleeve(c: Ctx, L: Look) {
  const k = c.canvas.width / VIEW.size, shirt = new Path2D('M-8 242L2 212C20 200 44 194 62 186C76 216 124 216 138 186C156 194 180 200 198 212L208 242Z');
  c.save(); c.scale(k, k); c.translate(-VIEW.x, -VIEW.y); c.lineJoin = 'round';
  c.beginPath(); c.rect(150, 180, 70, 60); c.clip();
  c.fillStyle = L.top; c.fill(shirt); c.lineWidth = 5.5; c.strokeStyle = OUTLINE; c.stroke(shirt);
  c.restore();
}

export interface Mood {
  sad: number;     // 0..1: how far his face has dropped
  scream: number;  // 0..1: how wide his mouth is open (over 0 = eyes shut, tears everywhere)
  clock: number;
}

function face(c: Ctx, L: Look, { sad, scream, clock }: Mood) {
  if (sad <= 0) return;
  c.save();
  c.translate(-HEAD / 2, NECK - HEAD); c.scale(HEAD / VIEW.size, HEAD / VIEW.size); c.translate(-VIEW.x, -VIEW.y);
  c.lineCap = c.lineJoin = 'round';
  const loud = scream > 0;

  // his own mouth and brows go
  c.globalAlpha = clamp01(sad * 3);
  fill(c, L.skin, 'M70 141C80 137 120 137 130 141C134 150 128 160 100 161C72 160 66 150 70 141Z');
  if (loud) { // red in the face
    const g = c.createRadialGradient(100, 134, 8, 100, 134, 46);
    g.addColorStop(0, 'rgba(226,60,40,0.42)'); g.addColorStop(1, 'rgba(226,60,40,0)');
    c.fillStyle = g; c.fillRect(54, 98, 92, 76);
  }
  fill(c, LID, 'M108 84C120 78 136 79 144 88L145 99L108 98Z');
  fill(c, LID, 'M72 92C80 91 88 89 92 88L93 98L70 99Z');
  const lift = loud ? -5 : 5; // the inner ends: up when he is sad, down when he is furious
  line(c, '#33231a', 6.5, `M76 ${95 + lift * 0.4}L91 ${94 - lift}M109 ${94 - lift}C120 ${90 - lift * 0.5} 132 ${91 + lift * 0.4} 142 ${94 + lift * 0.6}`);

  if (!loud) { // wet eyes and a lip that won't keep still
    const wob = Math.sin(clock * 24) * 2.2 * sad;
    fill(c, 'rgba(143,211,255,0.75)', 'M63 110C70 105 82 105 88 110C82 115.500 69 115.500 63 110ZM112 110C119 105 131 105 137 110C131 115.500 118 115.500 112 110Z');
    fill(c, '#ffffff', 'M70 109a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M119 109a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0');
    line(c, '#7a3230', 4, `M${82 + wob * 0.5} 156Q100 ${141 + wob} ${118 + wob * 0.5} 156`);
    line(c, '#c9705f', 3, `M91 ${161 + wob * 0.6}Q100 ${157 + wob} 109 ${161 + wob * 0.6}`);
    if (sad > 0.75) { // the first one rolls down
      const y = 117 + ((sad - 0.75) / 0.25) * 34;
      c.lineWidth = 3; c.strokeStyle = OUTLINE; const d = new Path2D(`M136 ${y - 9}C131 ${y - 1} 131 ${y + 6} 136 ${y + 6}C141 ${y + 6} 141 ${y - 1} 136 ${y - 9}Z`);
      c.stroke(d); c.fillStyle = TEAR; c.fill(d);
    }
    c.restore();
    return;
  }

  // eyes squeezed shut
  fill(c, RED, 'M60 101C68 96 84 96 92 101L92 117C82 120 68 120 58 117ZM108 101C116 96 132 96 141 101L142 117C132 120 118 120 108 117Z');
  line(c, '#1c100e', 5, 'M62 103L85 110L63 117M138 103L115 110L137 117');
  // rivers down his cheeks
  const run = Math.sin(clock * 20) * 1.5;
  for (const s of [-1, 1]) {
    const x = (k: number) => 100 + s * k, d = `M${x(42)} 117C${x(46)} 130 ${x(43 + run)} 145 ${x(37)} 160L${x(29)} 164C${x(34)} 148 ${x(34 - run)} 132 ${x(31)} 118Z`;
    line(c, OUTLINE, 4, d); fill(c, TEAR, d);
    line(c, '#e4f6ff', 2.5, `M${x(38)} 124Q${x(39 + run)} 140 ${x(35)} 154`);
  }
  // the mouth
  const h = 12 + 21 * scream, w = 17 + 9 * scream, top = 140, mouth = new Path2D(`M${100 - w} ${top + 4}Q100 ${top - 6} ${100 + w} ${top + 4}Q${100 + w + 2} ${top + h} 100 ${top + h}Q${100 - w - 2} ${top + h} ${100 - w} ${top + 4}Z`);
  c.lineWidth = 7; c.strokeStyle = OUTLINE; c.stroke(mouth);
  c.save(); c.clip(mouth);
  c.fillStyle = '#5a1420'; c.fillRect(60, 130, 80, 60);
  c.fillStyle = '#fff'; c.fillRect(100 - w, top - 6, w * 2, 11);
  c.beginPath(); c.ellipse(100, top + h + 2, w * 0.72, h * 0.42, 0, 0, Math.PI * 2); c.fillStyle = '#e0656d'; c.fill();
  c.restore();
  c.restore();
}

/** Tears flying off both sides of his head. */
function spray(c: Ctx, clock: number) {
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const k = (clock * 1.7 + i / 7 + (side > 0 ? 0.07 : 0)) % 1, out = 0.75 + ((i * 37) % 10) / 16;
    const x = side * (52 + 150 * k * out), y = NECK - 116 - 150 * k * out + 330 * k * k, r = 8.5 * (1 - k * 0.45);
    const turn = Math.atan2(-150 * out + 660 * k, side * 150 * out), p = new Path2D();
    p.moveTo(-r * 2.2, 0); p.quadraticCurveTo(0, -r, r, 0); p.arc(0, 0, r, 0, Math.PI * 2);
    c.save(); c.translate(x, y); c.rotate(turn);
    c.lineWidth = 6; c.strokeStyle = OUTLINE; c.stroke(p); c.fillStyle = TEAR; c.fill(p);
    c.restore();
  }
}

/** All of him: arms hanging while he takes it in, then stamping and beating the air with his fists. */
export function drawSoreLoser(c: Ctx, L: Look, m: Mood) {
  const beat = m.clock * 17, wild = m.scream > 0 ? 1 : 0, shrug = Math.sin(m.clock * 5) * 3 * m.sad;
  const hands = [0, 1].map((h): P => {
    const down: P = [128, NECK + 226 - shrug], up = (Math.sin(beat + h * Math.PI) + 1) / 2;
    return wild ? [178 - 14 * up, NECK + 96 - 150 * up] : down;
  }) as [P, P];
  const stamp = wild * Math.abs(Math.sin(beat / 2));
  const arms = drawFrontBody(c, L, { hands, hop: stamp * 0.7, bend: wild * 14 * (1 - stamp) + 6 * m.sad * (1 - wild) }, () => { frontPrint(c, L); face(c, L, m); });
  for (const { ha } of arms) fist(c, L.skin, ha);
  if (wild) spray(c, m.clock);
}

function fist(c: Ctx, skin: string, at: P) {
  c.save(); c.translate(...at);
  shape(c, blob(24, 22), skin, 8);
  c.lineWidth = 3; c.strokeStyle = shade(skin, 0.68);
  for (const x of [-9, 0, 9]) { c.beginPath(); c.moveTo(x, -3); c.lineTo(x, 11); c.stroke(); }
  c.restore();
}

/** `cheer` 0..1: arms up, he has just won. `fright` 0..1: hands up, and a hop. */
export function drawFriend(c: Ctx, L: Look, cheer: number, fright: number, clock: number) {
  const bounce = Math.sin(clock * 12), rest: P = [124, NECK + 224], won: P = [120, NECK - 150 + 14 * bounce], scared: P = [168 + 3 * Math.sin(clock * 50), NECK - 22];
  const hand = mix(mix(rest, won, cheer), scared, fright);
  const arms = drawFrontBody(c, L, { hands: [hand, hand], bend: 8 * cheer * (1 - fright) * (1 + bounce) }, () => frontPrint(c, L));
  for (const { side, ha } of arms) palm(c, L.skin, ha, side, 0.95, Math.max(cheer, fright));
}

/** Where the eyes and the mouth are in a front head picture: 0..1 across and down. No eyes = behind sunglasses. */
export interface Features { eyes?: [P, P]; mouth: P }

/** Draws the fright over a front head picture `size` pixels wide: eyes like plates and a mouth like an O. */
export function drawFright(c: Ctx, size: number, { eyes, mouth }: Features) {
  c.save(); c.scale(size, size); c.lineJoin = 'round';
  const oval = (x: number, y: number, rx: number, ry: number, color: string, edge = 0.016) => {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (edge) { c.lineWidth = edge * 2; c.strokeStyle = OUTLINE; c.stroke(); }
    c.fillStyle = color; c.fill();
  };
  for (const [x, y] of eyes ?? []) { oval(x, y, 0.066, 0.074, '#ffffff', 0.011); oval(x, y, 0.017, 0.019, '#120a08', 0); }
  const [mx, my] = mouth;
  oval(mx, my, 0.115, 0.082, '#4a1018', 0.012);
  c.save(); c.beginPath(); c.ellipse(mx, my, 0.115, 0.082, 0, 0, Math.PI * 2); c.clip();
  oval(mx, my + 0.08, 0.075, 0.045, '#d9606a', 0);
  c.restore();
  c.restore();
}
