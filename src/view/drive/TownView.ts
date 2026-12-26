import * as THREE from 'three';
import { EventBus } from '../../core/EventBus';
import { storyArena } from '../../data/arenas';
import { RING } from '../../data/config';
import { BUILDINGS, type BuildingKind } from '../../data/townBuildings';
import { LANDMARKS, SCHOOL_GATE, toWorld, WOOD } from '../../data/town';
import type { MatchEvent } from '../../model/events';
import type { TrafficCar } from '../../model/drive/Drive';
import type { Spot } from '../../model/drive/Path';
import { dice, type Road, type Town } from '../../model/drive/Town';
import { GardenArenaView } from '../arenas/GardenArenaView';
import { grassTexture, pathTexture, skyTexture } from '../arenas/tournamentArt';
import { toon } from '../toon';
import { asphaltTexture, cobbleTexture, facade } from './facades';
import { Landmarks } from './Landmarks';
import { fence, lamp, trafficCar, treeTop, treeTrunk } from './shapes';

// ============================================================
//  The town, drawn round the roads of model/drive/Town.ts: asphalt,
//  pavements, walls, buildings, trees and the other cars. The house
//  and its garden are the arena's own (GardenArenaView).
//  The ground is painted in layers, one over the other, instead of
//  at different heights: they'd flicker in the distance.
// ============================================================

const FAR = 340;                       // the mist hides everything beyond
const GROUND = -0.06;                  // just under the garden's grass
const LAYER = { land: -20, walk: -16, kerb: -15, road: -14, paint: -13 };
const CAR_COLOURS = [0xf4f4f2, 0x9aa1a8, 0x2c2f36, 0xb3262a, 0x2d5f9e, 0xd8dade, 0x46505a, 0xe0b32e, 0x3f7f6a];
const LEAVES = [0x5b9c3c, 0x4b8a34, 0x6fae48, 0x86b552];
const EDGES = { wall: { color: 0xf3f1ea, h: 0.95, thick: 0.22 }, stone: { color: 0xb5a88f, h: 1, thick: 0.3 }, hedge: { color: 0x4f8a35, h: 0.9, thick: 0.7 } };
const UP = new THREE.Vector3(0, 1, 0);

/** Taken: nothing else is built here. Its front looks along (fx, fz). */
export interface Plot extends Spot { fx: number; fz: number; w: number; d: number }

