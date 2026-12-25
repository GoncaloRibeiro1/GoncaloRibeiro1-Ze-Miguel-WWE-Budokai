import * as THREE from 'three';
import { toon } from '../toon';
import { snookerLegs, type FurnitureDef, type FurnitureKind } from '../../data/floorPlan';
import type { FadingPiece } from './FadingPiece';
import { GARDEN_DRAW } from './gardenFurniture';
import { booksTexture, chessTexture, darkStairsTexture, rugTexture, worktopTexture } from './houseArt';

// ============================================================
//  How each piece of furniture is drawn. All of them stand at
//  (0, 0, 0) with their front towards +z; W = their width, D =
//  their depth, H = height (data/house.ts, data/basement.ts). A new kind: a function here.
// ============================================================

export type Draw = (p: FadingPiece, W: number, D: number, H: number) => void;

export const DARK_WOOD = 0x4a2c1c;
const DARKER = 0x331c11, LIGHTER = 0x5e3a25, BRASS = 0xc9a25e;
const BEIGE = 0xdcc9a6, BEIGE_LIGHT = 0xe9dabb, BEIGE_DARK = 0xc4ae88;
const CREAM = 0xf0e8da, STEEL = 0xb9c0c8, WHITE = 0xf7f7f4;
export const PLASTER = 0xf1e6d2;

const lying = (r: number, length: number, seg = 18) => new THREE.CylinderGeometry(r, r, length, seg); // along y until turned

const sofa: Draw = (p, W, D, H) => {
  const arm = 0.15, inner = W - arm * 3.2, seats = Math.max(1, Math.round(inner / 0.7)), cloth = p.mat(BEIGE);
  p.block(W - 0.1, H - 0.2, D - 0.08, BEIGE_DARK, 0, 0.07, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.block(0.07, 0.08, 0.07, DARKER, x * (W / 2 - 0.1), 0, z * (D / 2 - 0.09));
  for (let i = 0; i < seats; i++) { // cushions, seat and back
    const w = inner / seats, x = -inner / 2 + w * (i + 0.5);
    p.block(w - 0.02, 0.15, D - 0.3, BEIGE_LIGHT, x, H - 0.14, 0.1);
    const back = p.block(w - 0.03, 0.46, 0.17, BEIGE_LIGHT, x, H, -D / 2 + 0.28); back.rotation.x = -0.16;
  }
  p.block(W - 0.16, 0.5, 0.2, BEIGE, 0, H - 0.1, -D / 2 + 0.12);
  p.add(lying(0.1, W - 0.16).rotateZ(Math.PI / 2), cloth, 0, H + 0.4, -D / 2 + 0.12);
  for (const s of [-1, 1]) { // rounded arms: a roll on top of each side
    const x = s * (W / 2 - arm);
    p.block(arm * 1.5, H + 0.02, D - 0.06, BEIGE, x, 0.07, 0);
    p.add(lying(arm, D - 0.02).rotateX(Math.PI / 2), cloth, x, H + 0.13, 0);
    p.add(new THREE.CylinderGeometry(arm * 0.62, arm * 0.62, 0.02, 16).rotateX(Math.PI / 2), p.mat(BEIGE_DARK), x, H + 0.13, D / 2 - 0.005);
  }
};

const dresser: Draw = (p, W, D, H) => {
  p.block(W - 0.06, H - 0.14, D - 0.04, DARK_WOOD, 0, 0.1, -0.01);
  p.block(W, 0.05, D, LIGHTER, 0, H - 0.05, 0);
  p.block(W - 0.02, 0.1, D - 0.02, DARKER, 0, 0, 0);
  const cols = Math.max(2, Math.round(W / 0.75)), w = (W - 0.12) / cols, h = (H - 0.2) / 3;
  for (let i = 0; i < cols; i++) for (let k = 0; k < 3; k++) {
    const x = -W / 2 + 0.06 + w * (i + 0.5), y = 0.12 + h * k;
    p.block(w - 0.04, h - 0.035, 0.02, LIGHTER, x, y, D / 2 - 0.025);
    for (const s of [-1, 1]) p.add(new THREE.SphereGeometry(0.018, 8, 6), p.mat(BRASS), x + s * w * 0.22, y + h / 2 - 0.02, D / 2);
  }
};

const table = (p: FadingPiece, W: number, D: number, H: number, leg: number) => {
  p.block(W, 0.06, D, DARK_WOOD, 0, H - 0.06, 0);
  p.block(W - 0.16, 0.1, D - 0.16, DARKER, 0, H - 0.16, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.block(leg, H - 0.06, leg, DARK_WOOD, x * (W / 2 - leg), 0, z * (D / 2 - leg));
};

const chessTable: Draw = (p, W, D, H) => {
  table(p, W, D, H, 0.09);
  p.block(0.74, 0.03, 0.74, DARKER, 0, H, 0);
  p.add(new THREE.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2), p.mat(0xffffff, chessTexture()), 0, H + 0.032, 0);
  const sq = (0.72 * (512 - 80)) / 512 / 8, tall = [0.075, 0.085, 0.09, 0.115, 0.13, 0.09, 0.085, 0.075];
  const pawn = new THREE.ConeGeometry(0.02, 0.06, 8).translate(0, 0.03, 0), head = new THREE.SphereGeometry(0.014, 8, 6);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const m = p.mat(s > 0 ? 0xf0e2c4 : 0x24140d), x = (i - 3.5) * sq, z = s * 2.5 * sq, back = s * 3.5 * sq;
    p.add(pawn, m, x, H + 0.033, z); p.add(head, m, x, H + 0.095, z);
    p.add(new THREE.CylinderGeometry(0.012, 0.024, tall[i], 8), m, x, H + 0.033 + tall[i] / 2, back); p.add(head, m, x, H + 0.04 + tall[i], back);
  }
};

