import { DRIVEWAY, GARDEN } from '../../data/garden';
import type { Rect } from '../../data/floorPlan';
import { HILL, ROUNDABOUTS, ROUTE, SCHOOL_GATE, SIDE_ROADS, toWorld, type RoadDef, type RoundaboutDef } from '../../data/town';
import { solidsOf } from '../arenas/solids';
import { Path, type Spot } from './Path';
import { Relief } from './Relief';

// ============================================================
//  The town as something to drive in: where the roads are, what is
//  in the way and which way to go. Built once from data/town.ts;
//  the view draws the very same thing.
// ============================================================

const ROAD_STEP = 3;
/** A road, and how wide it is `s` metres from its start: to the kerb, the pavement, and where cars drive. */
export class Road {
  readonly path: Path;
  /** The most room it ever takes, to each side. */
  readonly most: number;

  constructor(readonly def: RoadDef) {
    this.path = Path.through(def.points.map(toWorld), ROAD_STEP);
    this.most = Math.max(...(def.widths ?? [def]).map((w) => w.half + w.walk));
  }

  half(s: number) { return this.width('half', s); }
  walk(s: number) { return this.width('walk', s); }
  lane(s: number) { return this.width('lane', s); }
  /** From the middle to the far side of the pavement. */
  edge(s: number) { return this.half(s) + this.walk(s); }

  private width(what: 'half' | 'walk' | 'lane', s: number) {
    const { widths } = this.def;
    if (!widths) return this.def[what];
    const i = widths.findIndex((w) => w.at > s);
    if (i <= 0) return widths[i ? widths.length - 1 : 0][what];
    const a = widths[i - 1], b = widths[i];
    return a[what] + ((b[what] - a[what]) * (s - a.at)) / (b.at - a.at);
  }
}
export interface Roundabout extends Spot { def: RoundaboutDef; outer: number; island: number }
/** Something solid: everything closer than `r` to the line from a to b. */
export interface Post { ax: number; az: number; bx: number; bz: number; r: number }
export interface Parked extends Spot { dx: number; dz: number }
export interface Barrier extends Spot { dx: number; dz: number; half: number }
/** How to get out of something: which way and how far. */
export interface Out { nx: number; nz: number; by: number }

const ROUNDABOUT_WALK = 2.4;
const GATE_ROOM = 2.6; // out in the street, in front of the gate, still counts as the gate
const IN = GARDEN.walls[1].at; // the garden's walls: the far side…
const FRONT = DRIVEWAY.gate.z;  // …and the street's

