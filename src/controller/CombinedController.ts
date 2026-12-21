import { clampStick, emptyIntent, type IController, type Intent } from './IController';

// Lets one player use whichever device they touch (keyboard OR pad).
// Temporary until the select screen assigns one device per player;
// may stay for menus, where anyone can navigate.
// Parts must be camera-space (keyboard, pad); the result is too.
export class CombinedController implements IController {
  private parts: IController[];

  constructor(...parts: IController[]) { this.parts = parts; }

  read(dt: number): Intent {
    const it = emptyIntent();
    let best = 0;
    for (const p of this.parts) {
      const r = p.read(dt); // read every part so each one keeps its own edge state
      const len = Math.hypot(r.x, r.y);
      if (len > best) { best = len; it.x = r.x; it.y = r.y; } // strongest stick wins
      it.punch ||= r.punch; it.kick ||= r.kick; it.ki ||= r.ki; it.jump ||= r.jump; it.dash ||= r.dash;
      it.block ||= r.block; it.charge ||= r.charge; it.ascend ||= r.ascend; it.descend ||= r.descend;
      it.start ||= r.start;
    }
    return clampStick(it);
  }
}
