import type { CharacterDef } from '../data/characters';
import { DEVICE_ICONS, DEVICE_NAMES, type DeviceKind } from './deviceIcons';
import { drawPortrait } from './rig';
import { SelectWheel, type WheelState } from './SelectWheel';

// ============================================================
//  Draws tournament entry (DOM, in the same #select as character
//  select): one wheel on the left; on the right whose turn it is,
//  keyboard or controller, and who is already in.
//  What buttons do: scenes/EntrantSelectScene.
// ============================================================

export interface EntryState {
  player: number; count: number;
  device: DeviceKind;
  step: 'character' | 'device' | 'ready';
  entered: { tag: string; def: CharacterDef; device: DeviceKind | null }[];
}

const KINDS: DeviceKind[] = ['pad', 'keyboard']; // left to right

export class EntrantSelectView {
  private root = document.getElementById('select')!;
  private wheel: SelectWheel;

  constructor(slots: number, defAt: (slot: number) => CharacterDef | null, winsAt: (slot: number) => number,
    mouse: { turn(by: number): void; version(by: number): void; confirm(): void; device(kind: DeviceKind): void }) {
    document.body.classList.add('on-select');
    this.root.innerHTML = `<div class="stage">
      <div class="entry">
        <h2></h2>
        <p class="ask"></p>
        <div class="devices">${KINDS.map((k) => `<div class="card">${DEVICE_ICONS[k]}<span>${DEVICE_NAMES[k]}</span></div>`).join('')}</div>
        <p class="warn">No controller found yet: connect one and press a button on it</p>
        <div class="entered"></div>
      </div>
      <div class="help"><b>↑ ↓</b> Character &nbsp; <b>← →</b> Version / Device<br/><b>✕</b> / <b>Enter</b> Select &nbsp; <b>○</b> / <b>Esc</b> Back</div>
    </div>`;
    this.root.querySelectorAll('.card').forEach((el, i) => el.addEventListener('click', () => mouse.device(KINDS[i])));
    this.wheel = new SelectWheel(0, '1P', slots, defAt, winsAt, mouse);
    this.root.prepend(this.wheel.el);
  }

  show(wheel: WheelState, s: EntryState) {
    this.wheel.show(wheel);
    this.wheel.el.querySelector('.tag')!.textContent = `P${s.player}`;
    const $ = (sel: string) => this.root.querySelector<HTMLElement>(sel)!;
    $('.entry h2').innerHTML = `Player ${s.player} <small>of ${s.count}</small>`;
    $('.ask').textContent = { character: 'Choose your character', device: 'What do you prefer to play with?', ready: "You're in!" }[s.step];
    $('.devices').classList.toggle('off', s.step === 'character');
    this.root.querySelectorAll('.card').forEach((el, i) => el.classList.toggle('on', s.step !== 'character' && KINDS[i] === s.device));

    const list = $('.entered');
    if (list.childElementCount === s.entered.length) return; // nobody came or went
    list.replaceChildren(...s.entered.map((e) => {
      const el = document.createElement('div');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      drawPortrait(canvas, e.def.look, 1);
      el.append(canvas);
      el.insertAdjacentHTML('beforeend', `<b>${e.tag}</b>${DEVICE_ICONS[e.device!]}`);
      return el;
    }));
  }

  update(dt: number, padConnected: boolean) {
    this.wheel.update(dt);
    this.root.querySelector<HTMLElement>('.warn')!.style.visibility = padConnected ? 'hidden' : 'visible';
  }

  close() {
    this.root.innerHTML = '';
    document.body.classList.remove('on-select');
  }
}
