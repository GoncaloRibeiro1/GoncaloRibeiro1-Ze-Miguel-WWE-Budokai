import * as THREE from 'three';
import type { FurnitureKind } from '../../data/floorPlan';
import { canvasTex } from '../toon';
import type { FadingPiece } from './FadingPiece';
import type { Draw } from './houseFurniture';

// ============================================================
//  What stands in the garden (data/garden.ts), drawn like the
//  furniture in houseFurniture.ts: at (0, 0, 0), front towards +z.
// ============================================================

const GREY = 0x8d969b, GREY_DARK = 0x6e777c, WHITE = 0xf6f6f3, CLAY = 0xc0602f, CLAY_DARK = 0x9a4820;
const LEAF = 0x4f9434, LEAF_LIGHT = 0x74ba4c, LEAF_DARK = 0x3a7328, BARK = 0x6b4a30, FLOWER = 0xd42a4a;

/** Always the same "random" numbers. */
function dice(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

const leaves = (p: FadingPiece, r: number, x: number, y: number, z: number, color: number) => p.add(new THREE.IcosahedronGeometry(r, 1), p.mat(color), x, y, z);

const gate: Draw = (p, W, D, H) => {
  p.block(W, H - 0.06, D, GREY, 0, 0.06, 0);
  p.block(W, 0.05, D + 0.03, GREY_DARK, 0, H - 0.05, 0);
  for (const s of [-1, 1]) p.block(0.06, H, D + 0.03, GREY_DARK, s * (W / 2 - 0.03), 0, 0);
  if (W < 2) for (const s of [-1, 1]) p.block(0.16, 0.03, 0.04, 0xdfe4e8, W / 2 - 0.18, 0.72, s * (D / 2 + 0.03));
};

const pillar: Draw = (p, W, D, H) => { p.block(W, H, D, WHITE, 0, 0, 0); };

const flowerPot: Draw = (p, W, _D, H) => {
  const profile = [[0.55, 0], [0.82, 0.25], [1, 0.6], [0.86, 0.86], [0.7, 0.92], [0.8, 1]].map(([r, y]) => new THREE.Vector2((r * W) / 2, y * H));
  p.add(new THREE.LatheGeometry(profile, 20), p.mat(CLAY));
  p.add(new THREE.TorusGeometry((W / 2) * 0.9, 0.02, 6, 24).rotateX(Math.PI / 2), p.mat(CLAY_DARK), 0, H * 0.72, 0);
  const r = dice(Math.round(W * 1000));
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = r() * W * 0.42, y = H + 0.12 + r() * 0.85;
    leaves(p, 0.13 + r() * 0.1, Math.cos(a) * d, y, Math.sin(a) * d, [LEAF, LEAF_DARK, LEAF_LIGHT][i % 3]);
    p.add(new THREE.SphereGeometry(0.045, 8, 6), p.mat(FLOWER), Math.cos(a) * (d + 0.15), y + 0.05, Math.sin(a) * (d + 0.15));
  }
};

const tree: Draw = (p, W, _D, H) => {
  p.add(new THREE.CylinderGeometry(W * 0.28, W * 0.48, H * 0.62, 8), p.mat(BARK), 0, H * 0.31, 0);
  const r = dice(Math.round(H * 1000));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, d = H * (0.06 + r() * 0.18);
    leaves(p, H * (0.11 + r() * 0.07), Math.cos(a) * d, H * (0.6 + r() * 0.36), Math.sin(a) * d, [LEAF, LEAF_LIGHT, LEAF_DARK][i % 3]);
  }
};

const bush: Draw = (p, W, D, H) => {
  const r = dice(Math.round(W * D * 1000));
  for (let i = 0; i < 12; i++) leaves(p, 0.3 + r() * 0.16, (r() - 0.5) * (W - 0.5), H * (0.2 + r() * 0.5), (r() - 0.5) * (D - 0.5), [LEAF_DARK, LEAF, LEAF_LIGHT][i % 3]);
};

const gardenRail: Draw = (p, W, _D, H) => {
  const n = Math.round(W / 1.5);
  for (let i = 0; i <= n; i++) p.block(0.05, H, 0.05, GREY_DARK, -W / 2 + (W * i) / n, 0, 0);
  for (const y of [0.35, 0.62, H - 0.04]) p.add(new THREE.CylinderGeometry(0.024, 0.024, W, 8).rotateZ(Math.PI / 2), p.mat(GREY), 0, y, 0);
};

