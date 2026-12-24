import * as THREE from 'three';
import { RING } from '../../data/config';
import type { ArenaDef } from '../../data/arenas';
import { DOOR_HEIGHT, groundAt, levelAt, WALL_THICKNESS, type DoorDef, type FloorDef, type FloorPlan, type FurnitureDef, type FurnitureKind, type WallDef } from '../../data/floorPlan';
import type { EventBus } from '../../core/EventBus';
import type { MatchEvent } from '../../model/events';
import { toon } from '../toon';
import type { ArenaView } from './ArenaView';
import { CraterMarks } from './CraterMarks';
import { FadingPiece } from './FadingPiece';
import { darkPlanks, gardenTexture, marbleTexture, MARBLE_SIZE, oakPlanks, paintingTexture, PLANKS_SIZE, softShadowTexture, tileTexture, TILE_SIZE } from './houseArt';
import { DARK_WOOD, drawFurniture, PLASTER } from './houseFurniture';

// ============================================================
//  Inside a building, built from its floor plan (data/house.ts, data/basement.ts).
//  Whatever stands between the camera and the fighters fades out,
//  so the camera can go round them in the smallest room. Ceilings
//  only show from below.
//  Furniture is in houseFurniture.ts, textures in houseArt.ts.
// ============================================================

const WALL_TOP = 3.5;
const SKIRTING = 0.1;    // stays when its wall fades: you still see where the room ends
const CRATER_SIZE = 0.6; // rooms are small
const STAIRS = 5;        // steps in the flight, before the landing
const FURNITURE_LEFT = 0.12; // how much shows of furniture in the way

export class HouseArenaView implements ArenaView {
  /** The main floor is at y = 0 in here. */
  private group = new THREE.Group();
  private marks: CraterMarks;
  private pieces: FadingPiece[] = [];
  private plan: FloorPlan;
  private furniture = new Map<FurnitureKind, FadingPiece[]>();
  private garden = gardenTexture();
  private shadow = new THREE.MeshBasicMaterial({ map: softShadowTexture(), transparent: true, opacity: 0.45, depthWrite: false });
  private targets: THREE.Vector3[] = [];
  private around: THREE.Vector3[] = [];

  constructor(scene: THREE.Scene, events: EventBus<MatchEvent>, def: ArenaDef) {
    this.plan = def.plan!;
    scene.background = new THREE.Color(0x1a1413);
    this.group.position.y = RING.matY;
    scene.add(this.group);
    this.marks = new CraterMarks(scene, events, 100, CRATER_SIZE);

    this.floors();
    this.ceilings();
    for (const w of this.plan.walls) this.wall(w);
    for (const f of this.plan.furniture) this.furnish(f);
    for (const p of this.pieces) p.measure();

    scene.add(new THREE.HemisphereLight(0xfffaf0, 0xc9a988, 1.7));
    const sun = new THREE.DirectionalLight(0xffeccb, 1.5);
    sun.position.set(-6, 12, 8);
    scene.add(sun);
  }

  reset() { this.marks.reset(); }

  take(kind: FurnitureKind) {
    for (const p of this.furniture.get(kind) ?? []) this.group.remove(p.group);
  }