export class TownView {
  private group = new THREE.Group();
  private garden: GardenArenaView;
  private sky: THREE.Mesh;
  private plots: Plot[] = [];
  private others!: { paint: THREE.InstancedMesh; rest: THREE.InstancedMesh };
  private parkedCount: number;
  private walk = tiled(pathTexture());
  private m = new THREE.Matrix4();
  private turn = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private scene: THREE.Scene, private town: Town, traffic: readonly TrafficCar[]) {
    this.group.position.y = RING.matY;
    scene.add(this.group);
    this.garden = new GardenArenaView(scene, new EventBus<MatchEvent>(), storyArena('garden'), false);
    this.garden.take('estateCar');
    this.garden.openDriveway(1);
    this.parkedCount = town.parked.length;
    this.ground();
    this.reserve();
    this.buildings();
    this.edges();
    this.planting();
    this.furniture();
    this.cars(traffic);

    scene.background = new THREE.Color(0x9fd6f5);
    scene.fog = new THREE.Fog(0xcfe8f5, 110, FAR);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -30;
    scene.add(this.sky);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd3dcc6, 2.2));
    const sun = new THREE.DirectionalLight(0xfffaf0, 1.1);
    sun.position.set(-9, 14, -8);
    scene.add(sun);
  }

  update(dt: number, eye: THREE.Vector3, car: THREE.Vector3, traffic: readonly TrafficCar[]) {
    this.sky.position.set(eye.x, 0, eye.z);
    if (Math.hypot(car.x, car.z) < 70) this.garden.update(dt, eye, [car]);
    traffic.forEach((c, i) => this.putCar(this.parkedCount + i, c, c.dx, c.dz));
    this.others.paint.instanceMatrix.needsUpdate = this.others.rest.instanceMatrix.needsUpdate = true;
  }

  // ---------------- the ground ----------------

  private layer(g: THREE.BufferGeometry, m: THREE.Material, order: number) {
    m.depthWrite = order === LAYER.land; // all of them are checked against the land only, which is a bit lower: a hill still hides what's behind it
    const o = new THREE.Mesh(this.drape(g), m);
    o.renderOrder = order;
    o.position.y = order === LAYER.land ? GROUND - 0.07 : GROUND;
    this.group.add(o);
  }

  /** Laid over the hill. */
  private drape(g: THREE.BufferGeometry) {
    const { position: p } = g.attributes;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + this.town.relief.at(p.getX(i), p.getZ(i)));
    return g;
  }

  /** The land for a kilometre round: small squares where the hill is, big ones elsewhere. */
  private land() {
    const { x, z } = this.town.roundabouts[1], lines = (at: number) => [-1100, -700, -420, ...Array.from({ length: 161 }, (_, i) => (i - 80) * 4), 420, 700, 1100].map((d) => at + d);
    const xs = lines(x), zs = lines(z), n = xs.length, pos: number[] = [], index: number[] = [];
    zs.forEach((pz, j) => xs.forEach((px, i) => {
      pos.push(px, 0, pz);
      if (i && j) { const k = j * n + i; index.push(k - n - 1, k - 1, k - n, k - n, k - 1, k); }
    }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(index);
    return g;
  }

  private ground() {
    const { town } = this, land = tiled(grassTexture()), grey = tiled(asphaltTexture());
    this.layer(planar(this.land(), 9), toon(0xe4ecc8, { map: land }), LAYER.land);
    const strips = (wide: (r: Road, s: number) => number, round: number) => [
      ...town.roads.map((r) => ribbon(r, (s) => wide(r, s))),
      ...town.roundabouts.map((r) => new THREE.CircleGeometry(r.outer + round, 56).rotateX(-Math.PI / 2).translate(r.x, 0, r.z)),
    ];
    const walk = toon(0xe9dfd0, { map: this.walk }), kerb = toon(0xd2cec4), road = toon(0xffffff, { map: grey });
    for (const g of strips((r, s) => r.edge(s), 2.4)) this.layer(planar(g, 1.6), walk, LAYER.walk);
    for (const g of strips((r, s) => r.half(s) + 0.22, 0.22)) this.layer(g, kerb, LAYER.kerb);
    for (const g of strips((r, s) => r.half(s), 0)) this.layer(planar(g, 5), road, LAYER.road);
    for (const r of town.roads) if (r.def.cobbles) this.layer(planar(ribbon(r, (s) => r.half(s), r.def.cobbles), 2.4), toon(0xffffff, { map: tiled(cobbleTexture()) }), LAYER.road + 0.25);
    for (const r of town.roundabouts) this.layer(planar(new THREE.CircleGeometry(r.outer, 56).rotateX(-Math.PI / 2).translate(r.x, 0, r.z), 5), road, LAYER.road + 0.5); // over the cobblestones that start there
    for (const r of town.roads) if (r.def.yellow) for (const side of [-1, 1]) this.layer(ribbon(r, () => 0.07, r.def.yellow, (s) => side * (r.half(s) - 0.28)), toon(0xf2c230), LAYER.paint);
    this.layer(this.markings(), toon(0xf6f6f2), LAYER.paint);
  }

  /** Lines, zebra crossings and parking places. */
  private markings() {
    const quads: THREE.BufferGeometry[] = [];
    const put = (x: number, z: number, dx: number, dz: number, len: number, wide: number) => quads.push(new THREE.PlaneGeometry(len, wide).rotateX(-Math.PI / 2).rotateY(Math.atan2(-dz, dx)).translate(x, 0, z));
    this.town.route.forEach((road) => {
      const { def, path } = road, lines = def.oneWay ? [] : def.median ? [-1, 1].map((k) => k * (def.half - 2.4)) : [0];
      const open = this.town.between(path, 7);
      for (let s = 4; s < path.length - 4; s += 4) {
        const p = path.at(s);
        if (!open.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2)) continue;
        for (const off of lines) put(p.x - p.dz * off, p.z + p.dx * off, p.dx, p.dz, 1.9, 0.14);
        if (def.parking && s > def.parking[0] && s < (def.parking[1] + path.length) % path.length) for (const k of [-1, 1]) { const off = k * (road.half(s) - 1.2); put(p.x - p.dz * off, p.z + p.dx * off, -p.dz, p.dx, 2.2, 0.1); }
      }
      for (const end of [open[0], open[open.length - 1]]) { // a zebra crossing at each roundabout
        if (!this.town.roundabouts.some((r) => Math.hypot(end.x - r.x, end.z - r.z) < r.outer + 12)) continue;
        const p = path.nearest(end.x, end.z), half = road.half(p.s);
        for (let off = -half + 0.6; off < half - 0.3; off += 1) if (!def.median || Math.abs(off) > def.median.half + 0.2) put(p.x - p.dz * off, p.z + p.dx * off, p.dx, p.dz, 3, 0.5);
      }
    });
    return joined(quads);
  }

  // ---------------- what stands beside it ----------------

  /** Where nothing else may be built: the house's garden, the wood, and what is in the photos. */
  private reserve() {
    this.plots.push({ x: 5.4, z: 2, fx: 0, fz: -1, w: 24, d: 34 });
    const marks = new Landmarks(this.group);
    const at = (road: Road, s: number, side: number, w: number, d: number, back = 0.3): Plot => {
      const p = road.path.at(s), out = road.edge(s) + back + d / 2;
      return { x: p.x - p.dz * out * side, z: p.z + p.dx * out * side, fx: p.dz * side, fz: -p.dx * side, w, d };
    };
    const gate = toWorld(SCHOOL_GATE), last = this.town.route[4];
    const school = at(last, last.path.nearest(gate.x, gate.z).s, 1, 62, 36);
    marks.school(school);
    this.plots.push(school);
    for (const l of LANDMARKS) {
      const road = this.town.route.find((r) => r.def.id === l.road)!, { w, d } = Landmarks.SIZE[l.kind], plot = at(road, l.along * road.path.length, l.side, w, d);
      marks[l.kind](plot);
      this.plots.push(plot);
    }
  }

  private buildings() {
    const spots = new Map<BuildingKind, THREE.Matrix4[]>();
    this.town.roads.forEach((road, r) => ([[-1, road.def.left], [1, road.def.right]] as const).forEach(([side, kinds]) => {
      const { path } = road;
      if (!kinds.length) return;
      for (let s = 4, n = r; s < path.length - 4;) {
        const kind = kinds[n % kinds.length], { w, d } = BUILDINGS[kind], p = path.at(s + w / 2);
        const shopping = kind === 'brick' || kind === 'shop' || kind === 'glass' || kind === 'pink' || kind === 'stone' || kind === 'tower';
        let plot: Plot | null = null;
        for (let back = shopping ? 0.05 : 2.5; back < 8 && !plot; back += 1.5) {
          const out = road.edge(p.s) + back + d / 2;
          const at: Plot = { x: p.x - p.dz * out * side, z: p.z + p.dx * out * side, fx: p.dz * side, fz: -p.dx * side, w, d };
          if (this.free(at)) plot = at;
        }
        if (!plot) { s += 3; continue; }
        this.plots.push(plot);
        const list = spots.get(kind) ?? [];
        list.push(new THREE.Matrix4().compose(new THREE.Vector3(plot.x, this.town.relief.at(plot.x, plot.z), plot.z), new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(plot.fx, plot.fz)), new THREE.Vector3(1, 0.93 + dice(s + r * 9) * 0.16, 1)));
        spots.set(kind, list);
        s += w + (shopping ? 0.3 : 2.5 + dice(s) * 3);
        n++;
      }
    }));
    for (const [kind, at] of spots) {
      const { w, d, h, roof } = BUILDINGS[kind], { front, side } = facade(kind);
      const wall = (map: THREE.Texture) => toon(0xffffff, { map }), top = toon(0xbdb8ae), [f, s] = [wall(front), wall(side)];
      this.many(new THREE.BoxGeometry(w, h, d).translate(0, h / 2 + GROUND, 0), [s, s, top, top, f, f], at);
      this.many(new THREE.BoxGeometry(w + 0.1, 3, d + 0.1).translate(0, GROUND - 1.45, 0), toon(0xb9b2a2), at); // its foundations, seen on a slope
      this.many(new THREE.BoxGeometry(w + 0.6, 0.3, d + 0.6).translate(0, h, 0), toon(0xe2dccf), at);
      if (roof) this.many(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(w + 0.8, 2.2, d + 0.8).translate(0, h + 1.25, 0), toon(0xcf6d3a), at);
      else this.many(new THREE.BoxGeometry(3, 1.6, 3).translate(w * 0.2, h + 0.9, 0), toon(0xcfc9bc), at);
    }
  }

  /** Nothing there yet, and no road either. */
  private free(p: Plot) {
    const pts = corners(p);
    if (pts.some(({ x, z }) => this.town.room(x, z).left > 0)) return false;
    return !this.plots.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < (Math.hypot(o.w, o.d) + Math.hypot(p.w, p.d)) / 2 && (pts.some((q) => inside(o, q)) || corners(o).some((q) => inside(p, q))));
  }

  /** Low walls and hedges along the pavements: what the car runs into. */
  private edges() {
    const runs = { wall: [] as THREE.BufferGeometry[], stone: [] as THREE.BufferGeometry[], hedge: [] as THREE.BufferGeometry[] };
    const { town } = this;
    const skip = ({ x, z }: Spot) => town.room(x, z).left > 0.15 || (x > -5 && x < 16.5 && z > -16 && z < -13.5) || inside(this.plots[1], { x, z }, 2.5);
    const line = (pts: Spot[], out: number, kind: keyof typeof EDGES) => { // `out`: which side of the line is behind it
      const { h, thick } = EDGES[kind];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 0.05 || skip(a) || skip(b)) continue;
        const nx = (-(b.z - a.z) / len) * out, nz = ((b.x - a.x) / len) * out;
        runs[kind].push(new THREE.BoxGeometry(len + 0.12, h, thick).rotateY(Math.atan2(-(b.z - a.z), b.x - a.x)).translate((a.x + b.x) / 2 + (nx * thick) / 2, h / 2 + GROUND, (a.z + b.z) / 2 + (nz * thick) / 2));
      }
    };
    for (const road of town.roads) for (const side of [-1, 1]) {
      line(road.path.points.map((q, i) => { const p = road.path.at(i * 3), off = side * road.edge(p.s); return { x: q.x - p.dz * off, z: q.z + p.dx * off }; }), side, road.def.edge);
    }
    for (const r of town.roundabouts) line(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2, d = r.outer + 2.4; return { x: r.x + Math.cos(a) * d, z: r.z + Math.sin(a) * d }; }), -1, 'hedge');
    // the hedge down the middle of the avenue, and the kerb round the trees further on
    town.route.forEach(({ def, path }) => {
      if (!def.median) return;
      const pts = town.between(path, 5), tall = def.median.kind === 'hedge' ? 0.8 : 0.2, gs = pts.slice(1).map((b, k) => {
        const a = pts[k], len = Math.hypot(b.x - a.x, b.z - a.z);
        return new THREE.BoxGeometry(len + 0.1, tall, def.median!.half * 2).rotateY(Math.atan2(-(b.z - a.z), b.x - a.x)).translate((a.x + b.x) / 2, tall / 2 + GROUND, (a.z + b.z) / 2);
      });
      this.group.add(new THREE.Mesh(this.drape(joined(gs)), toon(def.median.kind === 'hedge' ? 0x5a9a3c : 0xcac3b4)));
    });
    for (const kind of ['wall', 'stone', 'hedge'] as const) if (runs[kind].length) this.group.add(new THREE.Mesh(this.drape(joined(runs[kind])), toon(EDGES[kind].color)));
  }

  private planting() {
    const { town } = this, spots: { x: number; z: number; s: number }[] = [];
    const add = (x: number, z: number, s: number) => spots.push({ x, z, s: s * (0.85 + dice(x * 3 + z) * 0.3) });
    town.route.forEach((road) => {
      const { def, path } = road;
      if (def.trees) for (const side of [-1, 1]) for (let s = 8 + (side + 1) * 4; s < path.length; s += def.trees) {
        const p = path.at(s), off = side * (road.edge(s) - 0.3), x = p.x - p.dz * off, z = p.z + p.dx * off;
        if (road.half(s) > 3.5 && town.room(x, z).left < 0.6 && !(Math.abs(x - 2) < 13 && z > -20 && z < 0)) add(x, z, 0.72);
      }
      if (def.median?.kind === 'trees') town.between(path, 7).forEach((p, k) => { if (k % 3 === 1) add(p.x, p.z, 0.85); });
    });
    // the wood
    const [w0, w1] = WOOD;
    for (let i = 0; i < 70; i++) {
      const { x, z } = toWorld([w0[0] + (w1[0] - w0[0]) * dice(i + 0.3), w0[1] + (w1[1] - w0[1]) * dice(i + 500)]);
      if (town.room(x, z).left < -1 && !this.plots.some((p) => inside(p, { x, z }, 1))) add(x, z, 1.25);
    }
    // behind the houses, everywhere
    const all = town.route.flatMap((r) => r.path.points), x0 = Math.min(...all.map((p) => p.x)) - 60, x1 = Math.max(...all.map((p) => p.x)) + 60, z0 = Math.min(...all.map((p) => p.z)) - 60, z1 = Math.max(...all.map((p) => p.z)) + 60;
    for (let i = 0; i < 420; i++) {
      const x = x0 + (x1 - x0) * dice(i + 0.71), z = z0 + (z1 - z0) * dice(i + 900.2);
      if (town.room(x, z).left < -5 && !this.plots.some((p) => inside(p, { x, z }, 2.4))) add(x, z, 1.1);
    }
    // in the middle of the roundabouts
    for (const r of town.roundabouts) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r.island, r.island, 0.3, 40), [toon(0xcfc8b8), toon(r.def.middle === 'shrubs' ? 0x8b8d90 : 0x7fb055), toon(0xcfc8b8)]);
      ring.position.set(r.x, 0.09 + town.relief.at(r.x, r.z), r.z);
      this.group.add(ring);
      const n = r.def.middle === 'park' ? 16 : r.def.middle === 'trees' ? 6 : 0;
      for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.6) / n) * (r.island - 2.6); add(r.x + Math.cos(a) * d, r.z + Math.sin(a) * d, 1); }
      if (r.def.middle === 'fountain') this.fountain(r);
      if (r.def.middle === 'shrubs') for (let i = 0; i < 13; i++) {
        const a = i * 2.4, d = Math.sqrt((i + 0.5) / 13) * (r.island - 1.3), s = 0.7 + dice(i) * 0.5, b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), toon([0x4f8f33, 0x86b84a, 0x3c7030][i % 3]));
        b.position.set(r.x + Math.cos(a) * d, 0.24 + s * 0.45, r.z + Math.sin(a) * d); b.scale.y = 0.75;
        this.group.add(b);
      }
    }
    const at = spots.map(({ x, z, s }) => new THREE.Matrix4().compose(new THREE.Vector3(x, GROUND + town.relief.at(x, z), z), new THREE.Quaternion().setFromAxisAngle(UP, dice(x + z) * 6.28), new THREE.Vector3(s, s, s)));
    const tops = this.many(treeTop(), toon(0xffffff, { vertexColors: true }), at), tint = new THREE.Color();
    at.forEach((_, i) => tops.setColorAt(i, tint.set(LEAVES[Math.floor(dice(i + 0.5) * LEAVES.length)])));
    this.many(treeTrunk(), toon(0xffffff, { vertexColors: true }), at);

    // hills, all round and far away
    const hill = new THREE.MeshBasicMaterial({ color: 0x8fb5a4, fog: false }), c = town.route[2].path.at(200);
    for (let i = 0; i < 9; i++) { const a = i * 0.72 + 0.2, o = new THREE.Mesh(new THREE.SphereGeometry(190, 24, 12), hill); o.scale.y = 0.3 + dice(i) * 0.2; o.position.set(c.x + Math.cos(a) * 690, -14, c.z + Math.sin(a) * 690); this.group.add(o); }
  }

  private fountain({ x, z, island }: Spot & { island: number }) {
    const add = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); this.group.add(o); return o; };
    add(new THREE.CylinderGeometry(island * 0.62, island * 0.66, 0.6, 32), toon(0xd9d3c6), 0.5);
    add(new THREE.CylinderGeometry(island * 0.56, island * 0.56, 0.05, 32), toon(0x6fc3e0), 0.82);
    const water = toon(0xe6f7ff, { transparent: true, opacity: 0.8 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI * 2, d = i === 8 ? 0 : island * 0.36, h = i === 8 ? 3.4 : 2.2, jet = add(new THREE.ConeGeometry(0.26, h, 8).rotateX(Math.PI).translate(0, h / 2, 0), water, 0.8);
      jet.position.x += Math.cos(a) * d; jet.position.z += Math.sin(a) * d;
    }
  }

  private furniture() {
    const { town } = this, lamps: THREE.Matrix4[] = [], fences: THREE.Matrix4[] = [];
    const place = (x: number, z: number, dx: number, dz: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, GROUND + town.relief.at(x, z), z), new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-dz, dx)), new THREE.Vector3(1, 1, 1));
    town.route.forEach((road) => {
      const { def, path } = road, open = town.between(path, 8);
      open.forEach((p, k) => {
        if (k % 10 !== 5) return;
        const { dx, dz, s } = path.nearest(p.x, p.z), off = def.median ? 0 : -(road.half(s) + 0.6), m = place(p.x - dz * off, p.z + dx * off, dx, dz);
        lamps.push(m);
      });
    });
    for (const b of town.barriers) for (let k = -b.half + 1; k < b.half; k += 2.1) fences.push(place(b.x - b.dz * k, b.z + b.dx * k, b.dx, b.dz));
    const colours = () => toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
    this.many(lamp(), colours(), lamps); this.many(fence(), colours(), fences);
  }

  // ---------------- cars ----------------

  private cars(traffic: readonly TrafficCar[]) {
    const { parked } = this.town, n = parked.length + traffic.length, { paint, rest } = trafficCar();
    const make = (g: THREE.BufferGeometry) => { const o = new THREE.InstancedMesh(g, toon(0xffffff, { vertexColors: true }), n); o.frustumCulled = false; this.group.add(o); return o; };
    this.others = { paint: make(paint), rest: make(rest) };
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) this.others.paint.setColorAt(i, c.set(CAR_COLOURS[Math.floor(dice(i * 1.7 + 3) * CAR_COLOURS.length)]));
    parked.forEach((p, i) => this.putCar(i, p, p.dx, p.dz));
  }

  private putCar(i: number, { x, z }: Spot, dx: number, dz: number) {
    const { relief } = this.town;
    this.m.makeRotationFromEuler(this.turn.set(0, Math.atan2(-dz, dx), Math.atan(relief.slope(x, z, dx, dz)))).setPosition(x, GROUND + 0.02 + relief.at(x, z), z);
    this.others.paint.setMatrixAt(i, this.m); this.others.rest.setMatrixAt(i, this.m);
  }

  private many(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], at: readonly THREE.Matrix4[]) {
    const o = new THREE.InstancedMesh(g, m, at.length);
    at.forEach((matrix, i) => o.setMatrixAt(i, matrix));
    this.group.add(o);
    return o;
  }
}