const diningTable: Draw = (p, W, D, H) => {
  table(p, W, D, H, 0.11);
  p.block(0.42, 0.006, D * 0.72, 0xe9dabb, 0, H, 0); // a runner, and a bowl of fruit
  p.add(new THREE.SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), p.mat(WHITE), 0, H + 0.2, 0);
  for (const [i, c] of [0xe8892b, 0xc93a2c, 0xe8892b, 0x7fa83c].entries()) p.add(new THREE.SphereGeometry(0.068, 12, 8), p.mat(c), Math.cos(i * 1.6) * 0.09, H + 0.2, Math.sin(i * 1.6) * 0.09);
};

const chair: Draw = (p, W, D, H) => {
  for (const x of [-1, 1]) {
    p.block(0.045, H - 0.04, 0.045, DARK_WOOD, x * (W / 2 - 0.04), 0, D / 2 - 0.04);
    p.block(0.045, 1.02, 0.045, DARK_WOOD, x * (W / 2 - 0.04), 0, -D / 2 + 0.03);
  }
  p.block(W, 0.05, D, DARK_WOOD, 0, H - 0.08, 0);
  p.block(W - 0.06, 0.04, D - 0.07, BEIGE, 0, H - 0.03, 0.01);
  for (const y of [0.62, 0.78, 0.92]) p.block(W - 0.08, 0.08, 0.03, LIGHTER, 0, y, -D / 2 + 0.03);
};

const shelf: Draw = (p, W, D, H) => {
  p.block(W, H, D, DARK_WOOD, 0, 0, 0);
  p.add(new THREE.PlaneGeometry(W - 0.1, H - 0.2), p.mat(0xffffff, booksTexture(Math.round(W * 1000) + 3, W)), 0, H / 2 + 0.02, D / 2 + 0.004);
  p.block(W + 0.04, 0.06, D + 0.04, LIGHTER, 0, H - 0.03, 0);
};

