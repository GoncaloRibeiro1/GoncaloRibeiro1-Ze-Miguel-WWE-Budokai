import type * as THREE from 'three';
import type { MenuInput } from '../controller/MenuInput';
import type { Scene } from '../core/Scene';
import type { CutsceneStep, Line } from '../data/story';
import { DialogueView } from '../view/story/DialogueView';
import { createStage } from '../view/story';
import type { Stage } from '../view/story/Stage';

/** Lines one after the other: confirm shows the whole line, then the next one. */
class Script {
  private index = -1;
  private view: DialogueView;

  constructor(private lines: readonly Line[], private onLine: (line: Line) => void, private onEnd: () => void) {
    this.view = new DialogueView(() => this.confirm());
    this.next();
  }

  get line() { return this.lines[this.index]; }
  get typing() { return this.view.typing; }

  update(dt: number) { this.view.update(dt); }
  confirm() {
    if (this.line.cue) return; // it goes on by itself
    if (this.view.typing) this.view.complete(); else this.next();
  }
  next() {
    if (this.index + 1 >= this.lines.length) { this.onEnd(); return; }
    this.index++;
    this.view.show(this.line);
    this.onLine(this.line);
  }
  close() { this.view.close(); }
}

/** A story cutscene: a set (view/story) and the lines said on it. */
export class CutsceneScene implements Scene {
  private stage!: Stage;
  private script!: Script;

  /** `onPause`: back or Start. */
  constructor(private step: CutsceneStep, private input: MenuInput, private onEnd: () => void, private onPause: () => void) {}

  enter() {
    this.stage = createStage(this.step.stage);
    this.stage.resize(innerWidth / innerHeight);
    this.script = new Script(this.step.lines, (line) => this.stage.perform(line), this.onEnd);
  }

  update(dt: number) {
    const { confirm, back } = this.input.read(dt);
    if (back) { this.onPause(); return; }
    this.script.update(dt);
    this.stage.update(dt, this.script.typing);
    if (this.script.line.cue) { if (this.stage.cueDone) this.script.next(); } else if (confirm) this.script.confirm();
  }

  render(renderer: THREE.WebGLRenderer) { this.stage.render(renderer); }
  resize(width: number, height: number) { this.stage.resize(width / height); }

  exit() {
    this.script.close();
    this.stage.dispose();
  }
}

/** The same box over a scene that stands still (after a fight). */
export class DialogueOverlay {
  private script!: Script;
  constructor(private lines: readonly Line[], private input: MenuInput, private onEnd: () => void) {}
  enter() { this.script = new Script(this.lines, () => {}, this.onEnd); }
  update(dt: number) {
    const { confirm } = this.input.read(dt);
    this.script.update(dt);
    if (confirm) this.script.confirm();
  }
  exit() { this.script.close(); }
}
