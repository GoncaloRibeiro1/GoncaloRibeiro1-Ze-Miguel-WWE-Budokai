import * as THREE from 'three';
import type { FurnitureDef } from '../../data/floorPlan';
import { SEATS, type TableItem } from '../../data/storySets';
import type { FadingPiece } from './FadingPiece';

// ============================================================
//  What the story puts on the dining table, one kind of thing at
//  a time, in front of whoever sits there (SEATS in data/storySets.ts).
//  It becomes part of the table, so it fades with it.
// ============================================================

/** Things on the table, given a spot on it (from its middle, as on the plan). `y` = above the top. */
type Put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => THREE.Mesh;

const WHITE = 0xfbfbf8, BLUE = 0x3b63a8, STEEL = 0xc3c9d0, ORANGE = 0xf29a2e;
const round = (top: number, bottom: number, h: number) => new THREE.CylinderGeometry(top, bottom, h, 24);

export function layTable(p: FadingPiece, table: FurnitureDef, item: TableItem) {
  const turned = table.facing === 'n' ? -1 : 1; // the table's own axes against the plan's
  const put: Put = (g, m, x, y, z) => p.add(g, m, x * turned, table.h + y, z * turned);
  const places = SEATS.map(({ at, dir }) => {
    const x = at[0] - table.x, z = at[1] - table.z, edge = dir[0] ? table.w / 2 : table.d / 2, along = dir[0] ? x : z;
    const inset = (d: number) => Math.sign(along) * (edge - d);
    /** `d`: in from the edge. `s`: to the side of the plate. */
    return (d: number, s: number): [number, number] => (dir[0] ? [inset(d), z + s] : [x + s, inset(d)]);
  });

  switch (item) {
    case 'plates': for (const at of places) {
      const [x, z] = at(0.2, 0);
      put(round(0.145, 0.09, 0.02), p.mat(WHITE), x, 0.012, z);
      put(new THREE.TorusGeometry(0.125, 0.006, 6, 28).rotateX(Math.PI / 2), p.mat(BLUE), x, 0.022, z);
    } break;
    case 'glasses': for (const at of places) {
      const [x, z] = at(0.4, 0.17);
      put(round(0.038, 0.03, 0.12), p.glass(0xbfe3f2, 0.5), x, 0.06, z);
      put(round(0.033, 0.029, 0.07), p.mat(ORANGE), x, 0.038, z);
    } break;
    case 'cutlery': for (const at of places) for (const s of [-1, 1]) {
      const [x, z] = at(0.2, s * 0.19), [x2, z2] = at(0.3, s * 0.19), along = x !== x2;
      put(new THREE.BoxGeometry(along ? 0.2 : 0.016, 0.008, along ? 0.016 : 0.2), p.mat(STEEL), x, 0.008, z);
      put(new THREE.BoxGeometry(along ? 0.06 : 0.03, 0.008, along ? 0.03 : 0.06), p.mat(STEEL), x2, 0.009, z2);
    } break;
    case 'jug':
      put(round(0.055, 0.08, 0.24), p.glass(0xbfe3f2, 0.55), 0.02, 0.12, 0.55);
      put(round(0.055, 0.074, 0.17), p.mat(ORANGE), 0.02, 0.09, 0.55);
      put(new THREE.TorusGeometry(0.06, 0.011, 8, 18), p.mat(0xd7ecf4), 0.1, 0.13, 0.55);
      break;
    case 'bread':
      put(round(0.17, 0.12, 0.07), p.mat(0xa9763f), 0, 0.035, 1.05);
      for (const [x, z] of [[-0.07, 0.02], [0.06, 0.05], [0.01, -0.06]]) put(new THREE.SphereGeometry(0.066, 12, 8), p.mat(0xd99a4e), x, 0.085, 1.05 + z).scale.set(1.25, 0.75, 0.9);
      break;
    case 'dinner':
      for (const at of places) {
        const [x, z] = at(0.2, 0), [x2, z2] = at(0.16, 0.05);
        put(new THREE.SphereGeometry(0.06, 12, 8), p.mat(0xf6efd9), x, 0.03, z).scale.set(1.1, 0.6, 1); // rice
        put(new THREE.SphereGeometry(0.045, 12, 8), p.mat(0x9a5527), x2, 0.03, z2).scale.set(1.3, 0.55, 0.9);
      }
      put(round(0.2, 0.17, 0.13), p.mat(0xc23a2b), 0, 0.065, -0.8); // the pot
      put(round(0.18, 0.18, 0.01), p.mat(0x9a5527), 0, 0.128, -0.8);
      for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.07, 0.025, 0.09), p.mat(0x8e2419), s * 0.22, 0.1, -0.8);
  }
}