const tv: Draw = (p, W, D, H) => {
  dresserLow(p, W, D, H);
  p.block(0.5, 0.03, 0.22, 0x18181c, 0, H, -0.02);
  p.block(0.08, 0.1, 0.05, 0x18181c, 0, H, -0.04);
  p.block(1.28, 0.74, 0.05, 0x101014, 0, H + 0.09, -0.04);
  p.add(new THREE.PlaneGeometry(1.22, 0.68), p.mat(0x1d2633, null, true), 0, H + 0.46, -0.012);
  const shine = new THREE.Shape([[-0.5, -0.34], [-0.2, -0.34], [0.2, 0.34], [-0.1, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)));
  p.add(new THREE.ShapeGeometry(shine), p.mat(0x2c394b, null, true), 0, H + 0.46, -0.008);
};

/** Under the TV: two doors and a shelf. */
const dresserLow: Draw = (p, W, D, H) => {
  p.block(W, H, D, DARK_WOOD, 0, 0, 0);
  p.block(W + 0.04, 0.04, D + 0.02, LIGHTER, 0, H - 0.04, 0);
  for (const s of [-1, 1]) { p.block(W * 0.3, H - 0.16, 0.02, LIGHTER, s * W * 0.32, 0.06, D / 2); p.add(new THREE.SphereGeometry(0.018, 8, 6), p.mat(BRASS), s * W * 0.2, H / 2, D / 2 + 0.02); }
  p.block(W * 0.28, H * 0.5, 0.01, 0x140b07, 0, 0.12, D / 2);
};

/** An old side-by-side hunting gun on two hooks, muzzle up a little. */
const rifle: Draw = (p, W) => {
  const gun = new THREE.Group(), L = W;
  gun.position.set(0, 1.75, 0); gun.rotation.z = 0.12;
  p.group.add(gun);
  const put = (g: THREE.BufferGeometry, color: number, x: number, y: number, z = 0.04) => { const m = new THREE.Mesh(g, p.mat(color)); m.position.set(x, y, z); gun.add(m); };
  for (const y of [0.012, -0.012]) put(lying(0.013, L * 0.62, 10).rotateZ(Math.PI / 2), 0x2b2d33, L * 0.19, y + 0.02);
  put(new THREE.BoxGeometry(L * 0.24, 0.035, 0.04), 0x6b3f22, L * 0.05, -0.012);  // fore-end
  put(new THREE.BoxGeometry(L * 0.13, 0.065, 0.04), 0x8d9199, -L * 0.15, 0.005);   // lock
  const stock = new THREE.Shape([[0, 0.03], [0, -0.025], [-0.12, -0.05], [-0.31, -0.13], [-0.33, 0], [-0.12, 0.015]].map(([x, y]) => new THREE.Vector2(x * L, y)));
  put(new THREE.ExtrudeGeometry(stock, { depth: 0.035, bevelEnabled: false }), 0x6b3f22, -L * 0.2, 0, 0.022);
  put(new THREE.TorusGeometry(0.028, 0.006, 6, 14), 0x2b2d33, -L * 0.14, -0.045);
  for (const x of [-0.2, 0.28]) p.block(0.025, 0.05, 0.09, BRASS, x * L, 1.69 + x * 0.12 * L, 0.02);
};

const rug: Draw = (p, W, D) => { p.add(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), p.mat(0xffffff, rugTexture()), 0, 0.012, 0); };
const doormat: Draw = (p, W, D) => { p.block(W, 0.02, D, 0x7d6a4c, 0, 0, 0); p.block(W - 0.14, 0.024, D - 0.12, 0x97835f, 0, 0, 0); };

