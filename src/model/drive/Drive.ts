import { Vector3 } from 'three';
import type { EventBus } from '../../core/EventBus';
import { RING } from '../../data/config';
import { ARRIVE, BELL, CAR, DRIFT, TRAFFIC } from '../../data/drive';
import { DRIVEWAY } from '../../data/garden';
import { wayOut } from '../arenas/solids';
import { outOfPost, type Out, type Town } from './Town';
import type { Path } from './Path';

// ============================================================
//  Driving to school: our car, the others, how far there is to go.
//  Always the same for the same pedals and wheel.
// ============================================================

export interface Pedals { gas: number; brake: number; steer: number; drift?: boolean }

export type DriveEvent =
  | { type: 'bump'; speed: number }   // how fast it went into it
  | { type: 'honk'; at: Vector3 }
  | { type: 'arrived' }
  | { type: 'late' };                 // the bell rang first

const YAW_MASS = 3.2; // how hard it is to turn the car by pushing one end (m²)

export class CarModel {
  readonly pos = new Vector3(DRIVEWAY.car.x, RING.matY, DRIVEWAY.car.z);
  /** Which way its nose points: 0 = +x, a quarter turn = +z. */
  heading = -Math.PI / 2;
  speed = 0;   // forwards, m/s
  slide = 0;   // sideways, to its right
  wheel = 0;   // the front wheels, radians, + = right
  rolled = 0;  // metres its wheels have turned
  offRoad = false;
  drift = 0;   // 0 = the tyres grip .. 1 = let go
  slope = 0;   // of the road under it, uphill = +

  /** From where the nose points to where it is really going, radians, + = to its right. */
  get slip() { return Math.abs(this.speed) > 1 ? Math.atan2(this.slide, Math.abs(this.speed)) : 0; }
  get dir() { return new Vector3(Math.cos(this.heading), 0, Math.sin(this.heading)); }

  step(dt: number, { gas, brake, steer, drift }: Pedals) {
    const v = this.speed, fast = Math.min(1, Math.abs(v) / CAR.maxSpeed);
    const lock = CAR.steerSlow + (CAR.steerFast - CAR.steerSlow) * fast ** 0.6;
    this.wheel += (steer * lock - this.wheel) * (1 - Math.exp(-CAR.steerRate * dt));

    if (brake > 0.05) this.speed = v > 0 ? Math.max(0, v - CAR.brake * brake * dt) : Math.max(-CAR.reverse * brake, v - CAR.accel * 0.6 * brake * dt);
    else if (gas > 0.05) this.speed = v < 0 ? Math.min(0, v + CAR.brake * gas * dt) : Math.min(CAR.maxSpeed, v + CAR.accel * gas * (1.06 - v / CAR.maxSpeed) * dt);
    else this.speed = Math.sign(v) * Math.max(0, Math.abs(v) - CAR.coast * dt);
    if (Math.abs(this.speed) > 1) this.speed = Math.min(CAR.maxSpeed, this.speed - this.slope * 9.8 * CAR.climb * dt);
    if (this.offRoad && this.speed > CAR.pavementSpeed) this.speed = Math.max(CAR.pavementSpeed, this.speed - CAR.brake * 0.8 * dt);

    const loose = !!drift && this.speed > DRIFT.from, mix = (a: number, b: number) => a + (b - a) * this.drift;
    this.drift += ((loose ? 1 : 0) - this.drift) * (1 - Math.exp(-(loose ? DRIFT.into : DRIFT.out) * dt));
    if (this.speed > 0) this.speed = Math.max(0, this.speed - DRIFT.scrub * this.drift * Math.abs(Math.sin(this.slip)) * dt);

    const turn = mix((this.speed / CAR.wheelbase) * Math.tan(this.wheel), (this.wheel / lock) * DRIFT.turn);
    this.heading += turn * dt;
    this.slide = (this.slide - turn * this.speed * mix(CAR.drift, DRIFT.slide) * dt) * Math.exp(-mix(CAR.grip, DRIFT.grip) * dt);
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    this.pos.x += (c * this.speed - s * this.slide) * dt;
    this.pos.z += (s * this.speed + c * this.slide) * dt;
    this.rolled += this.speed * dt;
  }

