import type { IController } from '../controller/IController';
import type { MenuInput } from '../controller/MenuInput';
import type { Overlay } from '../core/Scene';
import type { Lesson } from '../data/controls';
import { menuSfx } from '../view/AudioView';
import { LessonView } from '../view/LessonView';

const SETTLE = 0.5; // seconds before it can be closed, or someone hurrying through the dialogue would never see it

/** The buttons for what's about to start, over the scene that waits for it. */
export class LessonOverlay implements Overlay {
  private view!: LessonView;
  private age = 0;

  /** `player`: only to know which device to draw. */
  constructor(private lesson: Lesson, private input: MenuInput, private player: IController, private onEnd: () => void) {}

  enter() {
    this.view = new LessonView(this.lesson, () => this.end());
    this.view.update(this.player.device ?? 'keyboard');
    menuSfx.open();
  }

  update(dt: number) {
    const { confirm } = this.input.read(dt);
    this.age += dt;
    this.view.update(this.player.device ?? 'keyboard');
    if (confirm) this.end();
  }

  exit() { this.view.close(); }

  private end() {
    if (this.age < SETTLE) return;
    menuSfx.confirm();
    this.onEnd();
  }
}