/** Cupboards with a marble top. */
const counter: Draw = (p, W, D, H) => {
  p.block(W - 0.04, 0.1, D - 0.1, 0x3a3a3e, 0, 0, -0.03);
  p.block(W - 0.02, H - 0.15, D - 0.05, CREAM, 0, 0.1, -0.015);
  const top = p.mat(0xffffff, worktopTexture());
  p.add(new THREE.BoxGeometry(W, 0.05, D), top, 0, H - 0.025, 0);
  const n = Math.max(1, Math.round(W / 0.6)), w = (W - 0.06) / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + 0.03 + w * (i + 0.5);
    p.block(w - 0.03, H - 0.21, 0.02, 0xf8f2e6, x, 0.13, D / 2 - 0.04);
    p.block(0.16, 0.018, 0.03, STEEL, x, H - 0.16, D / 2 - 0.02);
  }
};

const sinkCounter: Draw = (p, W, D, H) => {
  counter(p, W, D, H);
  const x = -0.75; // under the window
  p.block(0.86, 0.012, 0.48, STEEL, x, H, 0.02);
  for (const s of [-1, 1]) p.block(0.36, 0.006, 0.36, 0x7d858e, x + s * 0.2, H + 0.01, 0.03);
  tap(p, x, H, -D / 2 + 0.1);
};

const tap = (p: FadingPiece, x: number, y: number, z: number) => {
  p.add(new THREE.CylinderGeometry(0.016, 0.02, 0.24, 10), p.mat(STEEL), x, y + 0.12, z);
  p.add(new THREE.CylinderGeometry(0.013, 0.013, 0.18, 10).rotateX(Math.PI / 2), p.mat(STEEL), x, y + 0.24, z + 0.08);
  p.add(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), p.mat(STEEL), x, y + 0.22, z + 0.165);
};

const hobCounter: Draw = (p, W, D, H) => {
  counter(p, W, D, H);
  p.block(0.62, 0.012, 0.5, 0x15151a, 0, H, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.add(new THREE.TorusGeometry(0.08, 0.008, 6, 20).rotateX(Math.PI / 2), p.mat(0x6a6f78), x * 0.15, H + 0.015, z * 0.12);
  p.block(0.6, 0.55, 0.02, 0x22242a, 0, 0.2, D / 2 - 0.03); // oven
  p.block(0.5, 0.02, 0.03, STEEL, 0, 0.68, D / 2 - 0.01);
  p.block(0.66, 0.08, 0.5, STEEL, 0, 1.75, -D / 2 + 0.25); // extractor hood
  p.block(0.26, 1.62, 0.26, STEEL, 0, 1.83, -D / 2 + 0.13);
  for (const s of [-1, 1]) p.block(W / 2 - 0.42, 0.75, 0.34, CREAM, s * (W / 4 + 0.18), 1.6, -D / 2 + 0.17); // cupboards
};

const toilet: Draw = (p, W, D, H) => { // front = +z, the cistern against the wall
  p.block(W * 0.86, 0.4, 0.17, WHITE, 0, H - 0.02, -D / 2 + 0.09);
  p.block(W * 0.9, 0.035, 0.19, 0xe6e6e2, 0, H + 0.38, -D / 2 + 0.09);
  p.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), p.mat(STEEL), 0, H + 0.42, -D / 2 + 0.09);
  const bowl = p.add(new THREE.CylinderGeometry(0.21, 0.13, H - 0.03, 22), p.mat(WHITE), 0, (H - 0.03) / 2, 0.08); bowl.scale.z = 1.22;
  const lid = p.add(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 24), p.mat(0xe6e6e2), 0, H, 0.08); lid.scale.z = 1.22;
};