  /** Pushed out of something, at one of its circles (`arm` metres ahead of its middle). Returns how fast it was going into it. */
  push(arm: number, { nx, nz, by }: Out): number {
    const c = Math.cos(this.heading), s = Math.sin(this.heading), lever = arm * (c * nz - s * nx);
    const k = by / (1 + (lever * lever) / YAW_MASS);
    this.pos.x += nx * k; this.pos.z += nz * k;
    this.heading += (lever * k) / YAW_MASS;
    const vx = c * this.speed - s * this.slide, vz = s * this.speed + c * this.slide, into = -(vx * nx + vz * nz);
    if (into <= 0) return 0;
    const x = vx + nx * into * 1.25, z = vz + nz * into * 1.25;
    this.speed = x * c + z * s; this.slide = z * c - x * s;
    return into;
  }
}

/** One of the others. */
export interface TrafficCar { readonly path: Path; s: number; speed: number; stun: number; waiting: number; rolled: number; x: number; z: number; dx: number; dz: number }

export class Drive {
  readonly car = new CarModel();
  readonly traffic: readonly TrafficCar[];
  /** Metres of the way behind us. */
  progress = 0;
  arrived = false;
  /** Seconds since then. */
  arrivedFor = 0;
  /** Until the bell. */
  time = BELL.time;
  late = false;
  lateFor = 0;
  /** Seconds going the wrong way. */
  lost = 0;
  bumps = 0; // hard ones
  private sinceBump = 1;

  constructor(readonly town: Town, private events: EventBus<DriveEvent>) {
    this.traffic = town.lanes.flatMap((path, way) => Array.from({ length: TRAFFIC.each }, (_, i): TrafficCar => {
      const s = ((i + (way ? 0.6 : 0.35)) / TRAFFIC.each) * path.length;
      return { path, speed: TRAFFIC.speed, stun: 0, waiting: 0, rolled: 0, ...path.at(s) };
    })).filter((c) => Math.hypot(c.x - DRIVEWAY.gate.x, c.z - DRIVEWAY.gate.z) > 32); // the first corner is free
  }

  get left() { return Math.max(0, this.town.finish - this.progress); }

  step(dt: number, pedals: Pedals) {
    const { car, town } = this;
    if (this.arrived) this.arrivedFor += dt;
    else if (this.late) this.lateFor += dt;
    else if ((this.time -= dt) <= 0) { this.time = 0; this.late = true; this.events.emit({ type: 'late' }); }
    car.offRoad = !town.inGarden(car.pos.x, car.pos.z) && !town.onRoad(car.pos.x, car.pos.z);
    car.slope = town.relief.slope(car.pos.x, car.pos.z, Math.cos(car.heading), Math.sin(car.heading));
    car.step(dt, this.arrived || this.late ? { gas: 0, brake: car.speed > 0 ? ARRIVE.brake / CAR.brake : 0, steer: 0 } : pedals);
    this.sinceBump += dt;
    this.traffic.forEach((c, i) => this.drive(c, i, dt));
    this.collide();
    car.pos.y = RING.matY + town.relief.at(car.pos.x, car.pos.z);

    const at = town.way.nearest(car.pos.x, car.pos.z, this.progress - 45, this.progress + 45);
    this.progress = at.s;
    const along = (Math.cos(car.heading) * at.dx + Math.sin(car.heading) * at.dz) * Math.sign(car.speed);
    this.lost = along < -0.4 && car.speed > 2 ? this.lost + dt : 0;
    // from here it stops by itself, right at the gate
    if (!this.arrived && !this.late && this.left < 4 + Math.max(0, car.speed) ** 2 / (2 * ARRIVE.brake)) { this.arrived = true; this.events.emit({ type: 'arrived' }); }
  }

