import { clampStick, emptyIntent, type IController, type Intent } from './IController';

// Merges several devices into one: a single player on keyboard OR pad,
// and menus, where anyone can navigate.
// Parts must be camera-space (keyboard, pad); the result is too.
export class CombinedController implements IController {
  private parts: IController[];
  private lastUsed: IController;

  constructor(...parts: IController[]) { this.parts = parts; this.lastUsed = parts[0]; }

  /** The one last touched. */
  get device() { return this.lastUsed.device; }

  read(dt: number): Intent {
    const it = emptyIntent();
    let best = 0;
    for (const p of this.parts) {
      const r = p.read(dt); // read every part so each one keeps its own edge state
      const len = Math.hypot(r.x, r.y);
      if (len > 0.5 || r.tapped.length || Object.values(r).includes(true)) this.lastUsed = p;
      if (len > best) { best = len; it.x = r.x; it.y = r.y; } // strongest stick wins
      it.punch ||= r.punch; it.kick ||= r.kick; it.ki ||= r.ki; it.jump ||= r.jump; it.dash ||= r.dash;
      it.block ||= r.block; it.charge ||= r.charge; it.ascend ||= r.ascend; it.descend ||= r.descend;
      it.transform ||= r.transform;
      it.kickHeld ||= r.kickHeld;
      it.gas = Math.max(it.gas, r.gas); it.brake = Math.max(it.brake, r.brake);
      if (Math.abs(r.steer) > Math.abs(it.steer)) it.steer = r.steer;
      it.drift ||= r.drift;
      it.start ||= r.start;
      it.tapped.push(...r.tapped);
    }
    return clampStick(it);
  }
}