const basin: Draw = (p, W, D, H) => {
  p.block(W - 0.06, H - 0.16, D - 0.04, DARK_WOOD, 0, 0.1, 0);
  for (const s of [-1, 1]) p.block(W / 2 - 0.08, H - 0.24, 0.02, LIGHTER, (s * (W - 0.06)) / 4, 0.14, D / 2 - 0.02);
  p.block(W, 0.06, D, WHITE, 0, H - 0.06, 0);
  const bowl = p.add(new THREE.CylinderGeometry(0.17, 0.17, 0.006, 24), p.mat(0xcfd6da), 0, H + 0.003, 0.03); bowl.scale.x = 1.3;
  tap(p, 0, H, -D / 2 + 0.06);
  p.block(0.74, 0.86, 0.03, DARKER, 0, 1.2, -D / 2 - 0.0);
  p.add(new THREE.PlaneGeometry(0.66, 0.78), p.mat(0xbcd6e2, null, true), 0, 1.63, -D / 2 + 0.017);
};

const lamp: Draw = (p, _W, D) => {
  p.block(0.05, 0.03, D, DARKER, 0, 2.82, 0);
  for (const s of [-1, 1]) p.block(0.012, 0.66, 0.012, DARKER, 0, 2.84, s * D * 0.3);
  for (const k of [-1, 0, 1]) {
    p.add(new THREE.CylinderGeometry(0.07, 0.17, 0.17, 18, 1), p.mat(BEIGE_LIGHT, null, true), 0, 2.72, k * D * 0.38);
    p.add(new THREE.CircleGeometry(0.15, 18).rotateX(Math.PI / 2), p.mat(0xfff6d8, null, true), 0, 2.632, k * D * 0.38);
  }
};

/** The banister of a flight that climbs 1 m from left to right. */
const railing: Draw = (p, W, D) => {
  const at = (x: number) => (x + W / 2) / W, tilt = Math.atan2(1, W), len = Math.hypot(W, 1);
  const rail = (y: number, h: number, color: number, d = D) => { p.block(len, h, d, color, 0, y + 0.5, 0).rotation.z = tilt; };
  rail(0.86, 0.07, DARK_WOOD); rail(0.02, 0.1, LIGHTER, D * 0.7);
  for (let i = 0; i <= 14; i++) { const x = -W / 2 + 0.08 + ((W - 0.16) * i) / 14; p.block(0.035, 0.85, 0.035, DARK_WOOD, x, at(x) + 0.05, 0); }
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.05), y = s > 0 ? 1 : 0;
    p.block(0.11, 1.02 + y, 0.11, DARKER, x, 0, 0);
    p.add(new THREE.SphereGeometry(0.075, 14, 10), p.mat(LIGHTER), x, 1.07 + y, 0);
  }
};

/** Where the second flight would be: closed in, with a dark opening on the landing. */
const stairwell: Draw = (p, W, D, H) => {
  p.block(W, H, D, PLASTER, 0, 0, 0);
  p.add(new THREE.PlaneGeometry(W - 0.2, 2.3), p.mat(0xffffff, darkStairsTexture(), true), 0, 1 + 1.15, D / 2 + 0.005);
};

const sideTable: Draw = (p, W, D, H) => table(p, W, D, H, 0.05);

const glassTable: Draw = (p, W, D, H) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.block(0.03, H - 0.02, 0.03, STEEL, x * (W / 2 - 0.04), 0, z * (D / 2 - 0.04));
  p.add(new THREE.BoxGeometry(W, 0.02, D), p.glass(0x9fd0cf, 0.45), 0, H - 0.01, 0);
};

