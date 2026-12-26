import * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import type { ArenaDef } from '../../data/arenas';
import { RING } from '../../data/config';
import { groundAt, WALL_THICKNESS, type FloorPlan, type FurnitureDef, type FurnitureKind, type WallDef } from '../../data/floorPlan';
import { DRIVEWAY, ORIGIN } from '../../data/garden';
import type { MatchEvent } from '../../model/events';
import { toon } from '../toon';
import type { ArenaView } from './ArenaView';
import { CraterMarks } from './CraterMarks';
import { FadingPiece } from './FadingPiece';
import { graniteTexture } from './gardenFurniture';
import { softShadowTexture } from './houseArt';
import { drawFurniture } from './houseFurniture';
import { SightLines } from './SightLines';
import { grassTexture, pathTexture, skyTexture } from './tournamentArt';

// ============================================================
//  Outside the house, from the photos in art/planta_casa/jardim.
//  Floors, garden walls and what stands about come from the plan
//  (data/garden.ts). The house itself, the street and the
//  neighbours are only drawn: here, in the house's own coordinates.
//  Whatever is between the camera and people fades, house included.
// ============================================================

const WHITE = 0xfbfbf9, SHADE = 0xe4e7ea, GREY = 0x8d969b, FRAME = 0x596269, PANE = 0x9cc3d6;
const FLOOR_2 = 2.9, ROOF = 6;         // where the upper floor starts and ends
const CRATER_SIZE = 0.8;

export class GardenArenaView implements ArenaView {
  /** The house's (0, 0), at the height of the grass. */
  private group = new THREE.Group();
  private pieces: FadingPiece[] = [];
  private lines = new SightLines(this.pieces);
  private marks: CraterMarks;
  private plan: FloorPlan;
  private furniture = new Map<FurnitureKind, FadingPiece[]>();
  private paving = pathTexture();
  private granite = graniteTexture();

