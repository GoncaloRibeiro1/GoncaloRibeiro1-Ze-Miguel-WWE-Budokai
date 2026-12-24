import type { MenuInput } from '../controller/MenuInput';
import type { Overlay } from '../core/Scene';
import { menuSfx } from '../view/AudioView';
import { MenuPanel } from '../view/MenuPanel';

/** A question over the current screen, in the pause menu's panel. The first option is also what "back" does, unless it `must` be answered.
 *  `look`: a class in style.css, for a screen that isn't just a menu. */
export class ChoiceOverlay implements Overlay {
  private root = document.getElementById('pause')!;
  private panel!: MenuPanel;
  private index = 0;

  constructor(private title: string, private options: { label: string; run: () => void }[], private input: MenuInput, private must = false, private look = '') {}

  enter() {
    this.root.innerHTML = '';
    this.panel = new MenuPanel(this.root, this.title);
    this.panel.options(this.options.map((o) => o.label), (i) => this.select(i), (i) => { this.select(i); this.confirm(); });
    this.panel.highlight(0);
    this.root.classList.add('show');
    if (this.look) this.root.classList.add(this.look);
    menuSfx.open();
  }

  update(dt: number) {
    const { move, confirm, back } = this.input.read(dt);
    if (move) this.select((this.index + move + this.options.length) % this.options.length);
    if (back && !this.must) { menuSfx.back(); this.options[0].run(); } else if (confirm) this.confirm();
  }

  exit() {
    this.root.classList.remove('show');
    if (this.look) this.root.classList.remove(this.look);
    this.root.innerHTML = '';
  }

  private select(i: number) {
    if (i === this.index) return;
    this.index = i;
    this.panel.highlight(i);
    menuSfx.move();
  }

  private confirm() { menuSfx.confirm(); this.options[this.index].run(); }
}
