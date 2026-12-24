import { DEVICE_ICONS, type DeviceKind } from './deviceIcons';
import { MenuPanel } from './MenuPanel';

// ============================================================
//  Draws the 1P / 2P side choice (DOM, #sides in index.html) over
//  the main menu: one row per device, drawn as a keyboard or a
//  controller that slides between the 1P side, the middle and the
//  2P side. With no controller: a request to connect one.
//  Who is where and what buttons do: scenes/SidesOverlay.
// ============================================================

export class SidesView {
  private root = document.getElementById('sides')!;
  private rows: HTMLElement[] = [];

  constructor(private onBack: () => void) { this.root.classList.add('show'); }

  /** (Re)build for these devices. Fewer than two = ask for a controller. */
  deal(kinds: DeviceKind[]) {
    this.root.innerHTML = '';
    this.rows = [];
    const panel = new MenuPanel(this.root, '2 PLAYERS');
    if (kinds.length < 2) {
      panel.el.insertAdjacentHTML('beforeend', `<div class="missing">${DEVICE_ICONS.pad}
        <p>Connect a controller to play with 2 players</p>
        <small>Already connected? Press any button on it.</small></div>`);
      panel.options(['Back'], () => {}, this.onBack);
      panel.highlight(0);
      return;
    }
    const pads = kinds.filter((k) => k === 'pad').length;
    let pad = 0;
    const names = kinds.map((k) => k === 'keyboard' ? 'Keyboard' : pads > 1 ? `Controller ${++pad}` : 'Controller');
    panel.el.insertAdjacentHTML('beforeend', `<div class="lanes">
        <div class="lane p1">1P</div><div class="lane p2">2P</div>
        ${kinds.map((k, i) => `<div class="row"><div class="device"><i class="go l"></i>${DEVICE_ICONS[k]}<i class="go r"></i>
          <span>${names[i]}</span><em>READY</em></div></div>`).join('')}
      </div>
      <div class="help"><b>← →</b> Choose a side &nbsp; <b>✕</b> / <b>Enter</b> Ready &nbsp; <b>○</b> / <b>Esc</b> Back</div>`);
    this.rows = [...panel.el.querySelectorAll<HTMLElement>('.device')];
  }

  show(states: { pos: number; ready: boolean }[]) {
    this.rows.forEach((el, i) => {
      el.dataset.pos = String(states[i].pos);
      el.classList.toggle('is-ready', states[i].ready);
    });
  }

  /** "You can't do that": the side is taken, or none is chosen yet. */
  shake(i: number) {
    this.rows[i]?.querySelector('svg')?.animate(
      [0, -7, 7, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 220 });
  }

  close() {
    this.root.classList.remove('show');
    this.root.innerHTML = '';
  }
}
