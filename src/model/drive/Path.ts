export interface Spot { x: number; z: number }
/** A place on a path: which way it goes there (unit vector) and how many metres from its start. */
export interface On extends Spot { dx: number; dz: number; s: number }

/** A smooth line on the ground, as points at even distances. */
export class Path {
  readonly length: number;
  private x0 = Infinity; private x1 = -Infinity; private z0 = Infinity; private z1 = -Infinity;

  private constructor(readonly points: readonly Spot[], private readonly step: number) {
    this.length = (points.length - 1) * step;
    for (const { x, z } of points) { this.x0 = Math.min(this.x0, x); this.x1 = Math.max(this.x1, x); this.z0 = Math.min(this.z0, z); this.z1 = Math.max(this.z1, z); }
  }

  /** Through all these points (centripetal Catmull-Rom: no loops, and straight where they are in line). */
  static through(pts: readonly Spot[], step: number): Path {
    const end = (a: Spot, b: Spot): Spot => ({ x: 2 * a.x - b.x, z: 2 * a.z - b.z });
    const p = [end(pts[0], pts[1]), ...pts, end(pts[pts.length - 1], pts[pts.length - 2])], fine: Spot[] = [];
    for (let i = 1; i < p.length - 2; i++) {
      const q = p.slice(i - 1, i + 3), t = [0];
      for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.max(1e-3, Math.sqrt(Math.hypot(q[k].x - q[k - 1].x, q[k].z - q[k - 1].z))));
      const mix = (a: Spot, b: Spot, ta: number, tb: number, at: number): Spot => { const k = (at - ta) / (tb - ta); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; };
      const n = Math.max(2, Math.ceil(Math.hypot(q[2].x - q[1].x, q[2].z - q[1].z) / 0.5));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const at = t[1] + ((t[2] - t[1]) * k) / n;
        const a = mix(q[0], q[1], t[0], t[1], at), b = mix(q[1], q[2], t[1], t[2], at), c = mix(q[2], q[3], t[2], t[3], at);
        fine.push(mix(mix(a, b, t[0], t[2], at), mix(b, c, t[1], t[3], at), t[1], t[2], at));
      }
    }
    // the same line, at even distances
    const out: Spot[] = [fine[0]];
    let left = step;
    for (let i = 1; i < fine.length; i++) {
      let a = fine[i - 1];
      const b = fine[i];
      let d = Math.hypot(b.x - a.x, b.z - a.z);
      while (d >= left) {
        a = { x: a.x + ((b.x - a.x) * left) / d, z: a.z + ((b.z - a.z) * left) / d };
        out.push(a);
        d = Math.hypot(b.x - a.x, b.z - a.z);
        left = step;
      }
      left -= d;
    }
    return new Path(out, step);
  }

  at(s: number): On {
    const k = Math.min(this.points.length - 1.001, Math.max(0, s / this.step)), i = Math.floor(k), a = this.points[i], b = this.points[i + 1], f = k - i;
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, dx: (b.x - a.x) / d, dz: (b.z - a.z) / d, s: k * this.step };
  }

  /** The closest place on it. `from`, `to`: only look at this stretch. */
  nearest(x: number, z: number, from = 0, to = this.length): On {
    let best = Infinity, at = from;
    for (let i = Math.max(0, Math.floor(from / this.step)); i < this.points.length - 1 && i * this.step <= to; i++) {
      const a = this.points[i], b = this.points[i + 1], ux = b.x - a.x, uz = b.z - a.z;
      const k = Math.min(1, Math.max(0, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz)));
      const d = (x - a.x - ux * k) ** 2 + (z - a.z - uz * k) ** 2;
      if (d < best) { best = d; at = (i + k) * this.step; }
    }
    return this.at(at);
  }

  distance(x: number, z: number) { const p = this.nearest(x, z); return Math.hypot(x - p.x, z - p.z); }
  /** Quick: could it be closer than `d`? */
  near(x: number, z: number, d: number) { return x > this.x0 - d && x < this.x1 + d && z > this.z0 - d && z < this.z1 + d; }
}
