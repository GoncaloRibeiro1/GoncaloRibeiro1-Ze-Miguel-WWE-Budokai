import * as THREE from 'three';
import { canvasTex } from '../toon';

// ============================================================
//  Everything painted on the tournament arena (textures drawn on
//  a canvas): tiles, grass, sky, crowd, sign and stone demons.
// ============================================================

type Ctx = CanvasRenderingContext2D;
const KANJI = '"Noto Serif CJK JP", "Yu Mincho", "Hiragino Mincho ProN", "MS Mincho", serif';
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const repeating = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** Top of the platform: big pale tiles, each a slightly different shade, and a red line along the edge. */
export const tilesTexture = () => canvasTex(2048, 2048, (c) => {
  const N = 15, S = 2048 / N;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    c.fillStyle = `hsl(${208 + Math.random() * 8} ${16 + Math.random() * 8}% ${74 + Math.random() * 5}%)`;
    c.fillRect(i * S, j * S, S, S);
  }
  for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(40,60,90,${Math.random() * 0.06})`; c.fillRect(Math.random() * 2048, Math.random() * 2048, 4 + Math.random() * 14, 3); }
  c.strokeStyle = '#7f95aa'; c.lineWidth = 5;
  for (let i = 1; i < N; i++) { c.beginPath(); c.moveTo(i * S, 0); c.lineTo(i * S, 2048); c.moveTo(0, i * S); c.lineTo(2048, i * S); c.stroke(); }
  c.strokeStyle = '#c93a2c'; c.lineWidth = 36; c.strokeRect(0, 0, 2048, 2048);
});

export const grassTexture = () => repeating(canvasTex(512, 512, (c) => {
  c.fillStyle = '#62a83f'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) {
    c.strokeStyle = pick(['#4f9434', '#74ba4c', '#58a03a', '#86c65a']); c.lineWidth = 2;
    const x = Math.random() * 512, y = Math.random() * 512;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 5, y - 5 - Math.random() * 7); c.stroke();
  }
}));

export const pathTexture = () => repeating(canvasTex(256, 256, (c) => {
  c.fillStyle = '#8b8f8c'; c.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) for (let i = -1; i < 3; i++) {
    const l = Math.random() * 10; c.fillStyle = `rgb(${182 + l},${184 + l},${178 + l})`;
    c.fillRect(i * 96 + (row % 2) * 48 + 4, row * 64 + 4, 88, 56);
  }
}));

export const thatchTexture = () => repeating(canvasTex(512, 512, (c) => {
  c.fillStyle = '#b98a45'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    c.strokeStyle = pick(['#8f6529', '#d3a65c', '#a87a38', '#7a5420', '#c79a50']); c.lineWidth = 1 + Math.random() * 3;
    const x = Math.random() * 512, y = Math.random() * 512;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 8, y + 40 + Math.random() * 60); c.stroke();
  }
}));

/** Painted once round the dome: deep blue overhead, pale at the horizon, clouds in between. */
export const skyTexture = () => canvasTex(2048, 1024, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, '#1f6fc9'); g.addColorStop(0.55, '#55aee8'); g.addColorStop(1, '#cdeefb');
  c.fillStyle = g; c.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 15; i++) {
    const x = (i / 15) * 2048 + Math.random() * 60, y = 230 + Math.random() * 190, w = 60 + Math.random() * 90;
    for (const [color, dy] of [['#b9d9ee', 9], ['#ffffff', 0]] as const) {
      c.fillStyle = color;
      for (let k = -3; k <= 3; k++) for (const wrap of [-2048, 0, 2048]) {
        c.beginPath(); c.ellipse(x + wrap + k * w * 0.3, y + dy, w * 0.32, w * (0.26 - Math.abs(k) * 0.055), 0, 0, Math.PI * 2); c.fill();
      }
    }
  }
});

export const CROWD_ROWS = 8;

/** Rows of spectators on nothing, drawn like the anime: heads and shoulders in bright flat colours with a dark outline. */
export const crowdTexture = () => repeating(canvasTex(2048, 1024, (c) => {
  const shirts = ['#e8453c', '#f5c842', '#3f7fd6', '#f4f1ea', '#46b06a', '#ee8a3a', '#9a62d0', '#f29ab8', '#5cc7d6', '#364a86'];
  const hair = ['#1d1a20', '#3a2618', '#6b4423', '#c98a35', '#e8c860', '#1d1a20', '#8a8f98', '#b8452c'];
  const COLS = 38, W = 2048 / COLS, H = 1024 / CROWD_ROWS;
  c.strokeStyle = '#1b1420'; c.lineWidth = 3;
  c.save();
  for (let row = 0; row < CROWD_ROWS; row++) for (let i = 0; i < COLS; i++) {
    if (i === 0) { c.restore(); c.save(); c.beginPath(); c.rect(0, row * H + 2, 2048, H - 2); c.clip(); } // rows never touch
    const x = (i + (row % 2) * 0.5) * W + 4 + (Math.random() - 0.5) * 9, y = row * H + 28 + Math.random() * 14;
    for (const at of i === COLS - 1 && row % 2 ? [x, x - 2048] : [x]) {
      const blob = (color: string, dx: number, dy: number, rx: number, ry: number, from = 0, to = Math.PI * 2) => {
        c.fillStyle = color; c.beginPath(); c.ellipse(at + dx, y + dy, rx, ry, 0, from, to); c.fill(); c.stroke();
      };
      const skin = pick(['#f6cfa6', '#f0bd8c', '#c98a5e', '#8f5c3c', '#f6cfa6']), shirt = pick(shirts);
      if (Math.random() < 0.14) for (const s of [-1, 1]) blob(skin, s * 21, 2, 6, 17); // arms up
      blob(shirt, 0, 66, 26, 44);
      blob(skin, 0, 8, 14.5, 17);
      if (Math.random() < 0.16) { blob(pick(shirts), 0, 2, 17, 15, Math.PI, Math.PI * 2); blob(pick(shirts), 0, 1, 21, 4); } // a hat
      else blob(pick(hair), 0, 4, 17, 18, Math.PI * 0.95, Math.PI * 2.05);
      c.fillStyle = '#1b1420';
      for (const s of [-1, 1]) { c.beginPath(); c.arc(at + s * 5, y + 11, 1.9, 0, Math.PI * 2); c.fill(); }
    }
  }
}));

/** "The strongest under the heavens" sign over the door. */
export const signTexture = () => canvasTex(1024, 200, (c) => {
  c.fillStyle = '#b8402e'; c.fillRect(0, 0, 1024, 200);
  c.fillStyle = '#e9b94a'; c.fillRect(14, 14, 996, 172);
  c.fillStyle = '#fbf6e8'; c.fillRect(26, 26, 972, 148);
  c.fillStyle = '#17131a'; c.font = `900 128px ${KANJI}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  [...'天下一武道会'].forEach((k, i) => c.fillText(k, 132 + i * 152, 104));
});

