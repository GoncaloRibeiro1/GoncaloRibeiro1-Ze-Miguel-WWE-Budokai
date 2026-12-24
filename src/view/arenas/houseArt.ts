import * as THREE from 'three';
import { canvasTex } from '../toon';

// ============================================================
//  Everything painted in the house (view/arenas/HouseArenaView.ts).
//  Drawn with a fixed pattern of "random" numbers: always the same house.
// ============================================================

function dice(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
const tiled = (t: THREE.CanvasTexture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** Metres one copy of each floor covers. */
export const PLANKS_SIZE = 2.4, MARBLE_SIZE = 2.4, TILE_SIZE = 2.4;

/** Floor boards. One copy covers PLANKS_SIZE metres. */
export function planksTexture(tones: readonly string[], line: string, seed: number) {
  const r = dice(seed), N = 1024, rows = 16, h = N / rows;
  return tiled(canvasTex(N, N, (c) => {
    for (let i = 0; i < rows; i++) {
      const cut = r() * N, len = N / 2;
      for (let k = -2; k < 3; k++) {
        const x = cut + k * len;
        c.fillStyle = tones[(i * 3 + (k + 2) % 2 * 2 + Math.floor(r() * 2)) % tones.length];
        c.fillRect(x, i * h, len, h);
      }
      for (let g = 0; g < 14; g++) { // grain
        const y = i * h + 4 + r() * (h - 8);
        c.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.1})`; c.lineWidth = 1 + r() * 1.5;
        c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(N * 0.3, y + r() * 6 - 3, N * 0.6, y + r() * 6 - 3, N, y); c.stroke();
      }
      c.fillStyle = line;
      c.fillRect(0, i * h, N, 3);
      for (let k = -2; k < 3; k++) c.fillRect(cut + k * len, i * h, 3, h);
    }
  }));
}

export const darkPlanks = () => planksTexture(['#4a2c1c', '#54331f', '#432718', '#5a3823'], '#24130b', 11);
export const oakPlanks = () => planksTexture(['#8a5c38', '#946540', '#7f5432', '#9c6c45'], '#553520', 29);

/** Marble slabs, 60 cm. */
export function marbleTexture() {
  const r = dice(77), N = 1024, n = 4, s = N / n;
  return tiled(canvasTex(N, N, (c) => {
    for (let i = 0; i < n * n; i++) {
      const x = (i % n) * s, y = Math.floor(i / n) * s;
      c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip();
      c.fillStyle = ['#f1eee9', '#e9e6e1', '#f5f3ef'][Math.floor(r() * 3)]; c.fillRect(x, y, s, s);
      veins(c, r, x, y, s, 5);
      c.restore();
      c.strokeStyle = '#bdb8b0'; c.lineWidth = 3; c.strokeRect(x, y, s, s);
    }
  }));
}

/** Terracotta tiles, 30 cm. */
export function tileTexture() {
  const r = dice(41), N = 1024, n = 8, s = N / n, tones = ['#b5643f', '#ad5c39', '#bd6d47', '#a65636', '#b86840'];
  return tiled(canvasTex(N, N, (c) => {
    c.fillStyle = '#8d7663'; c.fillRect(0, 0, N, N); // the joints
    for (let i = 0; i < n * n; i++) {
      const x = (i % n) * s + 3, y = Math.floor(i / n) * s + 3, w = s - 6;
      c.fillStyle = tones[Math.floor(r() * tones.length)]; c.beginPath(); c.roundRect(x, y, w, w, 7); c.fill();
      for (let k = 0; k < 9; k++) { // baked unevenly
        c.fillStyle = r() < 0.5 ? 'rgba(70,25,10,0.09)' : 'rgba(255,205,160,0.09)';
        const a = 6 + r() * 16, b = 4 + r() * 10;
        c.beginPath(); c.ellipse(x + a + r() * (w - a * 2), y + a + r() * (w - a * 2), a, b, r() * 3, 0, Math.PI * 2); c.fill();
      }
    }
  }));
}

function veins(c: CanvasRenderingContext2D, r: () => number, x: number, y: number, s: number, n: number) {
  for (let v = 0; v < n; v++) {
    let px = x + r() * s, py = y + r() * s, a = 0.7 + r() * 0.5;
    c.strokeStyle = `rgba(120,118,125,${0.15 + r() * 0.3})`; c.lineWidth = 1 + r() * 3.5;
    c.beginPath(); c.moveTo(px, py);
    for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 0.8; px += Math.cos(a) * s * 0.13; py += Math.sin(a) * s * 0.13; c.lineTo(px, py); }
    c.stroke();
  }
}

/** A worktop: marble without joints. */
export const worktopTexture = () => canvasTex(512, 512, (c) => { c.fillStyle = '#ece8e2'; c.fillRect(0, 0, 512, 512); veins(c, dice(5), 0, 0, 512, 14); });

export function chessTexture() {
  return canvasTex(512, 512, (c) => {
    c.fillStyle = '#3a2013'; c.fillRect(0, 0, 512, 512);
    const m = 40, s = (512 - m * 2) / 8;
    for (let i = 0; i < 64; i++) { c.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#5b3420' : '#ecd9b4'; c.fillRect(m + (i % 8) * s, m + Math.floor(i / 8) * s, s, s); }
    c.strokeStyle = '#c9a25e'; c.lineWidth = 5; c.strokeRect(m - 6, m - 6, 512 - m * 2 + 12, 512 - m * 2 + 12);
  });
}

export function rugTexture() {
  return canvasTex(512, 854, (c) => {
    const W = 512, H = 854;
    for (const [inset, color] of [[0, '#e8dcc2'], [14, '#7c2630'], [52, '#d8b878'], [64, '#5a1a26'], [100, '#8f303a']] as const) { c.fillStyle = color; c.fillRect(inset, inset, W - inset * 2, H - inset * 2); }
    const diamond = (x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y); c.lineTo(x, y + h); c.lineTo(x - w, y); c.fill(); };
    for (const [w, h, color] of [[130, 250, '#d8b878'], [112, 222, '#26364f'], [70, 140, '#d8b878'], [54, 112, '#7c2630'], [20, 42, '#e8dcc2']] as const) diamond(W / 2, H / 2, w, h, color);
    for (const x of [135, W - 135]) for (const y of [150, H - 150]) { diamond(x, y, 26, 40, '#d8b878'); diamond(x, y, 14, 22, '#26364f'); }
    for (let i = 0; i < 20; i++) diamond(33, 45 + i * 40, 9, 13, '#d8b878'), diamond(W - 33, 45 + i * 40, 9, 13, '#d8b878');
  });
}

/** A row of shelves full of books, seen from the front. */
export function booksTexture(seed: number, wide: number) {
  const W = Math.round(wide * 256), H = 560, r = dice(seed), shelves = 5, sh = H / shelves;
  const colors = ['#7c2a2a', '#27466b', '#2f5a3e', '#c7a35a', '#e4dccb', '#54305c', '#1f2a38', '#9a5a2c', '#6b7a86'];
  return canvasTex(W, H, (c) => {
    c.fillStyle = '#1d100a'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < shelves; i++) {
      const base = (i + 1) * sh - 9;
      for (let x = 10; x < W - 16;) {
        if (r() < 0.07) { x += 14 + r() * 40; continue; } // a gap
        const w = 9 + r() * 15, h = sh * (0.55 + r() * 0.27);
        c.fillStyle = colors[Math.floor(r() * colors.length)]; c.fillRect(x, base - h, w, h);
        c.fillStyle = 'rgba(255,235,190,0.55)'; c.fillRect(x + 2, base - h * 0.82, w - 4, 3); c.fillRect(x + 2, base - h * 0.2, w - 4, 3);
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + w - 2, base - h, 2, h);
        x += w + 1;
      }
      c.fillStyle = '#4b2c1b'; c.fillRect(0, base, W, 9);
    }
  });
}

/** What you see out of the windows. */
export function gardenTexture() {
  return canvasTex(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, '#8cc8f2'); g.addColorStop(1, '#e6f4fb');
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    const blob = (x: number, y: number, s: number, color: string) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, s * 1.3, s, 0, 0, Math.PI * 2); c.fill(); };
    for (const [x, y, s] of [[90, 90, 26], [130, 82, 34], [175, 94, 24], [370, 140, 22], [405, 134, 28]]) blob(x, y, s, '#ffffff');
    c.fillStyle = '#7fae6a'; c.beginPath(); c.moveTo(0, 330); c.quadraticCurveTo(160, 265, 330, 320); c.quadraticCurveTo(430, 345, 512, 300); c.lineTo(512, 512); c.lineTo(0, 512); c.fill();
    for (let i = 0; i < 9; i++) blob(i * 66, 372 + (i % 3) * 12, 44, i % 2 ? '#3f7d3f' : '#4f9349');
    c.fillStyle = '#6fb257'; c.fillRect(0, 418, 512, 94);
  });
}

/** A little landscape for the wall. */
export function paintingTexture(i: number) {
  const [sky, far, near, sun] = [['#f3c98b', '#a7687a', '#4d3a57', '#fff1c4'], ['#a9d3e6', '#5b8fa8', '#2c5a6e', '#ffffff'], ['#f0e0b8', '#9db06a', '#5d7a3c', '#f6b04a']][i % 3];
  return canvasTex(384, 256, (c) => {
    c.fillStyle = sky; c.fillRect(0, 0, 384, 256);
    c.fillStyle = sun; c.beginPath(); c.arc(100 + i * 47 % 200, 70, 24, 0, 7); c.fill();
    c.fillStyle = far; c.beginPath(); c.moveTo(0, 160); c.lineTo(90, 90); c.lineTo(170, 150); c.lineTo(260, 80); c.lineTo(384, 165); c.lineTo(384, 256); c.lineTo(0, 256); c.fill();
    c.fillStyle = near; c.beginPath(); c.moveTo(0, 200); c.quadraticCurveTo(120, 150, 230, 195); c.quadraticCurveTo(320, 225, 384, 185); c.lineTo(384, 256); c.lineTo(0, 256); c.fill();
  });
}

/** Steps going up into the dark: the second flight, which isn't there (yet). */
export function darkStairsTexture() {
  return canvasTex(256, 384, (c) => {
    c.fillStyle = '#060404'; c.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 5; i++) {
      const y = 384 - (i + 1) * 34, k = 1 - i / 5;
      c.fillStyle = `rgba(90,56,35,${k * 0.9})`; c.fillRect(0, y, 256, 8);
      c.fillStyle = `rgba(60,36,23,${k * 0.8})`; c.fillRect(0, y + 8, 256, 26);
    }
  });
}

/** Soft shadow under the furniture. */
export function softShadowTexture() {
  return canvasTex(128, 128, (c) => {
    c.shadowColor = '#000'; c.shadowBlur = 22; c.shadowOffsetX = 200;
    c.fillStyle = '#000'; c.fillRect(-200 + 24, 24, 80, 80);
  });
}