  /** `surroundings` false: only the house and its garden, for whoever draws the rest of the town (view/drive/TownView.ts). */
  constructor(scene: THREE.Scene, events: EventBus<MatchEvent>, def: ArenaDef, surroundings = true) {
    this.plan = def.plan!;
    this.group.position.set(ORIGIN.x, RING.matY, ORIGIN.z);
    scene.add(this.group);
    this.marks = new CraterMarks(scene, events, 100, CRATER_SIZE);
    this.floors();
    for (const w of this.plan.walls) if (w.height) this.fence(w, w.height);
    this.house();
    if (surroundings) this.street();
    for (const f of this.plan.furniture) this.furnish(f);
    for (const p of this.pieces) p.measure();
    if (!surroundings) return;

    scene.background = new THREE.Color(0x8fd0f5);
    scene.fog = new THREE.Fog(0xcdeaf8, 40, 120);
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(74, 32, 16), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false })));
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd3dcc6, 2.2));
    const sun = new THREE.DirectionalLight(0xfffaf0, 1);
    sun.position.set(-9, 14, -8); // on the front of the house, in the morning
    scene.add(sun);
  }

  reset() { this.marks.reset(); }

  take(kind: FurnitureKind) {
    const [piece] = this.furniture.get(kind) ?? [];
    if (piece) this.group.remove(piece.group);
  }

  /** The cars' gate, the second one on the plan, slides along behind the wall. */
  openDriveway(k: number) {
    const { group } = this.furniture.get('gate')![1], { gate } = DRIVEWAY;
    group.position.set(gate.x - ORIGIN.x - k * (gate.width - 0.15), group.position.y, gate.z - ORIGIN.z + 0.2 * Math.min(1, k * 6));
    this.furniture.get('gate')![1].measure();
  }

  update(dt: number, eye: THREE.Vector3, subjects: readonly THREE.Vector3[], focus?: THREE.Vector3) { this.lines.update(dt, eye, subjects, focus); }

  private piece(faded = 0) {
    const p = new FadingPiece(faded);
    this.group.add(p.group);
    this.pieces.push(p);
    return p;
  }

  private mesh(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    this.group.add(o);
    return o;
  }

  /** Lying on the ground, with a texture that covers `size` metres. */
  private flat(x0: number, x1: number, z0: number, z1: number, y: number, m: THREE.Material, size: number) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + (x0 + x1) / 2) / size, (pos.getZ(i) + (z0 + z1) / 2) / size);
    return this.mesh(g, m, (x0 + x1) / 2, y, (z0 + z1) / 2);
  }

  private floors() {
    const grass = toon(0xffffff, { map: grassTexture() }), paving = toon(0xf3e6cf, { map: this.paving }), edge = toon(0xd3ccbd);
    for (const f of this.plan.floors) {
      const x0 = f.x0 - ORIGIN.x, x1 = f.x1 - ORIGIN.x, z0 = f.z0 - ORIGIN.z, z1 = f.z1 - ORIGIN.z;
      this.flat(x0, x1, z0, z1, f.level, f.kind === 'grass' ? grass : paving, f.kind === 'grass' ? 3 : 1.6);
      if (f.level > 0) this.mesh(new THREE.BoxGeometry(x1 - x0, f.level - 0.01, z1 - z0), edge, (x0 + x1) / 2, (f.level - 0.01) / 2, (z0 + z1) / 2);
    }
    // stepping stones: from the porch to the gate, and along the terrace to the back
    const stone = [toon(0xcbbfa6), toon(0xbdb197), toon(0xd6cbb4)];
    let i = 0;
    const put = (x: number, z: number, w: number, d: number) => { this.mesh(new THREE.BoxGeometry(w, 0.03, d), stone[i++ % 3], x, 0.006, z).rotation.y = Math.sin(i * 7) * 0.12; };
    for (let z = -15.3; z < -8.4; z += 0.78) put(-3.75 + Math.sin(z * 3) * 0.12, z, 0.95 + Math.sin(z * 5) * 0.15, 0.62);
    for (let z = -7.6; z < 9.6; z += 0.8) { put(-5.6 + Math.sin(z * 2) * 0.2, z, 0.7 + Math.sin(z * 4) * 0.12, 0.5); if (i % 3) put(-6.5 + Math.sin(z * 5) * 0.2, z + 0.3, 0.55, 0.42); }
  }

  /** A garden wall, one piece for each stretch between its gates. */
  private fence(w: WallDef, height: number) {
    const T = WALL_THICKNESS, gaps = [...(w.doors ?? [])].sort((a, b) => a.at - b.at);
    const [across, along] = w.along === 'x' ? [ORIGIN.z, ORIGIN.x] : [ORIGIN.x, ORIGIN.z];
    let from = w.from - T / 2;
    for (const [to, next] of [...gaps.map((g) => [g.at - g.width / 2, g.at + g.width / 2]), [w.to + T / 2, 0]]) {
      const p = this.piece(), len = to - from, mid = (from + to) / 2 - along, at = w.at - across;
      const slab = (h: number, thick: number, color: number, bottom: number) => (w.along === 'x' ? p.block(len, h, thick, color, mid, bottom, at) : p.block(thick, h, len, color, at, bottom, mid));
      slab(height, T, w.at === this.plan.walls[1].at ? 0xc3c8cb : WHITE, 0);
      slab(0.06, T + 0.06, SHADE, height);
      from = next;
    }
  }

  // ---------------- the house ----------------

  private house() {
    const box = (p: FadingPiece, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color = WHITE) => p.block(x1 - x0, y1 - y0, z1 - z0, color, (x0 + x1) / 2, y0, (z0 + z1) / 2);
    const hall = this.piece(), body = this.piece(), upper = this.piece(), front = this.piece();
    box(hall, -0.56, 7.1, 0, FLOOR_2, -13.1, -7.54);
    box(body, -3, 7.1, 0, FLOOR_2, -7.54, 9.86);
    // upstairs, with the balcony cut out of the corner over the porch
    box(upper, -3, 7.1, FLOOR_2, ROOF, -10.4, 9.86);
    box(front, 0.1, 7.1, FLOOR_2, ROOF, -13.1, -10.4);
    box(front, -3, 0.1, FLOOR_2, FLOOR_2 + 0.25, -13.1, -10.4);
    box(front, -3, 0.1, ROOF - 0.75, ROOF, -13.1, -10.4);
    front.add(new THREE.CylinderGeometry(0.11, 0.11, ROOF - FLOOR_2, 14), front.mat(WHITE), -2.85, (ROOF + FLOOR_2) / 2, -12.95);
    for (const y of [0.4, 0.65, 0.9]) {
      front.add(new THREE.CylinderGeometry(0.025, 0.025, 3, 8).rotateZ(Math.PI / 2), front.mat(GREY), -1.45, FLOOR_2 + 0.25 + y, -13.05);
      front.add(new THREE.CylinderGeometry(0.025, 0.025, 2.7, 8).rotateX(Math.PI / 2), front.mat(GREY), -2.95, FLOOR_2 + 0.25 + y, -11.75);
    }
    for (const x of [1, 4.4]) { const panel = box(upper, x, x + 1.5, ROOF + 0.32, ROOF + 0.38, -9, -8, 0x2b3a55); panel.rotation.x = 0.45; } // solar panels

    // granite: the back wall of the porch, and the side of the house beside the big window
    const stone = (p: FadingPiece, w: number, h: number, x: number, z: number, side: 'n' | 'w') => {
      const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2.4, (uv.getY(i) * h) / 2.4);
      p.add(g, p.mat(0xffffff, this.granite), x, h / 2, z).rotation.y = side === 'n' ? Math.PI : -Math.PI / 2;
    };
    stone(body, 2.44, FLOOR_2, -1.78, -7.56, 'n');
    stone(body, 6.6, FLOOR_2 - 0.2, -3.02, 6.5, 'w');

    // windows. `n`: on the front, `x` along it. `w`: on the garden side, `x` is along z
    const window = (p: FadingPiece, side: 'n' | 'w', x: number, w: number, y: number, h: number, wall: number, pane = PANE) => {
      const [fw, fd, gw, gd] = side === 'n' ? [w, 0.06, w - 0.16, 0.08] : [0.06, w, 0.08, w - 0.16], at = (d: number): [number, number] => (side === 'n' ? [x, wall - d] : [wall - d, x]);
      const [ax, az] = at(0.02);
      p.block(fw, h, fd, FRAME, ax, y, az); p.block(gw, h - 0.16, gd, pane, ax, y + 0.08, az);
      if (w > 1.4) p.block(side === 'n' ? 0.07 : 0.1, h, side === 'n' ? 0.1 : 0.07, FRAME, ax, y, az);
    };
    window(hall, 'n', 0.9, 0.8, 0.25, 2.2, -13.1);
    window(front, 'n', 0.95, 0.6, 3.5, 1.9, -13.1);
    window(upper, 'n', -1.3, 2, 3.15, 2.05, -10.4);
    window(body, 'w', -4.9, 2.6, 0.12, 2.3, -3);
    window(body, 'w', 2.4, 1.5, 1, 1.3, -3);
    window(upper, 'w', -7.6, 1.8, 3.8, 1.4, -3);
    window(upper, 'w', -1.5, 1.8, 3.8, 1.4, -3);
    window(upper, 'w', 5, 1.8, 3.8, 1.4, -3);
    box(body, -4.3, -3, 2.55, 2.72, -6.6, 2.2, SHADE); // concrete canopy over the terrace

    // the front door, on the left of the porch
    hall.block(0.08, 2.35, 1.5, GREY, -0.6, 0, -10.3);
    hall.block(0.1, 2.35, 0.03, FRAME, -0.61, 0, -10.3);
    for (const s of [-1, 1]) hall.block(0.1, 2.4, 0.07, FRAME, -0.6, 0, -10.3 + s * 0.78);
    hall.block(0.06, 0.5, 0.04, 0xdfe4e8, -0.67, 0.85, -10.42);
    hall.block(0.02, 0.02, 1.3, 0x97835f, -0.95, 0, -10.3).scale.x = 30; // doormat
  }

  // ---------------- past the walls ----------------

  private street() {
    const lawn = toon(0x7aa85a), road = toon(0x85888c), kerb = toon(0xc9c5bb), walk = toon(0xe6ddcc, { map: this.paving });
    this.flat(-90, 90, -90, 90, -0.06, lawn, 8);
    this.flat(-90, 90, -27, -18.6, -0.045, road, 8);
    this.flat(-60, 60, -18.5, -16.1, 0, walk, 1.6);
    this.mesh(new THREE.BoxGeometry(120, 0.12, 0.2), kerb, 0, -0.05, -18.55);
    for (let x = -57; x < 60; x += 4) this.flat(x, x + 1.8, -22.9, -22.75, -0.035, kerb, 8);
    // neighbours: white, with tiled roofs
    const home = (x: number, z: number, w: number, d: number, h: number) => {
      this.mesh(new THREE.BoxGeometry(w, h, d), toon(0xf4f1ea), x, h / 2, z);
      this.mesh(new THREE.BoxGeometry(w + 0.7, 0.2, d + 0.7), toon(0xddd6c8), x, h + 0.1, z);
      const roof = this.mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), toon(0xd0703c), x, h + 1.1, z);
      roof.scale.set(w + 0.6, 1.8, d + 0.6);
      for (const side of [-1, 1]) for (const k of [-0.28, 0.28]) {
        this.mesh(new THREE.BoxGeometry(1.4, 1.3, 0.1), toon(0xb9c6cc), x + k * w, h * 0.68, z + side * (d / 2));
        this.mesh(new THREE.BoxGeometry(0.1, 1.3, 1.4), toon(0xb9c6cc), x + side * (w / 2), h * 0.68, z + k * d);
      }
    };
    home(-7, 24, 13, 8, 5.4); home(-23, -5, 11, 14, 5.6); home(-26, 17, 10, 10, 5); home(20, 4, 12, 16, 5); home(-14, -35, 13, 8, 5.6); home(6, -36, 15, 9, 6.4);
    const green = [toon(0x4f9434), toon(0x3f7f2c), toon(0x6aa948)];
    for (let i = 0; i < 26; i++) { // trees all round, and a hill far away
      const a = (i / 26) * Math.PI * 2, r = 36 + (i % 4) * 5, s = 2.4 + (i % 3);
      this.mesh(new THREE.IcosahedronGeometry(s, 1), green[i % 3], Math.cos(a) * r, s * 0.8, Math.sin(a) * r);
    }
    this.mesh(new THREE.SphereGeometry(30, 24, 12), toon(0x6f9a72), -66, -17, -38);
  }

  private furnish(f: FurnitureDef) {
    const p = this.piece(0.12), x = f.x - ORIGIN.x, z = f.z - ORIGIN.z, y = groundAt(this.plan, f.x, f.z) ?? 0;
    drawFurniture(p, f);
    p.group.position.set(x, y, z);
    this.furniture.set(f.kind, [...(this.furniture.get(f.kind) ?? []), p]);
    if (f.kind === 'gate' || f.kind === 'pillar') return;
    const s = f.kind === 'tree' ? 8 : 1.5;
    this.mesh(new THREE.PlaneGeometry(f.w * s, f.d * s).rotateX(-Math.PI / 2), this.shadow, x, y + 0.03, z);
  }

  private shadow = new THREE.MeshBasicMaterial({ map: softShadowTexture(), transparent: true, opacity: 0.45, depthWrite: false });
}
