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

/** A pinkish stone demon: horns, heavy brows, a wide grin with fangs. */
export const demonTexture = () => canvasTex(720, 520, (c) => {
  const INK = '#3b2326', STONE = '#e6b9a4', DARK = '#c08d7c';
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 9;
  const shape = (fill: string, d: string) => { const p = new Path2D(d); c.fillStyle = fill; c.fill(p); c.stroke(p); };
  const both = (draw: (c: Ctx) => void) => { draw(c); c.save(); c.translate(720, 0); c.scale(-1, 1); draw(c); c.restore(); };
  both(() => shape('#f2e3cf', 'M190 170 C120 160 60 110 40 20 C100 70 170 70 250 110 Z'));                       // horn
  both(() => shape(STONE, 'M120 250 C70 200 40 220 30 270 C50 330 90 340 130 330 Z'));                             // ear
  shape(STONE, 'M360 70 C230 60 130 130 110 260 C90 390 190 500 360 500 C530 500 630 390 610 260 C590 130 490 60 360 70 Z');
  both(() => shape(DARK, 'M330 200 C280 130 200 130 150 190 C200 180 250 200 320 240 Z'));                         // brow
  both(() => { shape('#fff7e0', 'M310 250 C270 205 200 205 175 245 C205 285 270 290 310 250 Z'); c.fillStyle = INK; c.beginPath(); c.arc(248, 248, 15, 0, Math.PI * 2); c.fill(); });
  shape(DARK, 'M300 330 C290 280 330 255 360 255 C390 255 430 280 420 330 C400 350 320 350 300 330 Z');             // nose
  both(() => { c.fillStyle = INK; c.beginPath(); c.ellipse(335, 325, 13, 9, 0, 0, Math.PI * 2); c.fill(); });
  shape('#5e1c1c', 'M170 360 C260 390 460 390 550 360 C540 450 460 475 360 475 C260 475 180 450 170 360 Z');       // mouth
  both(() => { shape('#fffdf2', 'M215 374 L240 432 L272 383 Z'); shape('#fffdf2', 'M285 384 L285 410 L355 412 L355 388 Z'); shape('#fffdf2', 'M270 468 L290 425 L318 473 Z'); });
  both(() => { const p = new Path2D('M150 300 C165 330 160 350 150 370 M250 100 C280 115 300 115 330 105'); c.lineWidth = 6; c.stroke(p); });
});
