import type { CharacterDef } from '../data/characters';
import { BURST } from './burst';
import { DEVICE_ICONS, DEVICE_NAMES, type DeviceKind } from './deviceIcons';
import { PosingFighter } from './PosingFighter';

// ============================================================
//  Draws the screen before a tournament fight (DOM, #versus in
//  index.html): the two fighters face to face and, under each,
//  what they'll play with. Who gets what: scenes/VersusScene.
// ============================================================

export interface VersusSide { kind: DeviceKind | null; ready: boolean; agrees: boolean; number: number }

export class VersusView {
  private root = document.getElementById('versus')!;
  private bodies = [new PosingFighter(), new PosingFighter()];

  constructor(private pair: { tag: string; def: CharacterDef }[]) {
    document.body.classList.add('on-versus');
    this.root.innerHTML = `<div class="stage">
      ${pair.map((_, i) => `<div class="side p${i + 1}"><div class="plate"></div>
        <div class="device"><div class="icon"></div><span></span><em>READY</em></div></div>`).join('')}
      <div class="vs">${BURST}<span>VS</span></div>
      <div class="help"></div></div>`;
    this.root.querySelectorAll<HTMLElement>('.side').forEach((el, i) => {
      const { tag, def } = pair[i];
      el.style.setProperty('--aura', `#${def.aura.toString(16).padStart(6, '0')}`);
      el.querySelector('.plate')!.textContent = `${tag} ${def.name}`;
      el.prepend(this.bodies[i].canvas);
    });
  }

  /** `drawing`: the devices are still swapping. `canSwap`: they were drawn, so the players may trade them. */
  show(sides: VersusSide[], drawing: boolean, canSwap: boolean) {
    this.root.classList.toggle('drawing', drawing);
    this.root.querySelectorAll<HTMLElement>('.device').forEach((el, i) => {
      const { kind, ready, agrees, number } = sides[i];
      el.classList.toggle('is-ready', ready && kind !== null);
      el.classList.toggle('agrees', agrees);
      el.querySelector('em')!.textContent = agrees ? 'SWAP?' : 'READY';
      const shown = kind ?? 'cpu';
      if (el.dataset.kind !== shown) {
        el.dataset.kind = shown;
        el.querySelector('.icon')!.innerHTML = kind ? DEVICE_ICONS[kind] : '<b>CPU</b>';
      }
      el.querySelector('span')!.textContent = kind ? DEVICE_NAMES[kind] + (number ? ` ${number}` : '') : 'Computer';
    });
    this.help(drawing ? 'Who gets the keyboard?' : 'READY - <b>✕</b> / <b>Enter</b>'
      + (canSwap ? '<br/>SWAP INPUTS - <b>R1</b> / <b>Shift</b>  ' : ''));
  }

  /** Two players and no controller. */
  missing(on: boolean) {
    this.root.classList.toggle('missing', on);
  }

  update(dt: number, ready: boolean[]) {
    this.bodies.forEach((b, i) => b.update(dt, this.pair[i].def.look, ready[i])); // the right one is mirrored in CSS
  }

  close() {
    this.root.innerHTML = '';
    this.root.classList.remove('drawing', 'missing');
    document.body.classList.remove('on-versus');
  }

  private help(html: string) {
    this.root.querySelector('.help')!.innerHTML = this.root.classList.contains('missing')
      ? 'Two players need a controller: connect one and press any button on it &nbsp; <b>Esc</b> Back' : html;
  }
}