const snookerTable: Draw = (p, W, D, H) => {
  const rail = 0.13, cloth = H - 0.03;
  p.block(W - 0.1, 0.2, D - 0.1, DARKER, 0, H - 0.27, 0);
  p.block(W - rail, 0.06, D - rail, 0x1f7a46, 0, cloth - 0.06, 0);
  for (const s of [-1, 1]) { // wooden rails, with the cushions inside them
    p.block(rail, 0.1, D, DARK_WOOD, s * (W - rail) / 2, H - 0.08, 0);
    p.block(W - rail * 2, 0.1, rail, DARK_WOOD, 0, H - 0.08, s * (D - rail) / 2);
    p.block(0.05, 0.04, D - rail * 2, 0x18653a, s * (W / 2 - rail - 0.025), cloth, 0);
    p.block(W - rail * 2, 0.04, 0.05, 0x18653a, 0, cloth, s * (D / 2 - rail - 0.025));
    for (const k of [-1, 0, 1]) {
      const x = s * (W / 2 - (k ? 0.15 : 0.12)), z = k * (D / 2 - 0.15);
      p.add(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20), p.mat(BRASS), x, H + 0.018, z);
      p.add(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 20), p.mat(0x08080a), x, H + 0.022, z);
    }
  }
  const legs = toon(DARK_WOOD); // not one of the piece's own: they stay when the table fades, because the ball of Futebol de Cave hits them
  for (const { x, z } of snookerLegs(W, D)) p.add(new THREE.CylinderGeometry(0.075, 0.05, H - 0.2, 12), legs, x, (H - 0.2) / 2, z);
  const R = 0.032, ball = new THREE.SphereGeometry(R, 14, 10), put = (color: number, x: number, z: number) => p.add(ball, p.mat(color), x, cloth + R, z);
  p.block(W - rail * 2 - 0.1, 0.002, 0.012, 0xd9e8dc, 0, cloth, -D * 0.27); // the baulk line and its three colours
  put(0xe2c22c, 0.22, -D * 0.27); put(0x7a4523, 0, -D * 0.27); put(0x1f7d3c, -0.22, -D * 0.27);
  put(0x2451b5, 0, 0); put(0xe58aa6, 0, D * 0.22); put(0x141416, 0, D * 0.4); put(0xf8f4e8, 0.1, -D * 0.33);
  for (let row = 0; row < 5; row++) for (let i = 0; i <= row; i++) put(0xb3191f, (i - row / 2) * R * 2.05, D * 0.22 + R * 2.1 + row * R * 1.8);
  p.add(new THREE.CylinderGeometry(0.006, 0.014, 1.4, 8).rotateX(Math.PI / 2 - 0.02), p.mat(0xc99a5c), 0.5, cloth + 0.05, -D * 0.12).rotation.y = 0.12;
};

/** Matraquilhos: goals on the left and right, rods from front to back. */
const tableFootball: Draw = (p, W, D, H) => {
  const side = 0.05, pitch = H - 0.16, rods = H - 0.05;
  p.block(W - 0.02, 0.2, D - 0.02, DARK_WOOD, 0, pitch - 0.2, 0);
  p.block(W - side * 2, 0.01, D - side * 2, 0x2f8a4a, 0, pitch, 0);
  for (const s of [-1, 1]) {
    p.block(W, 0.2, side, LIGHTER, 0, H - 0.2, s * (D - side) / 2);
    p.block(side, 0.2, D, LIGHTER, s * (W - side) / 2, H - 0.2, 0);
    p.block(0.01, 0.1, 0.24, 0x0c0c0e, s * (W / 2 - side - 0.004), pitch + 0.01, 0); // goal
    p.block(0.012, 0.002, D - side * 2, 0xf2f2ee, s * W * 0.28, pitch + 0.01, 0);
    for (const z of [-1, 1]) p.block(0.09, H - 0.3, 0.09, DARKER, s * (W / 2 - 0.07), 0, z * (D / 2 - 0.07));
  }
  p.block(0.012, 0.002, D - side * 2, 0xf2f2ee, 0, pitch + 0.01, 0);
  p.add(new THREE.SphereGeometry(0.018, 10, 8), p.mat(WHITE), 0.03, pitch + 0.028, 0.06);
  const body = new THREE.BoxGeometry(0.03, 0.075, 0.036), legs = new THREE.BoxGeometry(0.02, 0.05, 0.028), head = new THREE.SphereGeometry(0.017, 8, 6);
  [1, 2, 3, 5, 5, 3, 2, 1].forEach((men, i) => {
    const team = [0, 0, 1, 0, 1, 0, 1, 1][i], x = ((i - 3.5) / 8) * (W - side * 2), out = team ? 1 : -1; // each team holds its rods on its own side
    p.add(lying(0.008, D + 0.24, 8).rotateX(Math.PI / 2), p.mat(STEEL), x, rods, out * 0.08);
    p.add(lying(0.018, 0.12, 10).rotateX(Math.PI / 2), p.mat(0x17171a), x, rods, out * (D / 2 + 0.2));
    for (let k = 0; k < men; k++) {
      const z = (k - (men - 1) / 2) * ((D - 0.2) / Math.max(men, 3));
      p.add(body, p.mat(team ? 0x2450a8 : 0xc22a2a), x, rods - 0.005, z); p.add(legs, p.mat(WHITE), x, rods - 0.065, z); p.add(head, p.mat(0xe3b48c), x, rods + 0.047, z);
    }
  });
};

