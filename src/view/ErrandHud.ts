import type { InputDevice } from '../controller/IController';

/** The scroll with what to do, the button when it's in reach, and what you found. DOM: #scroll, #prompt and #shout. */
export class ErrandHud {
  private scroll = document.getElementById('scroll')!;
  private prompt = document.getElementById('prompt')!;
  private shoutEl = document.getElementById('shout')!;
  private shown = '';

  constructor(objective: string, private action: string) {
    this.scroll.innerHTML = '<i></i><span></span><u></u>';
    this.scroll.querySelector('span')!.textContent = objective;
    this.scroll.classList.add('show');
    document.body.classList.add('on-story');
  }

  update(inReach: boolean, device: InputDevice = 'keyboard') {
    this.prompt.classList.toggle('show', inReach);
    if (device === this.shown) return;
    this.shown = device;
    const key = document.createElement('b');
    key.className = device; key.textContent = device === 'pad' ? '□' : 'J';
    this.prompt.replaceChildren(key, this.action);
  }

  found(text: string) { this.scroll.classList.remove('show'); this.shoutEl.textContent = text; this.shoutEl.classList.add('show', 'small'); }

  hush() { this.shoutEl.classList.remove('show'); }

  close() {
    this.scroll.classList.remove('show'); this.prompt.classList.remove('show'); this.shoutEl.classList.remove('show', 'small');
    this.scroll.replaceChildren(); this.prompt.replaceChildren(); this.shoutEl.replaceChildren();
    document.body.classList.remove('on-story');
  }
}
