import type { Lesson } from '../data/controls';
import { buttonCap, drawLit } from './deviceDrawing';
import type { DeviceKind } from './deviceIcons';

/** The buttons of what comes next, over the whole screen: where they are on the device in the player's hands, and what each does. DOM: #lesson. */
export class LessonView {
  private root = document.getElementById('lesson')!;
  private shown: DeviceKind | null = null;

  constructor(private lesson: Lesson, onClick: () => void) {
    this.root.onclick = onClick;
    this.root.classList.add('show');
    document.body.classList.add('talking'); // no HUD under it
  }

  /** Once per frame: it's drawn again if they pick up the other device. */
  update(device: DeviceKind) {
    if (device === this.shown) return;
    this.shown = device;
    const { title, buttons, tip } = this.lesson;
    this.root.innerHTML = `<h2>${title}</h2>${drawLit(device, buttons.map((b) => b.control))}
      <div class="buttons">${buttons.map(({ control, does, note }) => `<div>${buttonCap(device, control)}<strong>${does}</strong>${note ? `<small>${note}</small>` : ''}</div>`).join('')}</div>
      ${tip ? `<p>${tip}</p>` : ''}<div class="go"><b>${device === 'pad' ? '✕' : 'Enter'}</b> Começar</div>`;
  }

  close() {
    this.root.onclick = null;
    this.root.classList.remove('show');
    this.root.replaceChildren();
    document.body.classList.remove('talking');
  }
}
