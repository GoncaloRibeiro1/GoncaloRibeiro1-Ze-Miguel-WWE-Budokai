import { swapChannels, type Look, type Outfit } from '../data/characters';
import { blob, ink, lines, type Ctx, type Frame } from './bodyShapes';
import { shade } from './rigMath';

// ============================================================
//  What's printed on a jumper or shirt. A new print = a new entry
//  here plus its name in `Outfit.print`. The body clips it to shape.
//  Torso frame: u = up from the hip (0..64), f = towards the front
//  (about -20..20, the middle of the chest is at 5).
//  Sleeve frame: along the bone 0..1, across about -10..10.
// ============================================================

interface Print {
  torso(ctx: Ctx, T: Frame, L: Look): void;
  sleeve(ctx: Ctx, fr: Frame, L: Look, light: number): void;
}

const MID = 5;
const SNOW = '#f3f0e9';

function fill(ctx: Ctx, fr: Frame, color: string, ...pts: [number, number][]) {
  ctx.beginPath();
  for (const [u, f] of pts) { const p = fr(u, f); ctx.lineTo(p.x, p.y); }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
const band = (ctx: Ctx, fr: Frame, color: string, u0: number, u1: number, f0 = -40, f1 = 40) => fill(ctx, fr, color, [u0, f0], [u1, f0], [u1, f1], [u0, f1]);
function spot(ctx: Ctx, fr: Frame, color: string, u: number, f: number, r: number) {
  const p = fr(u, f); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
}
/** Draw something around a point of the body, readable even when the fighter is mirrored. */
function readable(ctx: Ctx, T: Frame, u: number, f: number, draw: () => void) {
  const p = T(u, f), q = T(u, f + 1), mirrored = ctx.getTransform().a < 0;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x)); if (mirrored) ctx.scale(-1, 1);
  draw();
  ctx.restore();
}
/** Text across the chest (or across a leg). */
export function word(ctx: Ctx, T: Frame, color: string, text: string, u: number, f: number, size: number, edge?: string) {
  readable(ctx, T, u, f, () => {
    ctx.font = `900 ${size}px Impact, 'Arial Black', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2.2; ctx.strokeText(text, 0, 0); }
    ctx.fillStyle = color; ctx.fillText(text, 0, 0);
  });
}
/** Lewis Hamilton's slanted 44, `h` high, centred on the point. */
export function fortyFour(ctx: Ctx, T: Frame, color: string, u: number, f: number, h: number) {
  readable(ctx, T, u, f, () => {
    ctx.strokeStyle = color; ctx.lineWidth = h * 0.22; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    for (const x of [-1.12, 0.04]) {
      ctx.beginPath();
      for (const [i, [a, b]] of [[0.6, 0], [0.04, 0.68], [1.02, 0.68], [0.82, 0.25], [0.74, 1.02]].entries()) {
        if (i === 0 || i === 3) ctx.moveTo((x + a) * h, (b - 0.5) * h); else ctx.lineTo((x + a) * h, (b - 0.5) * h);
      }
      ctx.stroke();
    }
    ctx.lineJoin = 'round';
  });
}

function tree(ctx: Ctx, T: Frame, u: number, f: number) {
  fill(ctx, T, '#1f8a5c', [u, f - 5], [u + 6, f - 1.8], [u + 5.5, f - 3.5], [u + 12, f], [u + 5.5, f + 3.5], [u + 6, f + 1.8], [u, f + 5]);
  fill(ctx, T, '#ffffff', [u, f - 5], [u + 1.8, f - 4], [u + 1, f], [u + 1.8, f + 4], [u, f + 5]);
  spot(ctx, T, '#e0252f', u + 3.5, f - 1, 1.2); spot(ctx, T, '#e0252f', u + 7, f + 0.8, 1.1);
  spot(ctx, T, '#e8cf7a', u + 12.5, f, 1.7);
}
function santa(ctx: Ctx, T: Frame, u: number, f: number) {
  spot(ctx, T, '#ffffff', u - 1.5, f, 4.4);
  spot(ctx, T, '#eab48a', u + 0.8, f, 2.8);
  fill(ctx, T, '#dc2430', [u + 2, f - 4], [u + 7, f + 1], [u + 2, f + 4]);
  spot(ctx, T, '#ffffff', u + 6.8, f + 1.4, 1.4);
  spot(ctx, T, '#dc2430', u + 0.2, f, 0.9);
}
function gift(ctx: Ctx, T: Frame, u: number, f: number) {
  band(ctx, T, '#1f8a5c', u, u + 6, f - 3.2, f + 3.2);
  lines(ctx, T, '#f2ead0', 1.2, [[u, f], [u + 7.5, f]], [[u + 3, f - 3.2], [u + 3, f + 3.2]]);
}
/** Amarante FC's crest: striped shield under a golden crown, its middle at (u, f). `edge` = a white outline, for a dark shirt. */
function amaranteCrest(ctx: Ctx, T: Frame, u: number, f: number, edge = false) {
  if (edge) fill(ctx, T, '#ffffff', [u + 8, f - 5.8], [u + 8, f + 5.8], [u - 1.5, f + 5.2], [u - 8.2, f], [u - 1.5, f - 5.2]);
  fill(ctx, T, '#17171f', [u + 7, f - 4.6], [u + 7, f + 4.6], [u - 1, f + 4], [u - 6.5, f], [u - 1, f - 4]);
  for (const x of [-1.9, 1.9]) lines(ctx, T, '#ffffff', 1.5, [[u + 5.5, f + x], [u - 1.5, f + x * 0.8]]);
  fill(ctx, T, '#e0b13a', [u + 7.5, f - 4.6], [u + 11.5, f - 5], [u + 9.7, f - 2.4], [u + 12, f], [u + 9.7, f + 2.4], [u + 11.5, f + 5], [u + 7.5, f + 4.6]);
}
function snowflake(ctx: Ctx, T: Frame, color: string, u: number, f: number) {
  lines(ctx, T, color, 1.4, [[u - 4, f], [u + 4, f]], [[u - 2.5, f - 3.5], [u + 2.5, f + 3.5]], [[u - 2.5, f + 3.5], [u + 2.5, f - 3.5]]);
}

/** "merry" in joined-up handwriting, one stroke per letter, about 34 wide around 0, 0. Drawn, so it doesn't depend on installed fonts. */
const MERRY = new Path2D('M-16 4C-15 -1 -14 -4 -13 -4C-11.500 -4 -13 1 -13 4C-12 -1 -10.500 -4 -9.500 -4C-8 -4 -9.500 1 -9.500 4C-8.500 -1 -7 -4 -6 -4C-4.500 -4 -6.500 4 -4.500 4'
  + 'C-2 3.500 1.500 0 0.500 -3C-0.500 -5 -3.500 -2 -2.800 1.500C-2 5 2 4 4 -3C5 -1 6 -2.500 7.500 -2.500C6.500 0 5.500 4 7.500 4C9 4 10 0 10.500 -3C11.500 -1 12.500 -2.500 14 -2.500C13 0 12 4 13.500 4C15 4 15.500 -1 16.500 -4C15.500 0 15.500 3.500 17 3.500C19 3.500 20 -1 20.800 -4C20 2 18.500 10 15.500 10C12.500 10 15 5 22 2.500');

/** Four petals around a point. `k` = how long one rig unit is along this frame (1 on the torso, 1 / bone length on a sleeve). */
function flower(ctx: Ctx, fr: Frame, color: string, u: number, f: number, k: number) {
  for (const [du, df] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) spot(ctx, fr, color, u + du * k, f + df, 1.15);
}

/** A necktie down the middle of the chest, curving over the belly. */
export function drawTie(ctx: Ctx, T: Frame, tie: NonNullable<Outfit['tie']>, belly: number) {
  // the lower it hangs, the more the belly pushes it forward
  const on: Frame = (u, f) => T(u, MID + f + belly * 0.45 * Math.sin(Math.max(0, Math.min(1, (56 - u) / 50)) * Math.PI * 0.6));
  const shape = blob(on, [[60, -2.6], [60, 2.6], [54, 2], [40, 3.2], [22, 4.4], [13, 4.6], [6, 0], [13, -4.6], [22, -4.4], [40, -3.2], [54, -2]]);
  ink(ctx, [[shape, tie.color]]);
  ctx.save(); ctx.clip(shape);
  if (tie.pattern === 'stripes') for (let u = 6; u < 60; u += 6) lines(ctx, on, tie.marks, 1.8, [[u, -6], [u + 6, 6]]);
  else for (let u = 9, k = 0; u < 58; u += 4, k++) for (const f of k % 2 ? [-2.4, 2.4] : [0]) spot(ctx, on, tie.marks, u, f, 0.75);
  ctx.restore();
}

/** The two hanging ends of a football scarf (the part around the neck belongs to the head picture). */
export function drawScarf(ctx: Ctx, T: Frame, scarf: NonNullable<Outfit['scarf']>) {
  for (const [f, end] of [[MID + 9, 20], [MID - 7, 12]]) {
    const shape = blob(T, [[64, f - 4], [64, f + 4], [40, f + 5], [end, f + 5], [end, f - 5], [40, f - 5]]);
    ink(ctx, [[shape, scarf.color]]);
    ctx.save(); ctx.clip(shape);
    for (let u = end + 5; u < 60; u += 11) band(ctx, T, scarf.marks, u, u + 4);
    ctx.restore();
    lines(ctx, T, scarf.marks, 1.4, ...[-4, -1.5, 1, 3.5].map((x): [number, number][] => [[end, f + x], [end - 4, f + x]])); // fringe
  }
}

/** A dragon curled up on itself, about 12 wide and 24 high around 0, 0: body, then horns, claws and spikes. */
const DRAGON = new Path2D('M3 -9C-3 -12 -7 -7 -3 -4C1 -1 6 -1 5 4C4 9 -5 7 -4 2');
const DRAGON_BITS = new Path2D('M3 -9L6 -12M3 -9L7 -8M-6 -8L-8 -10M-6 -5L-9 -4M-2 -3L-4 0M3 -2L6 -4M6 2L9 1M5 6L8 9M0 8L0 11M-4 6L-7 8M-4 2L-1 1');

/** The stripes of the pirate's jumper, from the hem up: height, thickness, colour. */
export const PIRATE_STRIPES = [[0, 1.4, '#e8e6ea'], [3.4, 2.2, '#27304f'], [6.8, 1.6, '#b8323c']] as const;

export const PRINTS: Record<NonNullable<Outfit['print']>, Print> = {
  /** Ninja suit: a bib in the sash's colour, with a black dragon. */
  ninja: {
    torso(ctx, T, L) {
      const bib = blob(T, [[70, -14], [54, -13], [36, -7], [25, 2], [24, 10], [32, 17], [46, 24], [70, 24]]), color = L.outfit!.sash ?? L.outfit!.trim;
      ctx.lineWidth = 3; ctx.strokeStyle = shade(color, 0.6); ctx.stroke(bib); ctx.fillStyle = color; ctx.fill(bib);
      lines(ctx, T, shade(color, 0.78), 1.6, [[56, -7], [42, -3]], [[36, 15], [30, 10]]);
      readable(ctx, T, 41, MID + 3, () => {
        ctx.strokeStyle = '#1b1a20'; ctx.lineCap = 'round';
        ctx.lineWidth = 3.4; ctx.stroke(DRAGON); ctx.lineWidth = 1.3; ctx.stroke(DRAGON_BITS);
      });
    },
    sleeve() {},
  },
  /** Pirate: thin stripes in four colours. */
  pirate: {
    torso(ctx, T, L) {
      for (let u = -10; u < 60; u += 10) for (const [du, h, c] of PIRATE_STRIPES) band(ctx, T, c, u + du, u + du + h);
      lines(ctx, T, L.outfit!.trim, 5, [[57, 16], [62, 6], [64, -8]]);
    },
    sleeve() {},
  },
  /** Football shirt: wide middle stripe and a round crest. */
  stripes: {
    torso(ctx, T, L) {
      band(ctx, T, L.outfit!.trim, -20, 70, MID - 5, MID + 5);
      spot(ctx, T, '#ffffff', 44, MID + 8.5, 3.8); spot(ctx, T, shade(L.top, 0.8), 44, MID + 8.5, 3); spot(ctx, T, '#d8323a', 45, MID + 8.5, 1.5);
    },
    sleeve() {},
  },
  /** Football shirt: horizontal stripes all the way down, sleeves too. */
  hoops: {
    torso(ctx, T, L) { for (const u of [-10, 9, 28, 47]) band(ctx, T, L.outfit!.trim, u, u + 9.5); },
    sleeve(ctx, fr, L, light) { for (const a of [-0.1, 0.4]) band(ctx, fr, shade(L.outfit!.trim, light), a, a + 0.25); },
  },
  /** Knitted jumper: rows of diamonds in the trim colour, with a thin line crossing between them. */
  diamonds: {
    torso(ctx, T, L) {
      const c = L.outfit!.trim;
      for (const u of [9, 29, 49]) for (const f of [MID - 26, MID - 13, MID, MID + 13]) {
        fill(ctx, T, c, [u - 8.5, f], [u, f - 5], [u + 8.5, f], [u, f + 5]);
        lines(ctx, T, shade(c, 1.35), 1, [[u - 10, f + 6.5], [u + 10, f - 6.5]], [[u - 10, f - 6.5], [u + 10, f + 6.5]]);
      }
    },
    sleeve(ctx, fr, L, light) {
      const c = shade(L.outfit!.trim, light);
      for (const a of [0.2, 0.62]) fill(ctx, fr, c, [a - 0.17, 0], [a, -5], [a + 0.17, 0], [a, 5]);
    },
  },
  /** Blouse: little black dashes swirling all over, and black buttons down the front. */
  dashes: {
    torso(ctx, T) {
      for (let u = -7, k = 0; u < 66; u += 5.4, k++) for (let f = -26 + (k % 2) * 3.6; f < 32; f += 7.2) {
        if (Math.abs(f - MID - 6) < 3.4) continue; // room for the buttons
        const a = 0.9 * Math.sin(u / 14 + f / 12), du = Math.sin(a) * 1.5, df = Math.cos(a) * 1.5;
        lines(ctx, T, '#23222e', 1.5, [[u - du, f - df], [u + du, f + df]]);
      }
      for (const u of [4, 15, 26, 37, 48]) spot(ctx, T, '#17161f', u, MID + 6, 2.2);
    },
    sleeve(ctx, fr, _L, light) {
      for (let k = 0; k < 11; k++) for (let o = -11 + (k % 2) * 3.6; o < 13; o += 7.2) {
        const u = -0.2 + k * 0.12;
        lines(ctx, fr, shade('#23222e', light), 1.5, [[u, o - 1.4], [u + 0.03, o + 1.4]]);
      }
    },
  },
  /** Lace: little flowers and dots, on the shoulders and sleeves only. */
  lace: {
    torso(ctx, T, L) {
      const c = L.outfit!.trim;
      for (const f of [-15, -7, 1, 9, 17]) { flower(ctx, T, c, 55, f, 1); spot(ctx, T, c, 49.5, f + 4, 0.9); }
      lines(ctx, T, c, 1.2, [[46, -30], [46, 30]]);
    },
    sleeve(ctx, fr, L, light) {
      const c = shade(L.outfit!.trim, light);
      for (const [a, o] of [[0, -4], [0.02, 5], [0.24, 0], [0.26, 9], [0.26, -9], [0.46, -5], [0.46, 5]]) flower(ctx, fr, c, a, o, 1 / 31);
    },
  },
  /** Jumper with white spots, like falling snow. */
  snow: {
    torso(ctx, T) {
      for (let u = -2, k = 0; u < 62; u += 9, k++) for (let f = -26 + (k % 2) * 6; f < 34; f += 12) spot(ctx, T, SNOW, u, f, k % 3 ? 1.9 : 2.6);
    },
    sleeve(ctx, fr, _L, light) {
      for (const [a, o, r] of [[0.02, 5, 2.3], [0.16, -4, 1.8], [0.36, 3, 2.3], [0.54, -5, 1.8], [0.7, 3, 2]]) spot(ctx, fr, shade(SNOW, light), a, o, r);
    },
  },
  /** Blouse with a white ruffle and small buttons all the way down the front. */
  ruffle: {
    torso(ctx, T) {
      for (let u = -4, k = 0; u < 66; u += 7, k++) spot(ctx, T, '#8f8682', u, MID - 2.6 - (k % 2), 5.2); // thin edge of the frills
      for (let u = -4, k = 0; u < 66; u += 7, k++) spot(ctx, T, SNOW, u, MID - 2.6 - (k % 2), 4.3);
      band(ctx, T, SNOW, -12, 68, MID - 2, MID + 6);
      for (let u = -4; u < 66; u += 7) lines(ctx, T, '#c9c4c0', 1.1, [[u, MID - 4.5], [u + 0.6, MID + 0.5]]);
      lines(ctx, T, '#8f8682', 1, [[-12, MID + 6], [68, MID + 6]]);
      lines(ctx, T, '#c9c4c0', 1.1, [[-10, MID + 2], [66, MID + 2]]);
      for (const u of [8, 22, 36, 50]) spot(ctx, T, '#b3aca8', u, MID + 4.2, 1.1);
    },
    sleeve() {},
  },
  /** University sweatshirt: AEFEUP in outlined letters, small logo on the chest. */
  aefeup: {
    torso(ctx, T, L) {
      word(ctx, T, L.top, 'AEFEUP', 24, 1, 7.6, SNOW);
      word(ctx, T, SNOW, 'aefeup', 43, 10, 4.5);
    },
    sleeve() {},
  },
  /** Boca shirt: one wide band across the chest with the sponsor, crest above it. */
  boca: {
    torso(ctx, T, L) {
      band(ctx, T, L.outfit!.trim, 16, 36); word(ctx, T, L.top, 'PEPSI', 26, 2, 9);
      fill(ctx, T, L.outfit!.trim, [50, 1], [50, 9], [44, 9], [40, 5], [44, 1]);
      fill(ctx, T, shade(L.top, 0.7), [48.8, 2.2], [48.8, 7.8], [44.5, 7.8], [41.8, 5], [44.5, 2.2]);
    },
    sleeve() {},
  },
  /** Porto shirt: wide vertical stripes and the sponsor's light blue box. */
  porto: {
    torso(ctx, T, L) {
      for (const f of [MID - 22, MID, MID + 22]) band(ctx, T, L.outfit!.trim, -20, 70, f - 5.5, f + 5.5);
      band(ctx, T, '#2f9bd8', 21, 34, MID - 13, MID + 11); word(ctx, T, '#ffffff', 'tmn', 27.5, MID - 1, 10);
      spot(ctx, T, '#ffffff', 46, MID + 9, 3.6); spot(ctx, T, '#2f62c4', 46, MID + 9, 2.7);
    },
    sleeve(ctx, fr, L, light) { band(ctx, fr, shade(L.outfit!.trim, light), -0.3, 0.55, -3, 5); },
  },
  /** Pale sweatshirt with a little forest of dark green firs, and birds above it. */
  firs: {
    torso(ctx, T) {
      const fir = (u: number, f: number, k: number) => {
        lines(ctx, T, '#5a3b2a', 1.6, [[u - 2.5, f], [u + 2, f]]);
        for (const [d, w] of [[0, 5], [5, 4], [10, 3]]) fill(ctx, T, '#24583f', [u + d * k, f - w * k], [u + (d + 7) * k, f], [u + d * k, f + w * k]);
      };
      for (const [f, k] of [[-17, 0.8], [-7, 1.1], [3, 0.8], [13, 1.15], [23, 0.8]]) fir(20, f, k);
      for (const [u, f] of [[43, -8], [47, 2], [42, 12]]) lines(ctx, T, '#24583f', 1.4, [[u + 1.8, f - 2.8], [u, f], [u + 1.8, f + 2.8]]);
    },
    sleeve() {},
  },
  /** Formula 1 T-shirt: slanted neon patches (the flag's colour) and a small 44. */
  f1: {
    torso(ctx, T, L) {
      const c = L.outfit!.flag?.color ?? L.outfit!.trim;
      fill(ctx, T, c, [53, 5], [53, 18], [38, 18], [27, 5], [33, 3]);
      fill(ctx, T, c, [47, -10], [50, -3], [42, -5], [32, -10]);
      fill(ctx, T, c, [12, 2], [17, 20], [-8, 20], [-8, -5]);
      fortyFour(ctx, T, L.top, 45.5, 11.5, 5.5);
    },
    sleeve() {},
  },
  /** Basketball vest: thin pinstripes, a number 20 and a small crest. */
  basket: {
    torso(ctx, T, L) {
      for (let f = MID - 24; f < 28; f += 4) lines(ctx, T, shade(L.top, 0.86), 1, [[-12, f], [66, f]]);
      word(ctx, T, '#ffffff', '20', 25, MID - 1, 17);
      fill(ctx, T, '#8fd6ff', [48, 8], [48, 14], [42, 14], [39, 11], [42, 8]);
    },
    sleeve() {},
  },
  /** Amarante FC's pink shirt: white sponsor and the striped crest under its golden crown. */
  amarante: {
    torso(ctx, T) {
      word(ctx, T, '#ffffff', 'eletrogás', 18, MID - 4, 5.6);
      amaranteCrest(ctx, T, 32, MID + 6); // low enough to show under her hair
    },
    sleeve() {},
  },
  /** Amarante FC's home shirt: vertical stripes, a white sponsor box, black sleeves with a red patch. */
  'amarante-home': {
    torso(ctx, T, L) {
      const c = L.outfit!.trim;
      for (const f of [MID - 20, MID, MID + 20]) band(ctx, T, c, -20, 70, f - 5, f + 5);
      band(ctx, T, c, 14, 27, MID - 12, MID + 10);
      word(ctx, T, '#777b88', 'tps', 21.5, MID - 1, 9.5);
      band(ctx, T, '#f08a24', 15.2, 16.8, MID - 8, MID + 6);
      amaranteCrest(ctx, T, 40, MID + 9, true);
      spot(ctx, T, '#e0b13a', 44, MID, 1.6);
    },
    sleeve(ctx, fr, L, light) {
      for (const o of [-3.4, 0, 3.4]) lines(ctx, fr, shade(L.outfit!.trim, light), 1.4, [[-0.35, o], [0.12, o]]);
      band(ctx, fr, shade('#d8262f', light), 0.2, 0.32, -2.5, 2.5);
    },
  },
  /** Race day: dark side panel, a bib with his name, and the finisher's medal on its blue ribbon. */
  race: {
    torso(ctx, T) {
      const blue = '#3239a0', f = MID + 1;
      band(ctx, T, '#33343f', -20, 44, -30, -12);
      band(ctx, T, '#50548c', 17, 37, f - 12, f + 12); band(ctx, T, '#ffffff', 18.5, 27, f - 10.5, f + 10.5);
      word(ctx, T, '#23242d', 'PEDRO', 22.5, f, 7);
      for (const x of [-10.5, 10.5]) { spot(ctx, T, '#c9ee2f', 35.5, f + x, 1.5); spot(ctx, T, '#c9ee2f', 18.5, f + x, 1.5); }
      lines(ctx, T, '#17184a', 5.4, [[66, f - 9], [13, f]], [[66, f + 10], [13, f]]);
      lines(ctx, T, blue, 3.8, [[66, f - 9], [13, f]], [[66, f + 10], [13, f]]);
      spot(ctx, T, '#17184a', 9, f, 6.6); spot(ctx, T, blue, 9, f, 5.6); spot(ctx, T, '#e3c04a', 9, f, 3.6);
    },
    sleeve() {},
  },
  /** Barcelona's halved shirt: the front half in the shirt colour, the back half (and the far sleeve) in the other one, golden sponsor. */
  barca: {
    torso(ctx, T, L) {
      const gold = '#e3c472', other = swapChannels(L.top); // blue gives garnet
      band(ctx, T, other, -20, 70, -40, MID);
      spot(ctx, T, gold, 22, MID, 9);
      for (const [u, w] of [[25.5, 6], [21.8, 5], [18.4, 4]]) {
        lines(ctx, T, other, 1.9, [[u - 0.3, MID - w], [u + 0.7, MID - w / 2], [u + 0.6, MID]]);
        lines(ctx, T, L.top, 1.9, [[u + 0.6, MID], [u, MID + w / 2], [u - 1.4, MID + w]]);
      }
      fill(ctx, T, '#17171f', [51, MID - 6], [51, MID + 6], [41, MID + 5.8], [36, MID], [41, MID - 5.8]);
      fill(ctx, T, gold, [50, MID - 5], [50, MID + 5], [41.5, MID + 4.8], [37.4, MID], [41.5, MID - 4.8]);
      band(ctx, T, '#ffffff', 45.8, 49.2, MID - 4.2, MID - 0.3); band(ctx, T, '#d8262f', 45.8, 49.2, MID - 2.8, MID - 1.7); band(ctx, T, '#d8262f', 47, 48, MID - 4.2, MID - 0.3);
      for (const x of [1.2, 3]) band(ctx, T, '#d8262f', 45.8, 49.2, MID + x, MID + x + 0.8);
      fill(ctx, T, '#153fa5', [43.6, MID - 4], [43.6, MID + 4], [41.8, MID + 3.8], [38.8, MID], [41.8, MID - 3.8]);
      band(ctx, T, '#a5153f', 39.5, 43.6, MID - 1.2, MID + 1.2);
    },
    sleeve(ctx, fr, L, light) { if (light < 1) band(ctx, fr, shade(swapChannels(L.top), light), -0.4, 1.2); },
  },
  /** Reflective vest (the shirt colour) worn open over a grey puffer jacket (the trim colour), with a green lanyard. */
  hivis: {
    torso(ctx, T, L) {
      const grey = L.outfit!.trim, f = MID + 2, hem = shade(L.top, 0.7);
      band(ctx, T, '#c9ccd6', 9, 17); lines(ctx, T, '#9a9eac', 1.2, [[9, -40], [9, 40]], [[17, -40], [17, 40]]);
      fill(ctx, T, grey, [70, f - 9], [40, f - 5], [-12, f - 3.5], [-12, f + 4.5], [40, f + 7], [70, f + 12]);
      for (const u of [2, 13, 24, 35]) lines(ctx, T, shade(grey, 0.7), 1.4, [[u, f - 4.5], [u - 1, f + 6]]);
      lines(ctx, T, hem, 1.8, [[70, f - 9], [40, f - 5], [-12, f - 3.5]], [[70, f + 12], [40, f + 7], [-12, f + 4.5]]);
      fill(ctx, T, '#3f3180', [70, f - 8], [50, f + 1], [70, f + 11]);
      lines(ctx, T, '#1f8a5c', 2.6, [[66, f - 6], [32, f + 1], [66, f + 9]]);
      band(ctx, T, '#ffffff', 26, 33, f - 2, f + 4); band(ctx, T, '#1f8a5c', 30.5, 33, f - 2, f + 4);
      spot(ctx, T, '#2a5a2c', 42, f - 10, 2.2); lines(ctx, T, '#2a5a2c', 1.2, [[36, f - 14], [36, f - 7.5]]); // logo
    },
    sleeve(ctx, fr, L, light) {
      const grey = shade(L.outfit!.trim, light), seam = shade(L.outfit!.trim, light * 0.68);
      band(ctx, fr, grey, -0.4, 1.2); band(ctx, fr, seam, -0.4, 1.2, -20, -5);
      for (const a of [0.18, 0.42, 0.66, 0.9]) lines(ctx, fr, seam, 1.5, [[a, -13], [a + 0.03, 0], [a, 13]]);
    },
  },
  /** Draped blouse: soft folds falling from the shoulders and crossing at the front. */
  drape: {
    torso(ctx, T, L) {
      const fold = shade(L.top, 0.72), lit = shade(L.top, 1.25);
      for (const k of [0, 1, 2, 3]) lines(ctx, T, fold, 1.6, [[62 - k * 7, -18], [50 - k * 8, -4], [44 - k * 9, MID + 6]]);
      for (const k of [0, 1, 2]) lines(ctx, T, fold, 1.6, [[60 - k * 7, 22], [50 - k * 8, 14], [44 - k * 9, MID + 6]]);
      lines(ctx, T, lit, 1.6, [[58, -14], [47, -2], [41, MID + 4]], [[44, -14], [33, -2], [25, MID + 2]]);
      lines(ctx, T, fold, 1.5, [[10, -8], [-4, -9]], [[12, 2], [-4, 2]], [[10, 12], [-4, 13]]);
    },
    sleeve(ctx, fr, L, light) { for (const a of [0.12, 0.32]) lines(ctx, fr, shade(L.top, light * 0.72), 1.5, [[a, -11], [a + 0.08, 0], [a, 11]]); },
  },
  /** Half-zip jumper: striped shirt in the open neck, silver zip with a leather pull, small red laurel. */
  halfzip: {
    torso(ctx, T, L) {
      const f = MID + 3;
      fill(ctx, T, '#f5f6f8', [70, f - 9], [46, f], [70, f + 10]);
      for (const x of [-6, -3, 0, 3, 6]) lines(ctx, T, '#4a5068', 1.1, [[70, f + x], [48, f + x * 0.4]]);
      lines(ctx, T, shade(L.top, 0.6), 4, [[70, f - 9], [46, f], [70, f + 10]], [[46, f], [32, f]]);
      lines(ctx, T, '#c9ccd6', 1.7, [[70, f - 9], [46, f], [70, f + 10]], [[46, f], [32, f]]);
      band(ctx, T, '#8a5a3a', 27, 33, f - 1.4, f + 1.4);
      for (const k of [-1, 1]) lines(ctx, T, '#f0365a', 1.8, [[41, f - 9 + k * 1.6], [38, f - 9 + k * 3.2], [34.5, f - 9 + k * 2.4], [33, f - 9]]);
    },
    sleeve() {},
  },
  /** Leixões football shirt: white stripes on red, small crest, white sleeves with the palm tree badge and a black cuff. */
  leixoes: {
    torso(ctx, T, L) {
      for (const f of [MID - 12.5, MID + 12.5]) band(ctx, T, '#fafafc', -20, 70, f - 6.5, f + 6.5);
      const f = MID + 11.5;
      fill(ctx, T, L.top, [46, f - 5], [46, f + 5], [40, f + 5.4], [35, f], [40, f - 5.4]);
      fill(ctx, T, '#fafafc', [44.6, f - 3.7], [44.6, f + 3.7], [40.4, f + 4], [36.8, f], [40.4, f - 4]);
      spot(ctx, T, '#6b5a4c', 42, f + 1, 1.8); spot(ctx, T, '#e0b13a', 40, f - 1.2, 1.5);
    },
    sleeve(ctx, fr, L, light) {
      band(ctx, fr, shade('#fafafc', light), -0.5, 1.2);
      band(ctx, fr, shade(L.top, light), 0.4, 0.45);
      band(ctx, fr, shade(L.outfit!.trim, light), 0.48, 1.2);
      if (light < 1) return; // the badge is on the near arm only
      band(ctx, fr, '#f2d02c', 0.2, 0.31, -2.8, 2.8);
      lines(ctx, fr, '#1d7a4c', 2, [[0.2, 0], [0.09, 0]], [[0.16, -5.5], [0.07, -3], [0.09, 0], [0.07, 3], [0.16, 5.5]]);
    },
  },
  /** Plain shirt, open at the neck, with a button strip down the front. */
  shirt: {
    torso(ctx, T, L) {
      const f = MID + 3, line = shade(L.top, 0.72);
      fill(ctx, T, L.skin, [72, f - 9], [46, f], [72, f + 9]);
      lines(ctx, T, '#0b0b12', 1.8, [[72, f - 9], [46, f], [72, f + 9]]);
      lines(ctx, T, line, 1.3, [[47, f - 3], [-20, f - 3]], [[47, f + 3], [-20, f + 3]]);
      for (const u of [40, 28, 16, 4]) spot(ctx, T, line, u, f, 1.5);
    },
    sleeve() {},
  },
  /** Taekwondo jacket: the V of the collar and a few folds in the cloth. */
  dobok: {
    torso(ctx, T) {
      lines(ctx, T, '#b4b9ca', 1.8, [[64, MID - 5], [44, MID + 6]], [[64, MID + 11], [44, MID + 6], [36, MID + 6]]);
      lines(ctx, T, '#c9cddb', 1.5, [[30, -8], [20, -2]], [[26, 14], [16, 9]], [[-2, 4], [-6, 5]]);
    },
    sleeve() {},
  },
  /** Little girl's top: a big heart with a fluffy white edge and a pink bow. */
  heart: {
    torso(ctx, T) {
      const heart = (r: number) => blob(T, [[27 - r * 1.15, MID], [27, MID + r], [27 + r * 0.72, MID + r * 0.72], [27 + r * 0.42, MID], [27 + r * 0.72, MID - r * 0.72], [27, MID - r]]);
      ctx.fillStyle = SNOW; ctx.fill(heart(14)); ctx.fillStyle = '#ee4a63'; ctx.fill(heart(10));
      fill(ctx, T, '#ffb3cb', [32, MID - 6], [27, MID], [32, MID + 6], [24, MID + 6], [27, MID], [24, MID - 6]);
      spot(ctx, T, SNOW, 28, MID, 1.7);
    },
    sleeve() {},
  },
  /** Angel's robe: long folds and a golden cord down the front. */
  robe: {
    torso(ctx, T, L) {
      for (const f of [-10, -2, 14]) lines(ctx, T, '#c9cbd8', 1.6, [[52, f], [-8, f * 1.15]]);
      lines(ctx, T, shade(L.outfit!.trim, 0.8), 2, [[62, MID + 2], [-8, MID + 3]]);
    },
    sleeve() {},
  },
  /** Nordic jumper: a white band of fir trees with a thin red zigzag along its edges. */
  nordic: {
    torso(ctx, T, L) {
      const zig = (u: number, h: number) => Array.from({ length: 17 }, (_, i): [number, number] => [u + (i % 2) * h, -31 + i * 4]);
      band(ctx, T, SNOW, 19, 43);
      for (let f = -27; f < 34; f += 8) {
        fill(ctx, T, SNOW, [42.5, f - 4], [49, f], [42.5, f + 4]); fill(ctx, T, SNOW, [19.5, f - 4], [13, f], [19.5, f + 4]);
        fill(ctx, T, L.top, [34, f - 2.6], [43.5, f], [34, f + 2.6]); fill(ctx, T, L.top, [20, f + 1.4], [28, f + 4], [20, f + 6.6]);
      }
      lines(ctx, T, L.top, 1.5, zig(29, 3));
      lines(ctx, T, '#c0343c', 1.1, zig(45, 6.5)); lines(ctx, T, '#c0343c', 1.1, zig(17, -6.5));
    },
    sleeve(ctx, fr, L, light) {
      const snow = shade(SNOW, light), navy = shade(L.top, light);
      band(ctx, fr, snow, 0.28, 0.68);
      for (const o of [-8, 0, 8]) {
        fill(ctx, fr, snow, [0.29, o - 4], [0.16, o], [0.29, o + 4]); fill(ctx, fr, snow, [0.67, o - 4], [0.8, o], [0.67, o + 4]);
        fill(ctx, fr, navy, [0.62, o - 2.5], [0.34, o], [0.62, o + 2.5]);
      }
    },
  },
  /** Christmas jumper: snow, trees, Santas and presents. */
  trees: {
    torso(ctx, T) {
      for (const f of [-14, -4, 6, 16]) { spot(ctx, T, '#fff', 55, f, 1.3); spot(ctx, T, '#fff', 49, f + 5, 1.3); spot(ctx, T, '#fff', 41, f + 5, 1.1); }
      for (const f of [-15, -5, 5, 15]) tree(ctx, T, 35, f);
      band(ctx, T, '#f4f4f4', 31, 34);
      for (const f of [-11, 0, 11]) santa(ctx, T, 22, f);
      lines(ctx, T, '#cfd6e6', 1.2, [[15, -30], [15, 30]], [[12, -30], [12, 30]]);
      for (const f of [-14, -4, 6, 16]) gift(ctx, T, 1.5, f);
    },
    sleeve(ctx, fr, _L, light) {
      band(ctx, fr, shade('#f4f4f4', light), 0.62, 0.72);
      for (const [a, o] of [[0.1, 5], [0.25, -4], [0.42, 4]]) spot(ctx, fr, shade('#ffffff', light), a, o, 1.3);
      spot(ctx, fr, shade('#dc2430', light), 0.5, -1, 2.2); spot(ctx, fr, shade('#1f8a5c', light), 0.82, 2, 2.2);
    },
  },
  /** Christmas jumper: a handwritten "merry" with a little tree above it and holly spots. */
  'merry-script': {
    torso(ctx, T, L) {
      const c = L.outfit!.trim;
      readable(ctx, T, 24, MID - 2, () => {
        ctx.strokeStyle = c; ctx.lineWidth = 1.9; ctx.lineCap = ctx.lineJoin = 'round'; ctx.scale(0.82, 0.95); ctx.translate(-3, 0);
        ctx.stroke(MERRY);
      });
      lines(ctx, T, c, 1.6, [[13, MID - 13], [11.5, MID - 2], [13.5, MID + 9]]);
      tree(ctx, T, 38, MID + 3);
      for (const [u, f] of [[45, -9], [36, -8], [4, -7], [3, 5], [5, 15]]) spot(ctx, T, '#d8262f', u, f, 1.5);
    },
    sleeve(ctx, fr, L, light) {
      for (const [a, o] of [[0.2, 4], [0.5, -4], [0.78, 3]]) spot(ctx, fr, shade(a === 0.5 ? '#d8262f' : L.outfit!.trim, light), a, o, 1.8);
    },
  },
  /** Christmas jumper: MERRY XMAS in bands, with trees and snowflakes. */
  merry: {
    torso(ctx, T, L) {
      const c = L.outfit!.trim;
      for (const f of [-13, -4, 5, 14]) fill(ctx, T, c, [46, f - 3.5], [55, f], [46, f + 3.5]);
      band(ctx, T, c, 32, 43); word(ctx, T, L.top, 'MERRY', 37, 1, 9);
      for (const f of [-12, -1, 10]) snowflake(ctx, T, c, 25.5, f);
      band(ctx, T, c, 8, 19); word(ctx, T, L.top, 'XMAS', 13, 0, 9);
      for (const f of [-13, -4, 5, 14]) fill(ctx, T, c, [-3, f - 3.5], [6, f], [-3, f + 3.5]);
    },
    sleeve(ctx, fr, L, light) {
      const c = shade(L.outfit!.trim, light);
      band(ctx, fr, c, 0.12, 0.2); band(ctx, fr, c, 0.6, 0.68);
      fill(ctx, fr, c, [0.55, -4], [0.28, 0], [0.55, 4]);
    },
  },
};