  update(dt: number, eye: THREE.Vector3, subjects: readonly THREE.Vector3[], focus?: THREE.Vector3) {
    // head, chest and feet of each, and a bit to both sides
    let n = 0;
    const target = (x: number, y: number, z: number) => { (this.targets[n++] ??= new THREE.Vector3()).set(x, y, z); };
    for (const s of subjects) {
      const dx = s.x - eye.x, dz = s.z - eye.z, d = Math.hypot(dx, dz) || 1, sx = (-dz / d) * 0.28, sz = (dx / d) * 0.28;
      for (const y of [0.15, 1, 1.85]) target(s.x, s.y + y, s.z);
      for (const k of [-1, 1]) target(s.x + sx * k, s.y + 1, s.z + sz * k);
    }
    if (focus) { // about as wide as an armchair with someone asleep in it
      const dx = focus.x - eye.x, dz = focus.z - eye.z, d = Math.hypot(dx, dz) || 1;
      for (const k of [-1.2, -0.6, 0, 0.6, 1.2]) target(focus.x - (dz / d) * k, focus.y, focus.z + (dx / d) * k);
    }
    this.targets.length = n;
    // the space between them, and a little past each one
    if (subjects.length === 2) [-0.2, 0.25, 0.5, 0.75, 1.2].forEach((k, i) => {
      const at = (this.around[i] ??= new THREE.Vector3()).lerpVectors(subjects[0], subjects[1], k);
      at.y += 1;
    });
    for (const p of this.pieces) p.update(dt, eye, this.targets, this.around);
  }

  // ---------------- floors and ceilings ----------------

