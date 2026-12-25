import * as THREE from 'three';
import { toon } from '../toon';

// ============================================================
//  Matraquilhos: a table with rods that move and a ball. Goals at
//  the near (+z) and far end, players along the sides (±x).
//  Bigger than the one in the basement, and not part of any arena.
// ============================================================

const LONG = 1.6, WIDE = 0.9, HIGH = 0.95, SIDE = 0.05;
const PITCH = HIGH - 0.16, ROD_Y = HIGH - 0.045;
const BALL_R = 0.024;
export const HANDLE_X = WIDE / 2 + 0.24;  // where the handles are, from the middle
export const TABLE_END = LONG / 2;

/** From the near goal to the far one: whose rod it is (-1 = the players on the left), and how many men it has. */
const RODS: readonly [team: -1 | 1, men: number][] = [[-1, 1], [-1, 2], [1, 3], [-1, 5], [1, 5], [-1, 3], [1, 2], [1, 1]];
const rodZ = (i: number) => ((3.5 - i) / 8) * (LONG - SIDE * 2);

/** Where the ball is hit, one after the other: the rod, and how far from the middle. The last one: held there, then into the near goal. */
const PASSES: readonly [rod: number, x: number][] = [[4, 0.02], [2, -0.2], [1, 0.14], [3, -0.12], [6, 0.18], [5, -0.16], [4, 0.2], [2, 0.1]];

export interface Play {
  clock: number;
  /** Which pass the ball is on, with fractions: 2.5 = halfway from the third spot to the fourth. */
  pass: number;
  /** 0..1: the last ball, from the rod to the goal. Over 1 = it's in, falling. */
  shot: number;
}

export class TableFootball {
  readonly group = new THREE.Group();
  private readonly ball: THREE.Mesh;
  private readonly rods: THREE.Group[];

  constructor() {
    const box = (w: number, h: number, d: number, color: number, x: number, bottom: number, z: number, line = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
      m.position.set(x, bottom + h / 2, z);
      if (line) { // cartoon outline: the same box a little bigger, seen from inside
        const o = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide }));
        o.scale.set(1 + (2 * line) / w, 1 + (2 * line) / h, 1 + (2 * line) / d);
        m.add(o);
      }
      this.group.add(m);
    };
    const WOOD = 0x7a4a2c, DARK = 0x4a2c1c, LINE = 0xf2f2ee;
    box(WIDE - 0.02, 0.24, LONG - 0.02, DARK, 0, PITCH - 0.24, 0, 0.015);
    box(WIDE - SIDE * 2, 0.01, LONG - SIDE * 2, 0x2f9a4c, 0, PITCH, 0);
    box(WIDE - SIDE * 2, 0.002, 0.012, LINE, 0, PITCH + 0.01, 0);
    for (const s of [-1, 1]) {
      box(SIDE, 0.2, LONG, WOOD, s * (WIDE - SIDE) / 2, HIGH - 0.2, 0, 0.012);
      box(WIDE, 0.2, SIDE, WOOD, 0, HIGH - 0.2, s * (LONG - SIDE) / 2, 0.012);
      const inside = s * (LONG / 2 - SIDE - 0.004);
      box(0.3, 0.125, 0.01, 0xf2f2ee, 0, PITCH + 0.01, inside);                     // the frame of the goal
      box(0.26, 0.105, 0.012, 0x08080a, 0, PITCH + 0.01, inside - s * 0.002);
      box(WIDE - SIDE * 2, 0.002, 0.012, LINE, 0, PITCH + 0.01, s * LONG * 0.3);
      for (const x of [-1, 1]) box(0.1, PITCH - 0.2, 0.1, DARK, x * (WIDE / 2 - 0.08), 0, s * (LONG / 2 - 0.08), 0.012);
    }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.group.add(this.ball);

    const lying = (r: number, length: number) => new THREE.CylinderGeometry(r, r, length, 10).rotateZ(Math.PI / 2);
    const bar = lying(0.009, WIDE + 0.3), grip = lying(0.022, 0.14), steel = toon(0xc4cad2), black = toon(0x17171a);
    const body = new THREE.BoxGeometry(0.042, 0.075, 0.032), legs = new THREE.BoxGeometry(0.03, 0.055, 0.024), head = new THREE.SphereGeometry(0.019, 10, 8);
    const shirts = { [-1]: toon(0xc22a2a), 1: toon(0x2450a8) }, white = toon(0xf7f7f4), skin = toon(0xe3b48c);
    this.rods = RODS.map(([team, men], i) => {
      const g = new THREE.Group();
      g.position.set(0, ROD_Y, rodZ(i));
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, 0); g.add(mesh); };
      add(bar, steel, team * 0.09); add(grip, black, team * HANDLE_X);
      for (let k = 0; k < men; k++) {
        const x = (k - (men - 1) / 2) * ((WIDE - 0.2) / Math.max(men, 3));
        add(body, shirts[team], x, -0.005); add(legs, white, x, -0.066); add(head, skin, x, 0.05);
      }
      this.group.add(g);
      return g;
    });
  }

  /** Every frame. Leaves the ball where it is hit from, and where it goes. */
  play({ clock, pass, shot }: Play, knocks: number) {
    const first = PASSES.length - 1 - knocks, i = Math.min(knocks, Math.floor(pass)), k = Math.min(knocks, pass) - i;
    const [rodA, xA] = PASSES[first + i], [rodB, xB] = PASSES[Math.min(PASSES.length - 1, first + i + 1)];
    const go = Math.max(0, shot), from = rodZ(PASSES[PASSES.length - 1][0]);
    const x = xA + (xB - xA) * k, z = rodZ(rodA) + (rodZ(rodB) - rodZ(rodA)) * k + 0.03;
    if (go > 0) this.ball.position.set(x * (1 - Math.min(1, go)), PITCH + 0.01 + BALL_R, from + (LONG / 2 - SIDE - from) * Math.min(1, go));
    else this.ball.position.set(x, PITCH + 0.01 + BALL_R, z);
    this.ball.visible = go < 1;

    this.rods.forEach((g, r) => {
      const busy = shot > 0 ? 0.25 : 1; // too late to do anything
      g.position.x = Math.sin(clock * 5.2 + r * 2.1) * 0.05 * busy;
      let turn = Math.sin(clock * 11 + r * 1.7) * 0.32 * busy;
      if (r === rodA && i < knocks) turn = swing(k * 2.2, i < knocks ? Math.sign(rodZ(rodB) - rodZ(rodA)) : 1);
      if (i >= knocks && r === rodA) turn = go > 0 ? swing(go, 1) : 0.55 * Math.min(1, (pass - knocks) * 2.5); // winding up for the last one
      if (r === 0 && i >= knocks) g.position.x = -0.12 - 0.05 * Math.min(1, go); // the keeper is on the wrong side
      if (r === 1 && i >= knocks) g.position.x = 0.06;
      g.rotation.x = turn;
    });
  }

  /** The ball, in the group's own coordinates. */
  get ballAt() { return this.ball.position; }
}

/** The kick of a rod: a man's foot is under the rod, so turning it backwards sends the foot towards +z. */
const swing = (k: number, dir: number) => (k < 1 ? -dir * Math.sin(Math.min(1, k) * Math.PI) * 1.1 : 0);