/** 0..1, always the same for the same number. */
export const dice = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export class Town {
  readonly route: readonly Road[] = ROUTE.map((def) => new Road(def));
  readonly sides: readonly Road[] = SIDE_ROADS.map((def) => new Road(def));
  readonly roads: readonly Road[] = [...this.route, ...this.sides];
  readonly roundabouts: readonly Roundabout[] = ROUNDABOUTS.map((def) => ({ ...toWorld(def.at), def, outer: def.outer, island: def.island }));
  readonly relief: Relief;
  readonly barriers: readonly Barrier[];
  readonly parked: readonly Parked[];
  readonly posts: readonly Post[];
  /** The other cars' way there, and back. */
  readonly lanes: readonly [Path, Path];
  /** Ours: from the garden to the school's gate. */
  readonly way: Path;
  readonly finish: number;
  private readonly solids: readonly Rect[];

  constructor() {
    const place = (id: string) => this.roundabouts.find((r) => r.def.id === id)!;
    this.relief = new Relief(place(HILL.top), place(HILL.slow.towards), HILL);
    this.barriers = [
      ...this.sides.map((r) => this.across(r, r.def.closed!)),
      this.across(this.route[0], 6), this.across(this.route[4], this.route[4].path.length - 6), // …and both ends of the way
    ];
    this.parked = this.route.filter((r) => r.def.parking).flatMap((r) => this.park(r));
    this.posts = [
      ...this.roundabouts.map(({ x, z, island }) => ({ ax: x, az: z, bx: x, bz: z, r: island })),
      ...this.barriers.map((b) => ({ ax: b.x - b.dz * b.half, az: b.z + b.dx * b.half, bx: b.x + b.dz * b.half, bz: b.z - b.dx * b.half, r: 0.35 })),
      ...this.parked.map((p) => ({ ax: p.x - p.dx * 1.2, az: p.z - p.dz * 1.2, bx: p.x + p.dx * 1.2, bz: p.z + p.dz * 1.2, r: 0.92 })),
      ...this.route.flatMap(({ def, path }) => {
        if (!def.median) return [];
        const pts = this.between(path, 5), r = def.median.half;
        return pts.slice(1).map((b, k) => ({ ax: pts[k].x, az: pts[k].z, bx: b.x, bz: b.z, r }));
      }),
    ];
    // the last street is one way: whoever comes the other way comes in at the last roundabout
    const back = [...this.route.filter((r) => !r.def.oneWay), this.sides.find((r) => r.def.lane > 0)!].reverse();
    this.lanes = [this.lane(this.route, false), this.lane(back, true)];
    // out through the gate, then along with the others
    const { car, gate } = DRIVEWAY, there = this.lanes[0].points;
    this.way = Path.through([
      { x: car.x, z: car.z }, { x: car.x + 0.3, z: car.z - 2.5 }, { x: gate.x - 0.7, z: gate.z + 2.6 }, { x: gate.x + 0.2, z: gate.z - 0.6 }, { x: gate.x + 3, z: gate.z - 3.7 },
      ...there.filter((p, i) => i % 3 === 0 && (p.x > gate.x + 9 || p.z > 40 || i > 150)),
    ], 2);
    this.finish = this.way.nearest(...xz(toWorld(SCHOOL_GATE))).s;
    this.solids = solidsOf({ ...GARDEN, furniture: GARDEN.furniture.filter((f) => f.kind !== 'estateCar' && !(f.kind === 'gate' && f.w === gate.width)) });
  }

  /** Metres from this spot to where nobody can drive (negative: beyond it), and the way back. */
  room(x: number, z: number): { left: number; nx: number; nz: number } {
    let best = { left: -Infinity, nx: 0, nz: 0 };
    const offer = (half: number, dx: number, dz: number) => {
      const d = Math.hypot(dx, dz), left = half - d;
      if (left > best.left) best = { left, nx: d > 1e-6 ? -dx / d : 1, nz: d > 1e-6 ? -dz / d : 0 };
    };
    for (const { x: cx, z: cz, outer } of this.roundabouts) offer(outer + ROUNDABOUT_WALK, x - cx, z - cz);
    for (const road of this.roads) {
      if (!road.path.near(x, z, road.most - Math.min(0, best.left) + 1)) continue;
      const p = road.path.nearest(x, z);
      offer(road.edge(p.s), x - p.x, z - p.z);
    }
    return best;
  }

  /** Is this spot on the asphalt (or in the garden, which is slow anyway)? */
  onRoad(x: number, z: number) {
    if (this.roundabouts.some((r) => Math.hypot(x - r.x, z - r.z) < r.outer)) return true;
    return this.roads.some((r) => { if (!r.path.near(x, z, r.most)) return false; const p = r.path.nearest(x, z); return Math.hypot(x - p.x, z - p.z) < r.half(p.s); });
  }

  inGarden(x: number, z: number) { return z > FRONT && z < 20 && x > IN && x < 16; }
  private atGate(x: number, z: number) { return Math.abs(x - DRIVEWAY.gate.x) < DRIVEWAY.gate.width / 2 && z > FRONT - GATE_ROOM && z <= FRONT; }

  /** How to get something round out of whatever it is in, or null. */
  blocked(x: number, z: number, r: number, wayOut: (s: Rect, x: number, z: number, r: number) => Out | null): Out | null {
    let worst: Out | null = null;
    const offer = (o: Out | null) => { if (o && o.by > (worst?.by ?? 1e-4)) worst = o; };
    if (Math.hypot(x, z) < 40) for (const s of this.solids) offer(wayOut(s, x, z, r));
    if (!this.inGarden(x, z) && !this.atGate(x, z)) {
      const { left, nx, nz } = this.room(x, z);
      if (left < r) offer({ nx, nz, by: r - left });
    }
    for (const p of this.posts) offer(outOfPost(p, x, z, r));
    return worst;
  }

  /** A road of the way without the roundabouts at its ends (and `extra` metres more). */
  between(path: Path, extra: number): Spot[] {
    return path.points.filter((p) => this.roundabouts.every((r) => Math.hypot(p.x - r.x, p.z - r.z) > r.outer + extra));
  }

  private across(road: Road, s: number): Barrier { const p = road.path.at(s); return { x: p.x, z: p.z, dx: p.dx, dz: p.dz, half: road.edge(s) }; }

  private park(road: Road): Parked[] {
    const { def, path } = road, cars: Parked[] = [], [from, to] = def.parking!;
    for (const side of [-1, 1]) for (let s = from; s < (to < 0 ? path.length + to : to); s += 6.3) {
      const p = path.at(s), off = side * (road.half(s) - 1.15), x = p.x - p.dz * off, z = p.z + p.dx * off;
      if (dice(s * side + def.half) < 0.42 || this.sides.some((r) => r.path.distance(x, z) < r.most + 3)) continue;
      cars.push({ x, z, dx: p.dx * side, dz: p.dz * side });
    }
    return cars;
  }

  /** All the way on the right-hand side, round the roundabouts the right way (anticlockwise, seen from above). */
  private lane(along: readonly Road[], back: boolean): Path {
    const roads = along.map((r) => {
      const pts = this.between(r.path, 3).map((p) => { const { dx, dz, s } = r.path.nearest(p.x, p.z), k = r.lane(s) * (back ? -1 : 1); return { x: p.x - dz * k, z: p.z + dx * k }; });
      return back ? pts.reverse() : pts;
    });
    const rounds = [...this.roundabouts];
    if (back) rounds.reverse();
    const pts: Spot[] = [];
    roads.forEach((road, i) => {
      pts.push(...road.filter((_, k) => k % 3 === 0 || k === road.length - 1));
      const c = rounds[i], next = roads[i + 1]?.[0];
      if (!c || !next) return;
      const last = road[road.length - 1], r = (c.outer + c.island) / 2 + 0.4;
      const from = Math.atan2(last.z - c.z, last.x - c.x), to = Math.atan2(next.z - c.z, next.x - c.x), turn = (from - to + Math.PI * 4) % (Math.PI * 2);
      const ease = Math.min(0.42, turn / 3), n = Math.max(1, Math.round((turn - ease * 2) / 0.32));
      for (let k = 0; k <= n; k++) { const a = from - ease - ((turn - ease * 2) * k) / n; pts.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r }); }
    });
    return Path.through(pts, 2);
  }
}

const xz = (p: Spot): [number, number] => [p.x, p.z];

export function outOfPost(p: Post, x: number, z: number, r: number): Out | null {
  const ux = p.bx - p.ax, uz = p.bz - p.az, len = ux * ux + uz * uz;
  const k = len ? Math.min(1, Math.max(0, ((x - p.ax) * ux + (z - p.az) * uz) / len)) : 0;
  const nx = x - p.ax - ux * k, nz = z - p.az - uz * k, d = Math.hypot(nx, nz);
  if (d >= p.r + r) return null;
  return d > 1e-6 ? { nx: nx / d, nz: nz / d, by: p.r + r - d } : { nx: 1, nz: 0, by: p.r + r };
}