/** The low grey building at the back, with dark shutters and a door. */
const annex: Draw = (p, W, D, H) => {
  p.block(W, H - 0.2, D, GREY, 0, 0, 0);
  p.block(W + 0.3, 0.2, D + 0.4, WHITE, 0, H - 0.2, 0.1);
  p.block(W * 0.5, 1.4, 0.04, 0x25292e, -W * 0.18, 0.85, D / 2);
  for (let i = 0; i < 11; i++) p.block(W * 0.5, 0.03, 0.05, 0x40464d, -W * 0.18, 0.9 + i * 0.125, D / 2 + 0.01);
  p.block(0.85, 2.1, 0.05, 0x4c555b, W * 0.32, 0, D / 2);
  p.block(0.03, 0.14, 0.05, 0xdfe4e8, W * 0.32 - 0.33, 1, D / 2 + 0.03);
};

const vines: Draw = (p, W, D, H) => {
  const r = dice(97);
  for (let i = 0; i < 26; i++) leaves(p, 0.16 + r() * 0.16, (r() - 0.5) * W, H * (0.55 + r() * 0.45) - (i % 4 ? 0 : r() * 0.9), (r() - 0.3) * D, [LEAF, LEAF_LIGHT, LEAF_DARK][i % 3]);
};

const lounger: Draw = (p, W, D, H) => {
  const cloth = 0x3a4b55;
  p.block(W - 0.08, 0.04, D * 0.6, cloth, 0, H - 0.06, D * 0.16);
  p.block(W - 0.08, 0.04, D * 0.5, cloth, 0, H + 0.2, -D * 0.27).rotation.x = 0.95;
  for (const s of [-1, 1]) {
    p.block(0.045, 0.045, D * 0.62, WHITE, s * (W / 2 - 0.03), H - 0.06, D * 0.16);
    p.block(0.045, 0.045, D * 0.52, WHITE, s * (W / 2 - 0.03), H + 0.2, -D * 0.27).rotation.x = 0.95;
    for (const z of [-0.15, 0.42]) p.block(0.045, H, 0.045, WHITE, s * (W / 2 - 0.03), 0, z * D);
  }
};

/** A dark estate car, nose towards +z. No make. */
const estateCar: Draw = (p, W, D, H) => {
  const paint = 0x23262c, low = 0.28, belt = 0.86;
  const side = (pts: [number, number][], w: number, m: THREE.Material) => { // an outline seen from the side (along, up), as wide as `w`
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w, bevelEnabled: false });
    return p.add(g.translate(0, 0, -w / 2).rotateY(-Math.PI / 2), m);
  };
  const L = D / 2;
  side([[-L, low], [-L, 0.7], [-L + 0.08, belt], [L * 0.42, belt], [L * 0.9, 0.72], [L, 0.55], [L, low]], W, p.mat(paint));
  side([[-L + 0.1, belt], [-L + 0.32, H], [L * 0.02, H], [L * 0.44, belt]], W - 0.28, p.mat(0x8fb1c4));
  side([[-L + 0.24, H - 0.05], [-L + 0.32, H + 0.02], [L * 0.02, H + 0.02], [L * 0.08, H - 0.05]], W - 0.22, p.mat(paint));
  for (const k of [-0.42, -0.02]) p.block(W - 0.25, H - belt, 0.08, paint, 0, belt, k * L);
  for (const s of [-1, 1]) {
    for (const z of [-0.6, 0.62]) {
      p.add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 20).rotateZ(Math.PI / 2), p.mat(0x101114), s * (W / 2 - 0.08), 0.33, z * L);
      p.add(new THREE.CylinderGeometry(0.2, 0.2, 0.23, 10).rotateZ(Math.PI / 2), p.mat(0xb9c0c8), s * (W / 2 - 0.075), 0.33, z * L);
    }
    p.block(0.36, 0.14, 0.05, 0xf4f7fb, s * (W / 2 - 0.26), 0.56, L);
    p.block(0.3, 0.16, 0.05, 0xb3191f, s * (W / 2 - 0.2), 0.62, -L);
  }
  p.block(0.7, 0.14, 0.04, 0x4d535b, 0, 0.5, L + 0.01);
};

export const GARDEN_DRAW = { gate, pillar, flowerPot, tree, bush, gardenRail, annex, vines, lounger, estateCar } satisfies Partial<Record<FurnitureKind, Draw>>;

/** Rough granite blocks: the porch and the side of the house. One copy covers 2.4 m. */
export function graniteTexture() {
  const r = dice(63), N = 512, rows = 5, h = N / rows;
  const t = canvasTex(N, N, (c) => {
    for (let i = 0; i < rows; i++) for (let k = -1; k < 3; k++) {
      const w = N / 2, x = k * w + (i % 2) * (w / 2), l = r() * 16;
      c.fillStyle = `rgb(${184 + l},${172 + l},${146 + l})`; c.fillRect(x, i * h, w, h);
      c.strokeStyle = '#8f8468'; c.lineWidth = 4; c.strokeRect(x, i * h, w, h);
    }
    for (let i = 0; i < 1600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(70,60,40,.16)' : 'rgba(255,250,230,.2)'; c.fillRect(r() * N, r() * N, 3 + r() * 5, 3); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
