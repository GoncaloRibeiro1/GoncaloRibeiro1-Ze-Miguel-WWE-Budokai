import { BUILDINGS, type BuildingKind } from '../../data/townBuildings';
import { canvasTex } from '../toon';

// ============================================================
//  The fronts and sides of the town's buildings, painted in metres
//  (0, 0 = bottom left). Copied loosely from the photos in
//  art/caminho_casa_escola, with no real names on the shops.
// ============================================================

const PX = 40; // canvas pixels per metre
type C = CanvasRenderingContext2D;
interface Face { c: C; w: number; h: number; front: boolean }

const rect = (c: C, x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const GLASS = '#8fb0c2', DARK = '#3c4954', SHUTTER = '#e9ebe8';

function windowAt(c: C, x: number, y: number, w: number, h: number, frame = '#ffffff', shut = 0) {
  rect(c, x - 0.12, y - 0.12, w + 0.24, h + 0.24, frame);
  rect(c, x, y, w, h, GLASS);
  rect(c, x, y, w, h * 0.45, '#6d8fa3');
  if (shut) rect(c, x, y + h * (1 - shut), w, h * shut, SHUTTER);
  rect(c, x + w / 2 - 0.04, y, 0.08, h, frame);
}
/** `n` of something, evenly spread. */
const across = (w: number, n: number, put: (x: number, i: number) => void) => { for (let i = 0; i < n; i++) put((w * (i + 0.5)) / n, i); };
function balcony(c: C, x: number, y: number, w: number, color: string, rail = false) {
  rect(c, x - w / 2, y - 0.15, w, 0.18, '#d8d4ca');
  if (!rail) { rect(c, x - w / 2, y, w, 0.95, color); return; }
  for (let k = 0; k <= w; k += 0.22) rect(c, x - w / 2 + k, y, 0.05, 1, '#2b2f35');
  rect(c, x - w / 2, y + 0.95, w, 0.07, '#2b2f35');
}
/** The ground floor of a shop: glass, a door, an awning and a sign without a name. */
function shopFront(c: C, w: number, awning: string, sign: string) {
  rect(c, 0.3, 0, w - 0.6, 3.1, '#39434c');
  across(w - 1, Math.round(w / 3), (x) => { rect(c, x + 0.5 - 1.15, 0.35, 2.3, 2.3, '#a9c7d4'); rect(c, x + 0.5 - 1.15, 0.35, 2.3, 0.9, '#d9a86a'); rect(c, x + 0.5 - 0.7, 1.25, 1.4, 0.35, '#c9566b'); });
  rect(c, w / 2 - 0.6, 0, 1.2, 2.5, '#20272e'); rect(c, w / 2 - 0.5, 0.15, 1, 2.2, '#88a6b5');
  for (let x = 0.3; x < w - 0.4; x += 0.8) { rect(c, x, 2.75, 0.4, 0.75, awning); rect(c, x + 0.4, 2.75, 0.4, 0.75, '#f6f1e6'); }
  rect(c, 0.3, 3.5, w - 0.6, 0.6, sign);
  for (let k = 0; k < 6; k++) rect(c, w * 0.3 + k * w * 0.07, 3.66, w * 0.045, 0.28, '#ffffff');
}
const cottage = (wall: string, plinth: string, frame: string, shut: number) => ({ c, w, h, front }: Face) => {
  rect(c, 0, 0, w, h, wall); rect(c, 0, 0, w, 0.6, plinth);
  across(w, front ? 3 : 2, (x, i) => { windowAt(c, x - 0.7, 3.7, 1.4, 1.4, frame, shut * ((i % 3) / 2)); if (!(front && i === 1)) windowAt(c, x - 0.7, 1, 1.4, 1.3, frame, shut); });
  if (front) { rect(c, w / 2 - 0.65, 0, 1.3, 2.4, frame); rect(c, w / 2 - 0.5, 0, 1, 2.25, '#6b4a34'); balcony(c, w / 2, 3.1, 3, wall, true); }
};
const flats = (wall: string, band: string, awning: string) => ({ c, w, h, front }: Face) => {
  rect(c, 0, 0, w, h, wall);
  for (let y = 4.4; y < h - 2; y += 2.9) {
    rect(c, 0, y - 0.45, w, 0.3, band);
    across(w, Math.round(w / 4.4), (x, i) => {
      if (front && i % 2 === 0) { rect(c, x - 1.6, y - 0.1, 3.2, 2.3, '#5d5a55'); windowAt(c, x - 1.2, y, 2.4, 2, '#d8d4ca', 0.35); balcony(c, x, y, 3.4, band); } else windowAt(c, x - 0.8, y + 0.6, 1.6, 1.4, '#f4f1ea', ((i + Math.round(y)) % 3) * 0.3);
    });
  }
  if (front) shopFront(c, w, awning, '#2a4a7a'); else rect(c, 0, 0, w, 3.6, band);
};

const DRAW: Record<BuildingKind, (f: Face) => void> = {
  house: cottage('#f6f4ee', '#c9c5bb', '#9aa3a8', 0.5),
  houseCream: cottage('#f0dfb4', '#b98d6a', '#ffffff', 0.7),
  stone: (f) => {
    const { c, w, h } = f;
    rect(c, 0, 0, w, h, '#b7a88c');
    for (let y = 0, r = 0; y < h; y += 0.45, r++) for (let x = (r % 2) * -0.5; x < w; x += 1) rect(c, x + 0.03, y + 0.03, 0.94, 0.39, ['#c2b397', '#aa9a7d', '#b8ac94'][(r * 3 + Math.round(x * 2)) % 3]);
    across(w, 3, (x, i) => { windowAt(c, x - 0.6, 3.9, 1.2, 1.6, '#f4efe2', i === 1 ? 0.9 : 0.2); if (i !== 1) windowAt(c, x - 0.6, 0.9, 1.2, 1.5, '#f4efe2'); });
    if (f.front) { rect(c, w / 2 - 0.7, 0, 1.4, 2.5, '#f4efe2'); rect(c, w / 2 - 0.55, 0, 1.1, 2.35, '#24583f'); }
  },
  flats: flats('#e4dccb', '#b9ad97', '#b7322c'),
  tower: flats('#cfc6b4', '#a59a86', '#c2281f'),
  redFlats: flats('#c9503f', '#8f97a0', '#33506e'),
  brick: (f) => {
    const { c, w, h, front } = f;
    rect(c, 0, 0, w, h, front ? '#9a4a34' : '#d8b26a');
    if (front) for (let y = 0; y < h; y += 0.2) rect(c, 0, y, w, 0.03, '#b2624a');
    for (let y = 4.7; y < h - 1.6; y += 3) across(w, front ? 4 : 2, (x, i) => {
      if (front && i % 3 === 0) { windowAt(c, x - 1, y, 2, 2.1, '#e6e0d4', 0.3); balcony(c, x, y, 3, '#e6e0d4', true); } else windowAt(c, x - 0.75, y + 0.6, 1.5, 1.4, '#e6e0d4', (i % 2) * 0.5);
    });
    if (front) shopFront(c, w, '#8e1f2b', '#22252c');
  },
  shop: (f) => {
    const { c, w, h, front } = f;
    rect(c, 0, 0, w, h, '#ece4d2'); rect(c, 0, h - 0.4, w, 0.4, '#c8bda6');
    across(w, front ? 4 : 2, (x, i) => { windowAt(c, x - 0.65, 4.9, 1.3, 2, '#8c7a5c', (i % 2) * 0.4); if (front) balcony(c, x, 4.8, 1.8, '', true); });
    if (front) shopFront(c, w, '#d9691f', '#2f7a4a');
  },
  glass: ({ c, w, h, front }) => {
    rect(c, 0, 0, w, h, '#eef0f1');
    for (let x = 0.4; x < w - 1.4; x += 1.9) for (const y of [0.3, 4.4]) { rect(c, x, y, 1.7, y ? 3 : 2.8, y > 1 ? '#7f9dae' : '#9fbdca'); rect(c, x, y, 0.5, 3, '#ffffff44'); }
    if (front) { rect(c, 0, 3.45, w, 0.85, '#2360b0'); for (let k = 0; k < 7; k++) rect(c, 1 + k * 0.8, 3.68, 0.55, 0.4, '#ffffff'); }
    rect(c, 0, h - 0.5, w, 0.5, '#c9ced1');
  },
  pink: ({ c, w, h }) => {
    rect(c, 0, 0, w, h, '#dcb3a8');
    across(w, Math.round(w / 2.6), (x, i) => { windowAt(c, x - 0.7, 8, 1.4, 1.5, '#ffffff', (i % 4) * 0.2); windowAt(c, x - 0.7, 4.9, 1.4, 1.5, '#ffffff', (i % 3) * 0.2); rect(c, x - 0.95, 0.3, 1.9, 3.2, i % 4 === 1 ? '#c99c90' : DARK); });
  },
};

/** The four walls: front and back, and the two sides. */
export function facade(kind: BuildingKind) {
  const { w, d, h } = BUILDINGS[kind];
  const paint = (width: number, front: boolean) => canvasTex(Math.round(width * PX), Math.round(h * PX), (c) => {
    c.setTransform(PX, 0, 0, -PX, 0, h * PX);
    DRAW[kind]({ c, w: width, h, front });
    const g = c.createLinearGradient(0, 0, 0, 1.2); g.addColorStop(0, 'rgba(40,30,20,.28)'); g.addColorStop(1, 'rgba(40,30,20,0)'); // a bit darker near the ground
    c.fillStyle = g; c.fillRect(0, 0, width, 1.2);
  });
  return { front: paint(w, true), side: paint(d, false) };
}

/** Flames, on the wall of a building by the fountain. */
export const flamesTexture = () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#c9a26c'; c.fillRect(0, 0, 512, 512);
  c.strokeStyle = '#b48d58'; c.lineWidth = 3; for (let y = 0; y < 512; y += 22) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); }
  for (const [grow, color] of [[1, '#1b1512'], [0.9, '#c4241c'], [0.62, '#f0b429']] as const) for (const [x, h, w] of [[90, 330, 80], [220, 450, 110], [360, 380, 90], [450, 280, 70]] as const) {
    const W = w * grow, H = h * grow;
    c.beginPath(); c.moveTo(x - W, 512); c.bezierCurveTo(x - W * 1.3, 512 - H * 0.5, x + W * 0.2, 512 - H * 0.55, x - W * 0.2, 512 - H);
    c.bezierCurveTo(x + W * 0.9, 512 - H * 0.7, x + W * 0.5, 512 - H * 0.4, x + W * 1.1, 512); c.closePath(); c.fillStyle = color; c.fill();
  }
});

/** Letters on a wall. */
export const wordTexture = (text: string, ink: string, paper: string) => canvasTex(1024, 192, (c) => {
  c.fillStyle = paper; c.fillRect(0, 0, 1024, 192);
  c.fillStyle = ink; c.font = "900 130px 'Arial Black', Verdana, sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 512, 102, 980);
});

export const asphaltTexture = () => canvasTex(256, 256, (c) => {
  c.fillStyle = '#7d8084'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) { const a = Math.sin(i * 91.7) * 9999, b = Math.sin(i * 37.3) * 9999; c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(20,22,28,.09)'; c.fillRect((a - Math.floor(a)) * 256, (b - Math.floor(b)) * 256, 3, 3); }
});

/** Small granite setts. One copy covers 2.4 m. */
export const cobbleTexture = () => canvasTex(256, 256, (c) => {
  c.fillStyle = '#8d8779'; c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 16; x++) { const l = 160 + ((x * 7 + y * 13 + 40) % 9) * 5; c.fillStyle = `rgb(${l},${l - 5},${l - 18})`; c.beginPath(); c.roundRect(x * 16 + (y % 2) * 8 + 1, y * 16 + 1, 14, 14, 4); c.fill(); }
});
