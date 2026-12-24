import type { IController, Intent } from './IController';

/** Someone's controller without anything that takes ki: no blasts, charging, specials or flying. */
export class NoKi implements IController {
  constructor(private inner: IController) {}
  get device() { return this.inner.device; }
  read(dt: number): Intent { return { ...this.inner.read(dt), ki: false, charge: false, ascend: false, descend: false }; }
}
