// ============================================================
//  The framed menu panel (Budokai style) of the pause menu
//  and the move list: heading, options, highlight.
//  Styles: .menu in style.css. What options do is up to scenes.
// ============================================================

export class MenuPanel {
  readonly el = document.createElement('div');
  private items: HTMLElement[] = [];

  constructor(root: HTMLElement, title: string) {
    this.el.className = 'panel';
    this.el.innerHTML = '<i class="corner"></i>'.repeat(4);
    const h = document.createElement('h2');
    h.textContent = title;
    this.el.append(h);
    root.append(this.el);
  }

  /** The mouse reports through onHover / onPick; keys and pads go through the scene. */
  options(labels: string[], onHover: (i: number) => void, onPick: (i: number) => void) {
    this.items = labels.map((label, i) => {
      const el = document.createElement('div');
      el.className = 'option';
      el.textContent = label;
      el.addEventListener('pointermove', () => onHover(i));
      el.addEventListener('click', () => onPick(i));
      this.el.append(el);
      return el;
    });
  }

  highlight(index: number) { this.items.forEach((el, i) => el.classList.toggle('on', i === index)); }
}