/** The TV from upstairs, with a PS2 standing next to it and its two controllers. */
const tvPs2: Draw = (p, W, D, H) => {
  tv(p, W, D, H);
  const x = W / 2 - 0.14, black = 0x15161b;
  p.block(0.13, 0.02, 0.2, 0x2a4fb0, x, H, -0.05); // its blue stand
  p.block(0.08, 0.3, 0.2, black, x, H + 0.02, -0.05);
  for (const k of [-0.018, 0.004, 0.026]) p.block(0.004, 0.28, 0.004, 0x3a3d47, x + k, H + 0.03, 0.05);
  p.block(0.012, 0.05, 0.004, 0x4f86ff, x - 0.028, H + 0.24, 0.051);
  for (const px of [x - 0.14, x - 0.36]) {
    p.block(0.1, 0.025, 0.05, black, px, H, 0.15);
    for (const s of [-1, 1]) {
      p.add(new THREE.SphereGeometry(0.026, 10, 8), p.mat(black), px + s * 0.05, H + 0.018, 0.155);
      p.add(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 10), p.mat(0x33353e), px + s * 0.022, H + 0.032, 0.17);
    }
  }
};

/** A wooden roller hockey stick on two hooks, its curved end to the right. */
const hockeyStick: Draw = (p, W) => {
  const y = 1.75, r = 0.13, bend = W / 2 - r;
  p.block(W - r, 0.04, 0.024, 0xc8975a, -r / 2, y - 0.02, 0.05);
  p.block(W * 0.24, 0.048, 0.032, 0x1c1c20, -W * 0.38, y - 0.024, 0.05); // grip
  const hook = new THREE.Shape(); // bends down and back a little
  hook.absarc(0, 0, r + 0.02, Math.PI / 2, -Math.PI / 3, true); hook.absarc(0, 0, r - 0.045, -Math.PI / 3, Math.PI / 2, false);
  p.add(new THREE.ExtrudeGeometry(hook, { depth: 0.03, bevelEnabled: false, curveSegments: 20 }), p.mat(0xb9864a), bend, y - r, 0.035);
  p.block(0.06, 0.044, 0.028, 0xb3191f, W * 0.2, y - 0.022, 0.05);
  for (const x of [-W * 0.18, W * 0.27]) p.block(0.025, 0.05, 0.09, BRASS, x, y - 0.06, 0.03);
};

const DRAW: Record<FurnitureKind, Draw> = {
  sofa, chessTable, dresser, diningTable, chair, shelf, tv, rifle, rug, counter, sinkCounter, hobCounter, toilet, basin, railing, stairwell, doormat, lamp,
  snookerTable, tableFootball, tvPs2, hockeyStick, glassTable, sideTable,
  ...GARDEN_DRAW,
};

const TURN = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

export function drawFurniture(p: FadingPiece, f: FurnitureDef) {
  const across = f.facing === 'n' || f.facing === 's';
  DRAW[f.kind](p, across ? f.w : f.d, across ? f.d : f.w, f.h);
  p.group.rotation.y = TURN[f.facing];
}