  private mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }

  private floors() {
    const dark = toon(0xffffff, { map: darkPlanks() }), oak = toon(0xffffff, { map: oakPlanks() }), marble = toon(0xffffff, { map: marbleTexture() }), tile = toon(0xffffff, { map: tileTexture() });
    const edge = toon(DARK_WOOD);
    const flat = (f: FloorDef, y: number, m: THREE.Material, size: number) => {
      const g = new THREE.BufferGeometry(), { x0, x1, z0, z1 } = f;
      g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      // boards run along z; the same ones go on into the next room
      g.setAttribute('uv', new THREE.Float32BufferAttribute([[z0, x0], [z1, x0], [z1, x1], [z0, x1]].flat().map((v) => v / size), 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      this.mesh(g, m);
    };
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
      this.mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), edge, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

    for (const f of this.plan.floors) {
      const { x0, x1, z0, z1, level } = f;
      switch (f.kind) {
        case 'marble': flat(f, level, marble, MARBLE_SIZE); break;
        case 'tile': flat(f, level, tile, TILE_SIZE); break;
        case 'wood': flat(f, level, oak, PLANKS_SIZE); break;
        case 'darkWood':
          flat(f, level + (level > 0 ? 0.001 : 0), dark, PLANKS_SIZE);
          if (level > 0) box(x0, x1, 0, level, z0, z1);
          break;
        case 'stairs': for (let i = 0; i < STAIRS; i++) {
          // each tread sticks out a bit on its lower side
          const alongX = f.rise!.axis === 'x', up = f.rise!.to > level, from = alongX ? x0 : z0, w = ((alongX ? x1 : z1) - from) / STAIRS, a = from + w * i;
          const y = alongX ? levelAt(f, a + w / 2, z0) : levelAt(f, x0, a + w / 2), low = a - (up ? 0.03 : 0), high = a + w + (up ? 0 : 0.03);
          if (alongX) { box(a, a + w, 0, y - 0.03, z0, z1); box(low, high, y - 0.03, y, z0, z1); }
          else { box(x0, x1, 0, y - 0.03, a, a + w); box(x0, x1, y - 0.03, y, low, high); }
        } break;
        case 'step': { // one step half way, and the edge of the floor above it
          const to = f.rise!.to;
          box(x0, x1, level, (level + to) / 2, z0, z1);
          if (f.rise!.axis === 'x') box(x1 - 0.03, x1, level, to + 0.004, z0, z1); else box(x0, x1, level, to + 0.004, z1 - 0.03, z1);
        }
      }
    }
  }

  private ceilings() {
    const white = toon(0xfbf6ec);
    for (const { x0, x1, z0, z1, y0, y1 } of this.plan.ceilings) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z1], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]); // facing down: from above you look right through it
      g.computeVertexNormals();
      this.mesh(g, white);
    }
  }

  // ---------------- walls ----------------

  private wall(w: WallDef) {
    const p = new FadingPiece(0), T = WALL_THICKNESS;
    const first = w.from - T / 2 + 0.01, last = w.to + T / 2 - 0.01; // ends just inside the wall it meets
    // built along x, then turned: local x = along the wall, local +z = the +x / +z side of it
    if (w.along === 'x') p.group.position.z = w.at;
    else { p.group.position.x = w.at; p.group.rotation.y = Math.PI / 2; p.group.scale.x = -1; }
    this.group.add(p.group);
    this.pieces.push(p);

    const skirting = toon(DARK_WOOD), sunk = this.lowest(w);
    const outline = new THREE.Shape().moveTo(first, sunk); // one piece, with the doorways cut out
    const run = (a: number, b: number) => {
      const len = b - a + 0.03, s = this.mesh(new THREE.BoxGeometry(w.along === 'x' ? len : T + 0.03, SKIRTING - sunk, w.along === 'x' ? T + 0.03 : len), skirting);
      s.position.set(w.along === 'x' ? (a + b) / 2 : w.at, (SKIRTING + sunk) / 2, w.along === 'x' ? w.at : (a + b) / 2);
    };
    let start = first;
    for (const d of [...(w.doors ?? [])].sort((a, b) => a.at - b.at)) {
      run(start, d.at - d.width / 2);
      outline.lineTo(d.at - d.width / 2, sunk).lineTo(d.at - d.width / 2, DOOR_HEIGHT);
      start = d.at + d.width / 2;
      outline.lineTo(start, DOOR_HEIGHT).lineTo(start, sunk);
      this.door(p, d);
    }
    run(start, last);
    outline.lineTo(last, sunk).lineTo(last, WALL_TOP).lineTo(first, WALL_TOP);
    p.add(new THREE.ExtrudeGeometry(outline, { depth: T, bevelEnabled: false }), p.mat(PLASTER), 0, 0, -T / 2);

    for (const at of w.windows ?? []) this.window(p, at, this.inside(w, at));
    (w.pictures ?? []).forEach(({ at, side }, i) => {
      p.block(1.02, 0.72, 0.03, DARK_WOOD, at, 1.4, side * (T / 2 + 0.015));
      this.panel(p, 0.9, 0.6, p.mat(0xffffff, paintingTexture(i + Math.round(Math.abs(w.at)))), at, 1.76, side * (T / 2 + 0.034), side);
    });
  }

  /** How low the floor is beside a wall: it goes down that far. */
  private lowest(w: WallDef) {
    let y = 0;
    for (let at = w.from + 0.2; at < w.to; at += 0.5) for (const s of [-0.3, 0.3])
      y = Math.min(y, (w.along === 'x' ? groundAt(this.plan, at, w.at + s) : groundAt(this.plan, w.at + s, at)) ?? 0);
    return y;
  }

  /** Which side of an outside wall is indoors. */
  private inside(w: WallDef, at: number) { return (w.along === 'x' ? groundAt(this.plan, at, w.at + 0.4) : groundAt(this.plan, w.at + 0.4, at)) === null ? -1 : 1; }

  /** Something flat on one side of a wall. */
  private panel(p: FadingPiece, w: number, h: number, m: THREE.Material, x: number, y: number, z: number, side: number) {
    p.add(new THREE.PlaneGeometry(w, h), m, x, y, z).rotation.y = side > 0 ? 0 : Math.PI;
  }

  private door(p: FadingPiece, d: DoorDef) {
    const T = WALL_THICKNESS, deep = T + 0.06, L = d.at - d.width / 2, R = d.at + d.width / 2, frame = 0x3b2114;
    // the frame goes round the opening, not into it
    p.block(0.09, DOOR_HEIGHT + 0.09, deep, frame, L - 0.03, 0, 0);
    p.block(0.09, DOOR_HEIGHT + 0.09, deep, frame, R + 0.03, 0, 0);
    p.block(d.width, 0.09, deep, frame, d.at, DOOR_HEIGHT, 0);
    if (d.kind === 'open') return;

    p.block(d.width, DOOR_HEIGHT, 0.1, DARK_WOOD, d.at, 0, 0);
    const leaves = d.kind === 'front' ? 2 : 1, w = d.width / leaves;
    for (const side of [-1, 1]) {
      for (let i = 0; i < leaves; i++) for (const [y, h] of [[0.18, 0.75], [1.08, 1.08]]) p.block(w - 0.24, h, 0.02, 0x5e3a25, L + w * (i + 0.5), y, side * 0.055);
      p.block(0.05, 0.16, 0.03, 0xc9a25e, d.kind === 'front' ? d.at + 0.07 : R - 0.09, 0.96, side * 0.06);
      p.block(0.14, 0.025, 0.03, 0xc9a25e, d.kind === 'front' ? d.at + 0.12 : R - 0.13, 1.05, side * 0.09);
    }
    if (d.kind === 'front') { p.block(0.02, DOOR_HEIGHT, 0.115, 0x24130b, d.at, 0, 0); return; }
    // locked: a bar across it and a big padlock, on both sides
    for (const side of [-1, 1]) {
      const z = side * 0.13;
      p.block(d.width + 0.16, 0.09, 0.03, 0x6a7078, d.at, 1.3, z);
      p.block(0.2, 0.18, 0.06, 0xd9a521, d.at, 1.1, z + side * 0.03);
      p.add(new THREE.TorusGeometry(0.065, 0.016, 8, 16, Math.PI), p.mat(0xc3c8ce), d.at, 1.28, z + side * 0.03);
      p.block(0.03, 0.07, 0.065, 0x2a1c08, d.at, 1.15, z + side * 0.03);
    }
  }

  private window(p: FadingPiece, at: number, side: number) {
    const W = 1.5, H = 1.3, Y = 1.05, z = side * (WALL_THICKNESS / 2), white = 0xfdfbf5;
    this.panel(p, W, H, p.mat(0xffffff, this.garden, true), at, Y + H / 2, z + side * 0.006, side);
    for (const y of [Y - 0.06, Y + H - 0.02]) p.block(W + 0.16, 0.08, 0.06, white, at, y, z + side * 0.02);
    for (const x of [-W / 2 - 0.02, 0, W / 2 + 0.02]) p.block(x ? 0.08 : 0.05, H, 0.05, white, at + x, Y, z + side * 0.02);
    p.block(W + 0.3, 0.04, 0.16, white, at, Y - 0.08, z + side * 0.07);
    p.block(W + 0.9, 0.03, 0.03, DARK_WOOD, at, Y + H + 0.16, z + side * 0.1);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) // curtains, in folds
      p.add(new THREE.CylinderGeometry(0.055, 0.065, H + 0.45, 8), p.mat(i % 2 ? 0xdccaa9 : 0xe9dabb), at + s * (W / 2 + 0.36 - i * 0.09), Y + H / 2 - 0.06, z + side * 0.1);
  }

  // ---------------- furniture ----------------

  private furnish(f: FurnitureDef) {
    const p = new FadingPiece(f.kind === 'stairwell' ? 0 : FURNITURE_LEFT), y = groundAt(this.plan, f.x, f.z) ?? 0;
    drawFurniture(p, f);
    this.furniture.set(f.kind, [...(this.furniture.get(f.kind) ?? []), p]);
    p.group.position.set(f.x, f.kind === 'stairwell' || f.kind === 'railing' ? 0 : y, f.z);
    this.group.add(p.group);
    if (f.kind !== 'rug' && f.kind !== 'doormat') this.pieces.push(p);
    if (f.ghost || f.h > 3) return;
    this.mesh(new THREE.PlaneGeometry(f.w * 1.55, f.d * 1.55 > f.d + 1 ? f.d + 0.7 : f.d * 1.55).rotateX(-Math.PI / 2), this.shadow, f.x, y + 0.008, f.z);
  }
}