const tiled = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** A strip along a road, `wide(s)` metres to each side. `part`: only from here to there. `off`: with its middle that far to the right of the road's. */
function ribbon({ path }: Road, wide: (s: number) => number, [from, to]: readonly [number, number] = [0, path.length], off: (s: number) => number = () => 0) {
  const pos: number[] = [], index: number[] = [], ACROSS = 6; // in several pieces across too, to follow the hill
  for (let s = from, row = 0; s <= to + 1e-6; s += 3, row++) {
    const p = path.at(s), w = wide(s), o = off(s);
    for (let k = 0; k <= ACROSS; k++) {
      const d = o - w + (2 * w * k) / ACROSS;
      pos.push(p.x - p.dz * d, 0, p.z + p.dx * d);
      if (row && k) { const c = row * (ACROSS + 1) + k, b = c - ACROSS - 1; index.push(b - 1, b, c - 1, b, c, c - 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
}

/** Texture laid flat on the ground, one copy every `size` metres. */
function planar(g: THREE.BufferGeometry, size: number) {
  const { position: p } = g.attributes, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / size; uv[i * 2 + 1] = p.getZ(i) / size; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Many small shapes as one (positions and normals only). */
function joined(gs: readonly THREE.BufferGeometry[]) {
  const pos: number[] = [], normal: number[] = [], index: number[] = [];
  for (const g of gs) {
    const from = pos.length / 3;
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) normal.push(v);
    for (const v of g.index!.array) index.push(v + from);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setIndex(index);
  return out;
}

/** Its outline, and its middle. */
function corners({ x, z, fx, fz, w, d }: Plot): Spot[] {
  return [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [-0.5, 1], [0.5, 1]].map(([a, b]) => ({ x: x + (fz * a * w) / 2 + (fx * b * d) / 2, z: z - (fx * a * w) / 2 + (fz * b * d) / 2 }));
}
function inside({ x, z, fx, fz, w, d }: Plot, q: Spot, margin = 0) {
  const dx = q.x - x, dz = q.z - z;
  return Math.abs(dx * fz - dz * fx) < w / 2 + margin && Math.abs(dx * fx + dz * fz) < d / 2 + margin;
}