  private collide() {
    const { car, town } = this;
    let hit = 0;
    for (let pass = 0; pass < 3; pass++) {
      let clear = true;
      for (const arm of CAR.circles) {
        const spot = () => [car.pos.x + Math.cos(car.heading) * arm, car.pos.z + Math.sin(car.heading) * arm] as const;
        const out = town.blocked(...spot(), CAR.radius, wayOut);
        if (out) { clear = false; hit = Math.max(hit, car.push(arm, out)); }
        for (const c of this.traffic) {
          if (Math.abs(c.x - car.pos.x) > 7 || Math.abs(c.z - car.pos.z) > 7) continue;
          const o = outOfPost({ ax: c.x - c.dx * 1.2, az: c.z - c.dz * 1.2, bx: c.x + c.dx * 1.2, bz: c.z + c.dz * 1.2, r: 0.92 }, ...spot(), CAR.radius);
          if (!o) continue;
          clear = false;
          hit = Math.max(hit, car.push(arm, o));
          if (c.stun <= 0) this.events.emit({ type: 'honk', at: new Vector3(c.x, car.pos.y, c.z) });
          c.stun = TRAFFIC.stun; c.speed = 0;
        }
      }
      if (clear) break;
    }
    if (hit < 1.2 || this.sinceBump < 0.25) return;
    this.sinceBump = 0;
    if (hit > CAR.hardBump) this.bumps++;
    this.events.emit({ type: 'bump', speed: hit });
  }

  /** Along its lane: slower in bends, and behind whoever is in front. */
  private drive(c: TrafficCar, i: number, dt: number) {
    const { pos } = this.car;
    c.stun -= dt;
    if (c.s >= c.path.length - 9) { // the end of the road: from the start again, when nobody can see it
      const first = c.path.at(9), far = (p: { x: number; z: number }) => Math.hypot(p.x - pos.x, p.z - pos.z) > TRAFFIC.hidden;
      c.speed = 0;
      if (far(c) && far(first) && this.traffic.every((o) => o === c || o.path !== c.path || Math.abs(o.s - 9) > 12)) { c.s = 9; Object.assign(c, first); }
      return;
    }
    let want = TRAFFIC.speed, blocked = false;
    const bend = c.path.at(c.s + 7), turn = Math.abs(Math.atan2(c.dx * bend.dz - c.dz * bend.dx, c.dx * bend.dx + c.dz * bend.dz)) / 7;
    if (turn > 1e-3) want = Math.min(want, Math.sqrt(TRAFFIC.corner / turn));
    const behind = (x: number, z: number, wide: number) => { // someone there: no faster than there is room for
      const f = (x - c.x) * c.dx + (z - c.z) * c.dz, l = Math.abs((z - c.z) * c.dx - (x - c.x) * c.dz);
      if (f < 0.5 || f > TRAFFIC.sight || l > wide) return false;
      want = Math.min(want, Math.max(0, f - TRAFFIC.gap) * 1.2);
      return f < TRAFFIC.gap + 1.5;
    };
    blocked = behind(pos.x, pos.z, 2.2);
    this.traffic.forEach((o, k) => { if (o !== c && (o.path === c.path || k < i)) behind(o.x, o.z, 1.7); });
    if (c.stun > 0) want = 0;
    c.speed = want > c.speed ? Math.min(want, c.speed + TRAFFIC.accel * dt) : Math.max(want, c.speed - TRAFFIC.brake * dt);
    c.waiting = blocked && c.speed < 0.5 ? c.waiting + dt : 0;
    if (c.waiting > TRAFFIC.patience) { c.waiting = -3; this.events.emit({ type: 'honk', at: new Vector3(c.x, pos.y, c.z) }); }
    c.s += c.speed * dt; c.rolled += c.speed * dt;
    const { x, z, dx, dz } = c.path.at(c.s);
    c.x = x; c.z = z; c.dx = dx; c.dz = dz;
  }
}