/** The arched red door with the round "martial" emblem. */
export const emblemTexture = () => canvasTex(512, 576, (c) => {
  const arch = (m: number) => { c.beginPath(); c.moveTo(m, 576); c.lineTo(m, 250); c.arc(256, 250, 256 - m, Math.PI, 0); c.lineTo(512 - m, 576); c.closePath(); };
  arch(6); c.fillStyle = '#e9d3b0'; c.fill();
  arch(40); c.fillStyle = '#a8301f'; c.fill();
  c.strokeStyle = '#6e1a10'; c.lineWidth = 8; c.beginPath(); c.moveTo(256, 40); c.lineTo(256, 576); c.stroke();
  c.beginPath(); c.arc(256, 300, 118, 0, Math.PI * 2); c.fillStyle = '#fbf6e8'; c.fill(); c.lineWidth = 12; c.strokeStyle = '#c93a2c'; c.stroke();
  c.fillStyle = '#c93a2c'; c.font = `900 150px ${KANJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('武', 256, 306);
});

/**
 * A demon mask carved in one pale stone: long horns, empty eye sockets, a wide mouth of broken teeth.
 * It is modelled, not coloured in: `carve` paints how far each part sticks out (white = towards you), and the
 * light, the shadows in the hollows and the wear are worked out from that.
 */
export const demonTexture = () => canvasTex(DEMON_W, DEMON_H, (c) => c.putImageData(demon ??= sculpt(c), 0, 0));
let demon: ImageData | null = null; // slow to work out, so only once

function sculpt(c: Ctx) {
  const W = DEMON_W, H = DEMON_H;
  const layer = (draw: (c: Ctx) => void) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const l = cv.getContext('2d', { willReadFrequently: true })!; draw(l);
    return l.getImageData(0, 0, W, H).data;
  };
  const outline = layer((l) => { l.fillStyle = '#fff'; for (const d of [HEAD, HORN, EAR]) mirrored(l, () => l.fill(new Path2D(d))); });
  const relief = layer(carve);

  const height = new Float32Array(W * H);
  for (let i = 0; i < height.length; i++) height[i] = relief[i * 4] / 255 + Math.random() * 0.03; // rough stone
  const surface = blurred(height, W, H, 2), around = blurred(height, W, H, 16);
  const img = c.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, at = (dx: number, dy: number) => surface[Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))];
    const nx = (at(-2, 0) - at(2, 0)) * 7, ny = (at(0, -2) - at(0, 2)) * 7, len = Math.hypot(nx, ny, 1);
    const light = Math.max(0, (nx * -0.42 + ny * -0.68 + 0.6) / len);            // from above, a little to the left
    const hollow = Math.min(0, surface[i] - around[i]) * 2.4;                     // what is sunk in gets no light
    const depth = Math.min(1, surface[i] / 0.3);                                  // holes go black
    const k = Math.min(1, Math.max(0, (0.12 + light * 0.95 + hollow) * depth));
    STONE_DARK.forEach((dark, ch) => { img.data[i * 4 + ch] = dark + (STONE_LIGHT[ch] - dark) * k; });
    img.data[i * 4 + 3] = outline[i * 4 + 3];
  }
  return img;
}

const DEMON_W = 900, DEMON_H = 650;
const STONE_DARK = [24, 17, 13], STONE_LIGHT = [240, 222, 184]; // one colour, from shadow to light
const HEAD = 'M450 150 C370 135 290 160 245 220 C205 275 200 350 230 420 C255 490 320 560 380 600 C410 622 450 630 452 630 L452 150 Z';
const HORN = 'M345 235 C240 235 130 190 70 20 C40 130 70 260 170 320 C215 345 265 340 300 320 Z';
const EAR = 'M240 330 C200 320 150 340 120 385 C160 385 180 400 190 425 C210 440 235 430 250 420 Z';

function mirrored(c: Ctx, draw: () => void) {
  draw();
  c.save(); c.translate(DEMON_W, 0); c.scale(-1, 1); draw(); c.restore();
}

function carve(c: Ctx) {
  const part = (d: string, level: number, soft: number, line = 0) => mirrored(c, () => {
    const v = Math.round(level * 255), p = new Path2D(d);
    c.filter = soft ? `blur(${soft}px)` : 'none';
    c.fillStyle = c.strokeStyle = `rgb(${v},${v},${v})`;
    if (line) { c.lineWidth = line; c.stroke(p); } else c.fill(p);
  });
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#4d4d4d'; c.fillRect(0, 0, DEMON_W, DEMON_H);
  // horns, with rings worn into them
  part(HORN, 0.5, 10);
  part('M310 280 C220 275 125 220 82 90', 0.78, 14, 34);
  for (const d of ['M250 235 L225 335', 'M205 215 L165 312', 'M165 185 L115 270', 'M130 145 L82 215', 'M102 100 L66 150']) part(d, 0.42, 3, 6);
  part(EAR, 0.45, 6); part('M225 365 C195 355 170 365 150 380', 0.25, 5, 14);
  // skull: high forehead, cheekbones, long jaw
  part(HEAD, 0.6, 16);
  part('M452 185 C390 180 330 200 300 245 C340 262 410 268 452 262 Z', 0.74, 16);
  part('M225 385 C260 365 320 372 365 405 C330 425 270 430 235 418 Z', 0.88, 9);
  part('M452 560 C410 560 370 560 350 545 C380 600 420 620 452 622 Z', 0.8, 10);
  // eyes: nothing in them
  part('M395 345 C355 295 290 275 238 292 C240 335 285 372 345 372 C375 370 392 360 395 345 Z', 0.02, 7);
  // brows, low and heavy, and the furrows they push up
  part('M432 335 C385 275 310 240 235 262', 0.98, 6, 30);
  for (const d of ['M425 280 C395 240 345 222 300 226', 'M432 245 C405 212 365 198 330 200', 'M441 330 L436 225']) part(d, 0.5, 4, 8);
  // snout
  part('M452 300 C425 320 405 380 385 415 C405 440 430 442 452 442 Z', 0.96, 9);
  part('M405 395 C420 385 437 398 434 418 C420 428 400 420 405 395 Z', 0.03, 4);
  for (const d of ['M385 385 C360 400 340 420 325 445', 'M425 345 L452 338', 'M421 365 L452 358']) part(d, 0.42, 4, 8);
  // mouth: a black gash up to the cheekbones…
  part('M452 470 C390 462 310 455 245 412 C255 480 310 545 380 560 C410 566 452 566 452 566 Z', 0.0, 4);
  part('M452 456 C385 448 310 440 240 400', 0.86, 5, 14);
  // …and teeth, no two alike
  for (const d of ['M262 432 L285 482 L300 450 Z', 'M304 450 L330 540 L352 462 Z', 'M356 462 L370 498 L386 466 Z', 'M390 466 L402 508 L418 469 Z', 'M422 469 L436 494 L448 470 Z',
    'M318 520 L322 494 L344 545 Z', 'M352 552 L372 508 L388 560 Z', 'M394 562 L408 530 L420 565 Z', 'M426 565 L440 522 L452 566 Z']) part(d, 0.8, 2);
  // cracks and gouges down the face
  for (const d of ['M262 445 C268 490 295 535 330 570', 'M400 160 L388 195 L402 215 L392 240', 'M255 335 L238 352 L250 375 L240 392', 'M425 600 L432 582 L424 570']) part(d, 0.32, 2, 5);
  c.filter = 'none';
}

/** Three quick box blurs, close enough to a gaussian. */
function blurred(src: Float32Array, w: number, h: number, r: number) {
  let from = src;
  for (let pass = 0; pass < 3; pass++) for (const [step, count, line, lines] of [[1, w, w, h], [w, h, 1, w]] as const) {
    const to = new Float32Array(from.length);
    for (let l = 0; l < lines; l++) {
      const at = (i: number) => from[l * line + Math.min(count - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < count; i++) { to[l * line + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
    from = to;
  }
  return from;
}
