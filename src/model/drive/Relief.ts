import type { Spot } from './Path';

/** The lie of the land: one hill, flat on top and all round it. */
export class Relief {
  private readonly dx: number;
  private readonly dz: number;

  /** `slow`: a place that way the slope is longer. */
  constructor(private top: Spot, slow: Spot, private size: { height: number; flat: number; reach: number; slow: { reach: number } }) {
    const d = Math.hypot(slow.x - top.x, slow.z - top.z);
    this.dx = (slow.x - top.x) / d; this.dz = (slow.z - top.z) / d;
  }

  /** Metres above the street where the house is. */
  at(x: number, z: number): number {
    const { height, flat, reach, slow } = this.size, rx = x - this.top.x, rz = z - this.top.z, r = Math.hypot(rx, rz);
    if (r <= flat) return height;
    const facing = Math.max(0, (rx * this.dx + rz * this.dz) / r), end = reach + (slow.reach - reach) * facing ** 3;
    if (r >= end) return 0;
    const k = (r - flat) / (end - flat);
    return height * (1 - k * k * (3 - 2 * k));
  }

  /** How steep it is that way (unit vector): metres up per metre. */
  slope(x: number, z: number, dx: number, dz: number) { return (this.at(x + dx, z + dz) - this.at(x - dx, z - dz)) / 2; }
}
