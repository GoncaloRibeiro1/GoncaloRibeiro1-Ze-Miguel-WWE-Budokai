import * as THREE from 'three';
import type { IController } from '../controller/IController';
import { EventBus } from '../core/EventBus';
import { FixedStep, STEP } from '../core/FixedStep';
import type { Scene } from '../core/Scene';
import { ARRIVE, BELL, CAR } from '../data/drive';
import { CAST, type DriveStep } from '../data/story';
import { Drive, type DriveEvent } from '../model/drive/Drive';
import { Town } from '../model/drive/Town';
import { driveSfx, EngineSound } from '../view/AudioView';
import { ChaseCamera } from '../view/drive/ChaseCamera';
import { DriveHud } from '../view/drive/DriveHud';
import { GuideArrows } from '../view/drive/GuideArrows';
import { TownView } from '../view/drive/TownView';
import { EffectsView, TEX } from '../view/EffectsView';
import { Car, LIVERY } from '../view/specials/car';
import { disposeScene } from '../view/toon';

// ============================================================
//  Story: driving through the town to school, seen from behind and
//  above the car. Owns the drive, its views and the sounds.
// ============================================================

export class DriveScene implements Scene {
  readonly drive: Drive;
  private events = new EventBus<DriveEvent>();
  private scene = new THREE.Scene();
  private camera: ChaseCamera;
  private view: TownView;
  private car: Car;
  private shadow: THREE.Mesh;
  private arrows: GuideArrows;
  private effects: EffectsView;
  private hud!: DriveHud;
  private engine = new EngineSound();
  private clock = new FixedStep();
  private time = 0;
  private lean = 0;    // nose up or down, from accelerating and braking
  private squeal = 0;
  private smoke = 0;   // until the next puff from the tyres
  private told = false;
  private second = 0;  // the last one that ticked

  /** `arrived(clean)`: at the school, stopped. clean = nothing was hit hard. `late`: the bell rang first. */
  constructor(private step: DriveStep, private player: IController, private on: { arrived(clean: boolean): void; late(): void; pause(): void }) {
    const town = new Town();
    this.drive = new Drive(town, this.events);
    this.view = new TownView(this.scene, town, this.drive.traffic);
    this.car = new Car(this.scene, TEX.glow, LIVERY.family);
    this.car.openDoor(0);
    this.car.seat(0, CAST[step.driver].look); this.car.seat(1, CAST[step.passenger].look);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    this.scene.add(this.shadow);
    this.arrows = new GuideArrows(this.scene, town);
    this.effects = new EffectsView(this.scene);
    this.camera = new ChaseCamera(innerWidth / innerHeight, this.drive);
    this.listen();
  }

  private listen() {
    const { events } = this;
    events.on('bump', ({ speed }) => {
      const k = Math.min(1, speed / 12), { pos, dir } = this.drive.car;
      driveSfx.bump(k);
      this.camera.bump(0.35 + k * 0.65);
      this.effects.dust(pos.clone().addScaledVector(dir, 2.2), 5, 1 + k);
      if (k > 0.3) this.effects.spark(pos.clone().addScaledVector(dir, 2.4).setY(pos.y + 0.7), 0xffc24a, 1.4 + k);
    });
    events.on('honk', ({ at }) => driveSfx.honk(Math.max(0, 1 - at.distanceTo(this.drive.car.pos) / 60)));
    events.on('arrived', () => { driveSfx.arrived(); this.hud.over(this.step.done); this.arrows.hide(); });
    events.on('late', () => { driveSfx.bell(); this.hud.over(this.step.tooLate); this.arrows.hide(); });
  }

  enter() {
    this.hud = new DriveHud(this.drive, this.step.objective);
    this.draw(1);
  }

  exit() { this.engine.stop(); this.hud.close(); disposeScene(this.scene); }
  resize(width: number, height: number) { this.camera.cam.aspect = width / height; this.camera.cam.updateProjectionMatrix(); }
  render(renderer: THREE.WebGLRenderer) { renderer.render(this.scene, this.camera.cam); }

  update(dt: number) {
    const it = this.player.read(dt), { drive } = this, { car } = drive;
    if (it.start && !drive.arrived && !drive.late) { this.on.pause(); return; }
    const before = car.speed;
    this.clock.run(dt, () => drive.step(STEP, it));
    this.time += dt;

    const over = drive.arrived || drive.late, braking = over ? 1 : it.brake > 0.05 && car.speed > -0.1 ? it.brake : 0;
    this.car.braking = braking;
    const force = dt > 0 ? Math.max(-12, Math.min(9, (car.speed - before) / dt)) : 0;
    this.lean += (force * 0.0042 - this.lean) * (1 - Math.exp(-7 * dt));
    this.squeal -= dt;
    if (this.squeal <= 0 && (Math.abs(car.slide) > 1 || (braking > 0.7 && car.speed > 9))) { driveSfx.screech(); this.squeal = 0.13; }
    this.smoke -= dt;
    if (this.smoke <= 0 && car.drift > 0.4 && Math.abs(car.slip) > 0.12) {
      const { dir } = car;
      for (const side of [-0.8, 0.8]) this.effects.dust(car.pos.clone().addScaledVector(dir, -1.5).add(new THREE.Vector3(-dir.z * side, 0, dir.x * side)), 1, 1.3);
      this.smoke = 0.035;
    }
    const left = Math.ceil(drive.time);
    if (!over && left <= BELL.hurry && left !== this.second) { this.second = left; driveSfx.tick(); }
    if (!over && drive.lost > 1.4) this.hud.shout('É PARA O OUTRO LADO!', 0.5);
    this.engine.run(Math.min(1, Math.abs(car.speed) / CAR.maxSpeed), over ? 0 : it.gas);
    this.draw(dt);
    if (drive.arrivedFor > ARRIVE.wait && !this.told) { this.told = true; this.on.arrived(drive.bumps === 0); }
    if (drive.lateFor > BELL.wait && !this.told) { this.told = true; this.on.late(); }
  }

  private draw(dt: number) {
    const { car, traffic } = this.drive, { cam } = this.camera;
    this.camera.update(dt);
    this.view.update(dt, cam.position, car.pos, traffic);
    this.car.steer = car.wheel + (car.slip - car.wheel) * car.drift; // drifting, the front wheels point where it's going
    const rough = Math.min(1, Math.abs(car.speed) / 6) * (car.offRoad ? 0.05 : 0.006);
    const hill = Math.atan(car.slope);
    this.car.place(car.pos, car.dir, this.lean + hill, Math.sin(this.time * 47) * rough, car.rolled, 0.35, cam, this.time);
    this.shadow.position.set(car.pos.x, car.pos.y + 0.03, car.pos.z);
    this.shadow.rotation.set(0, -car.heading, hill, 'YXZ');
    this.arrows.update(this.time, this.drive.progress);
    this.effects.update(dt);
    this.hud.update(dt, this.player.device);
  }
}
