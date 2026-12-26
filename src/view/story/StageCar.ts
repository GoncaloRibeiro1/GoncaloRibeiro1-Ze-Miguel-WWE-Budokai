import * as THREE from 'three';
import { RING } from '../../data/config';
import { DRIVEWAY } from '../../data/garden';
import { CAST, type CarAct } from '../../data/story';
import type { ArenaView } from '../arenas/ArenaView';
import { driveSfx } from '../AudioView';
import { TEX } from '../EffectsView';
import { Car, LIVERY } from '../specials/car';

/** Seconds each thing takes, before the next line. */
const LASTS: Record<CarAct, number> = { door: 0.5, passenger: 0.9, driver: 1.1, start: 1.5, gate: 2.6 };
const NOSE = new THREE.Vector3(0, 0, -1);
const ease = (k: number) => k * k * (3 - 2 * k);

/** The family's car in a cutscene: they get in, it starts, and the gate opens. */
export class StageCar {
  readonly pos = new THREE.Vector3(DRIVEWAY.car.x, RING.matY, DRIVEWAY.car.z);
  private car: Car;
  private act: CarAct | null = null;
  private t = 0;
  private clock = 0;
  private door = 0;
  private running = false;

  constructor(scene: THREE.Scene, private room: ArenaView) {
    room.take?.('estateCar'); // this one can do more
    this.car = new Car(scene, TEX.glow, LIVERY.family);
    this.car.seat(0, null); this.car.seat(1, null);
  }

  get busy() { return this.act !== null && this.t < LASTS[this.act]; }

  perform(act: CarAct) {
    this.act = act;
    this.t = 0;
    if (act === 'door') driveSfx.door(true);
    if (act === 'passenger') { this.car.seat(1, CAST.ze.look); driveSfx.door(false, 0.3); }
    if (act === 'driver') { this.car.seat(0, CAST.zeaugusto.look); driveSfx.door(false, 0.2); }
    if (act === 'start') { this.running = true; driveSfx.start(); }
    if (act === 'gate') driveSfx.gate(LASTS.gate - 0.4);
  }

  update(dt: number, cam: THREE.Camera) {
    this.t += dt; this.clock += dt;
    const { act, t } = this;
    if (act === 'door') this.door = Math.min(1, t / 0.4);
    if (act === 'passenger') this.door = 1 - ease(Math.min(1, t / 0.35));
    if (act === 'gate') this.room.openDriveway?.(ease(Math.min(1, t / (LASTS.gate - 0.3))));
    this.car.openDoor(this.door);
    // it dips when someone sits down, and shivers with the engine on
    const dip = act === 'passenger' || act === 'driver' ? Math.sin(t * 14) * 0.05 * Math.exp(-t * 4) : 0;
    this.car.place(this.pos, NOSE, 0, dip + (this.running ? Math.sin(this.clock * 70) * 0.006 : 0), 0, this.running ? 0.6 : 0, cam, this.clock);
  }
}
