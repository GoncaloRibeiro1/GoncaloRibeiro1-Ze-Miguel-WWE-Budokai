import * as THREE from 'three';
import { toon } from '../toon';
import { flamesTexture, wordTexture } from './facades';
import { box as boxShape, merged, type Part } from './shapes';
import type { Plot } from './TownView';

// ============================================================
//  The buildings there is only one of, from the photos. Each is
//  built at (0, 0) with its front towards +z, in a plot of its SIZE.
// ============================================================

type Box = (w: number, h: number, d: number, color: number, x: number, bottom: number, z: number) => void;
const WHITE = 0xf7f6f1, PANE = 0x6f8c9a, BLACK = 0x23262b;

export class Landmarks {
  static readonly SIZE = { fireStation: { w: 26, d: 13 }, mural: { w: 18, d: 13 }, corner: { w: 17, d: 13 }, roundSite: { w: 26, d: 26 } };

  constructor(private parent: THREE.Object3D) {}

  private build({ x, z, fx, fz }: Plot) {
    const g = new THREE.Group();
    g.position.set(x, -0.06, z);
    g.rotation.y = Math.atan2(fx, fz);
    this.parent.add(g);
    const parts: Part[] = [];
    const box: Box = (w, h, d, color, bx, bottom, bz) => { parts.push([boxShape(w, h, d, bx, bottom, bz), color]); };
    /** All the boxes as one: the school's fence alone has a hundred. */
    const done = () => { g.add(new THREE.Mesh(merged(parts), toon(0xffffff, { vertexColors: true }))); };
    const sign = (map: THREE.Texture, w: number, h: number, sx: number, y: number, sz: number) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon(0xffffff, { map }));
      o.position.set(sx, y, sz);
      g.add(o);
      return o;
    };
    return { g, box, sign, done };
  }

  /** White blocks, the gate under a concrete canopy, a black fence and two flags. */
  school(plot: Plot) {
    const { box, sign, done } = this.build(plot), front = plot.d / 2;
    box(26, 0.05, 20, 0xddd8cd, 0, 0, front - 10); box(62, 0.05, 4.4, 0xddd8cd, 0, 0, front - 2);
    const block = (x: number, z: number, w: number, d: number, h: number) => {
      box(w, h, d, WHITE, x, 0, z);
      box(w + 0.3, 0.3, d + 0.3, 0xd9d8d2, x, h, z);
      for (let k = -w / 2 + 2; k < w / 2 - 1; k += 3.6) for (let y = 1.2; y < h - 1.6; y += 3.3) box(2.5, 1.5, 0.12, PANE, x + k + 0.6, y, z + d / 2);
    };
    block(-19, -5, 22, 11, 7.4); block(19, -5, 22, 11, 7.4); block(0, -12, 18, 9, 7.4);
    // the porter's booth, the canopy
    box(6.5, 4, 5, WHITE, -8.2, 0, front - 5.6); box(1.6, 1.5, 0.12, PANE, -7, 1.3, front - 3.1);
    box(17, 0.7, 5.6, 0xeceae3, -2.8, 4, front - 5.4);
    box(0.7, 4, 4.6, WHITE, 5.2, 0, front - 5.6);
    sign(wordTexture('ESCOLA', '#2b2f35', '#eceae3'), 3.4, 0.62, 0.8, 4.35, front - 2.58);
    // the fence, with the gate open in the middle
    const bars: [number, number][] = [[-30.5, -11.5], [5.6, 30.5]];
    for (const [a, b] of bars) {
      box(b - a, 0.5, 0.3, WHITE, (a + b) / 2, 0, front - 4);
      box(b - a, 0.07, 0.07, BLACK, (a + b) / 2, 2.1, front - 4); box(b - a, 0.07, 0.07, BLACK, (a + b) / 2, 0.7, front - 4);
      for (let x = a; x <= b; x += 0.5) box(0.05, 1.7, 0.05, BLACK, x, 0.5, front - 4);
    }
    for (const x of [-3.6, 3.9]) for (let k = 0; k < 6; k++) box(0.05, 2.2, 0.05, BLACK, x, 0.05, front - 5.4 - k * 0.45);
    box(3.4, 1.3, 0.08, 0x4fae4a, 10, 0.75, front - 3.8); box(0.7, 0.7, 0.1, 0xffd23c, 10.8, 1.15, front - 3.78); // a poster the pupils painted
    for (const [x, color] of [[14, 0x2f8a45], [16.5, 0x2456a8]]) { box(0.1, 8, 0.1, 0xd5dade, x, 0, front - 6.5); box(1.7, 1.1, 0.04, color, x + 0.9, 6.7, front - 6.5); }
    done();
  }

  /** Red doors, two engines looking out, and the tower. */
  fireStation(plot: Plot) {
    const { box, sign, done } = this.build(plot);
    box(26, 6.4, 11, 0x9b3a30, 0, 0, -1);
    box(26.4, 1.3, 11.6, 0xc4261e, 0, 5.2, -0.9);
    for (const x of [-8, 0, 8]) {
      box(6.4, 4.5, 0.2, 0x1d2126, x, 0, 4.5);
      box(3, 2.6, 0.5, 0xd2281e, x, 0.6, 4.6); box(2.6, 0.9, 0.1, 0xbfd6e0, x, 2, 4.9); box(3, 0.35, 0.1, 0xf4d23a, x, 0.95, 4.9); box(1, 0.2, 0.2, 0x3e7bff, x, 3.2, 4.8);
    }
    sign(wordTexture('BOMBEIROS', '#ffffff', '#c4261e'), 7, 1.05, 0, 5.85, 4.92);
    box(2.2, 17, 2.2, 0xd8d3c8, 10.5, 0, -5);
    done();
  }

  /** The one with the flames painted on it. */
  mural(plot: Plot) {
    const { box, sign, done } = this.build(plot);
    box(18, 11, 12, 0x8c6a5c, 0, 0, 0);
    box(18.3, 0.5, 12.3, 0xc4362c, 0, 11, 0);
    for (let k = 0; k < 4; k++) box(3.2, 2, 0.12, PANE, -6 + k * 4, 7.6, 6);
    sign(flamesTexture(), 9, 5, -4, 4.7, 6.08); // its fire is only paint
    box(18, 2.4, 0.3, 0x2b3036, 0, 0, 6);
    for (const x of [-6, -2, 2, 6]) box(3, 1.8, 0.1, 0x9fbdca, x, 0.3, 6.15);
    box(8, 0.8, 0.4, 0xc4261e, 4.6, 2.6, 6.2);
    done();
  }

  /** The yellow house on the square, with green shutters. */
  corner(plot: Plot) {
    const { g, box, done } = this.build(plot);
    box(16, 7.6, 12, 0xeedc93, 0, 0, 0); box(16.5, 0.35, 12.5, 0xd8cfb4, 0, 7.6, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), toon(0xc9683a));
    roof.scale.set(17, 2.6, 13); roof.position.y = 9.2; g.add(roof);
    const sides: [number, number, boolean][] = [];
    for (let k = -6; k <= 6; k += 3) sides.push([k, 6, true]);
    for (let k = -4; k <= 4; k += 4) { sides.push([-8, k, false]); sides.push([8, k, false]); }
    for (const [x, z, face] of sides) for (const y of [0.4, 4.5]) box(face ? 1.5 : 0.14, 2.3, face ? 0.14 : 1.5, y > 1 ? 0x2f5d3c : 0xe06a2c, x, y, z);
    box(15, 0.15, 1, 0xd8cfb4, 0, 4.2, 6.4); box(15, 0.9, 0.06, 0x2b3a33, 0, 4.35, 6.85);
    done();
  }

  /** The round building that is never finished, behind its hoardings. */
  roundSite(plot: Plot) {
    const { g, box, done } = this.build(plot);
    const ring = (r: number, h: number, y: number, color: number) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 36), toon(color)); o.position.set(0, y + h / 2, -1); g.add(o); };
    for (const y of [3.2, 7, 10.8, 14.4]) ring(10.6, 0.5, y, 0xbab6ac);
    ring(6.4, 14.4, 0, 0x4a4d50);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; box(0.55, 14.4, 0.55, 0xc9c5ba, Math.cos(a) * 9.7, 0, -1 + Math.sin(a) * 9.7); }
    for (let i = 0; i < 9; i++) box(2.8, 2.2, 0.1, i % 2 ? 0xe9ecee : 0xd9dde0, -11.6 + i * 2.9, 0, plot.d / 2 - 0.2);
    box(1, 26, 1, 0xe3a21c, 11, 0, -10); box(26, 0.8, 0.8, 0xe3a21c, 4, 25, -10); // the crane
    done();
  }
}
