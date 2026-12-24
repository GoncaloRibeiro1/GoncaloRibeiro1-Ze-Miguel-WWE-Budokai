import type { Scene } from '../core/Scene';
import { menuSfx } from '../view/AudioView';
import type { DeviceKind } from '../view/deviceIcons';
import { VersusView } from '../view/VersusView';
import type { Entrant } from './EntrantSelectScene';
import type { SideDevice } from './SidesOverlay';

// ============================================================
//  Before a tournament fight: who against whom, and on what.
//  Everyone gets the device they prefer. If both want the only one
//  there is (two keyboards, or two controllers with one plugged in),
//  it's drawn: the two swap keyboard and controller until they stop.
//  If both agree (R1 / Shift, each on what they got), they swap.
//  Then each player presses ready on their own device, which also
//  shows who has which controller.
// ============================================================

export interface VersusActions<D extends SideDevice> {
  /** null = the computer. */
  start(devices: [D | null, D | null]): void;
  back(): void;
}

const DRAW_TIME = 3;     // seconds
const DRAW_STEPS = 24;   // swaps
const START_DELAY = 0.7; // both READY stamps stay up

interface Side<D> { kind: DeviceKind | null; device: D | null; ready: boolean; agrees: boolean }

export class VersusScene<D extends SideDevice> implements Scene {
  private view!: VersusView;
  private sides: [Side<D>, Side<D>] = [cpuSide(), cpuSide()];
  private phase: 'missing' | 'draw' | 'ready' = 'ready';
  private drawn = false; // chance decided who has what, so they may swap
  private pads = 0;
  private t = 0;
  private swaps = 0;
  private first: DeviceKind = 'keyboard'; // what the left side shows when the draw starts

  constructor(private pair: [Entrant, Entrant], private devices: D[], private actions: VersusActions<D>) {}

  enter() {
    this.view = new VersusView(this.pair);
    this.pads = this.connectedPads().length;
    this.deal();
  }

  update(dt: number) {
    // read them all, so the press that makes the browser notice a controller is used up here
    const reads = this.devices.map((device) => ({ device, ...device.input.read(dt) }));
    this.view.update(dt, this.sides.map((s) => s.ready && this.phase === 'ready' && s.kind !== null));
    const pads = this.connectedPads().length;
    if (pads !== this.pads) { this.pads = pads; if (this.padsMatter()) { this.deal(); return; } }

    this.t += dt;
    if (this.phase === 'missing') {
      if (reads.some((r) => r.back)) { menuSfx.back(); this.actions.back(); }
      return;
    }
    if (this.phase === 'draw') { this.draw(); return; }

    for (const { device, confirm, back, swap } of reads) {
      if (swap && this.drawn && device.connected()) { if (this.agree(device)) return; continue; }
      const mine = this.sides.find((s) => s.device === device);
      if (mine && back) { mine.ready = false; mine.device = null; menuSfx.back(); this.refresh(); }
      if (mine || !confirm) continue;
      const side = this.sides.find((s, i) => !s.ready && this.canUse(i, device));
      if (!side) continue;
      side.ready = true;
      side.agrees = false;
      side.device = device;
      menuSfx.confirm();
      this.refresh();
    }
    if (!this.sides.every((s) => s.ready)) { this.t = 0; return; }
    if (this.t >= START_DELAY) this.actions.start([this.sides[0].device, this.sides[1].device]);
  }

  render() {} // the screen is all DOM and covers the canvas

  exit() { this.view.close(); }

  private connectedPads() { return this.devices.filter((d) => d.kind === 'pad' && d.connected()); }

  private get players() { return this.pair.filter((e) => e.device).length; }

  /** Would another number of controllers change who plays with what? */
  private padsMatter() {
    return this.pads === 0 || this.phase === 'missing' || this.players === 1 || this.pair.every((e) => e.device === 'pad');
  }

  /** Who plays with what. */
  private deal() {
    const wants = this.pair.map((e) => e.device) as [DeviceKind | null, DeviceKind | null];
    this.phase = 'ready';
    this.drawn = false;
    if (this.players === 1) {
      if (this.pads === 0) wants.forEach((w, i) => { if (w) wants[i] = 'keyboard'; }); // alone, so the keyboard is free
    } else if (this.pads === 0) {
      this.phase = 'missing';
    } else if (wants[0] === wants[1] && !(wants[0] === 'pad' && this.pads >= 2)) {
      this.phase = 'draw';
      this.drawn = true;
      this.first = Math.random() < 0.5 ? 'keyboard' : 'pad'; // the number of swaps is fixed, so this decides it
      this.swaps = -1;
    }
    this.setKinds(wants);
    this.t = 0;
    this.view.missing(this.phase === 'missing');
    this.refresh();
  }

  private draw() {
    const k = Math.min(1, this.t / DRAW_TIME);
    const swaps = Math.floor(DRAW_STEPS * (1 - (1 - k) ** 2.4) + 1e-6); // slower and slower
    if (swaps !== this.swaps) {
      this.swaps = swaps;
      const left = swaps % 2 ? other(this.first) : this.first;
      this.setKinds([left, other(left)]);
      menuSfx.move();
      this.refresh();
    }
    if (k < 1) return;
    this.phase = 'ready';
    this.t = 0;
    menuSfx.confirm();
    this.refresh();
  }

  /** Whoever holds `device` wants to swap (or changed their mind). Once both do, they swap: returns true. */
  private agree(device: D): boolean {
    const side = this.sides.find((s) => s.kind === device.kind)!; // after a draw there is one of each
    side.agrees = !side.agrees;
    side.ready = false;
    side.device = null;
    const swapped = this.sides.every((s) => s.agrees);
    if (swapped) this.setKinds([this.sides[1].kind, this.sides[0].kind]);
    if (swapped) menuSfx.open(); else menuSfx.move();
    this.t = 0;
    this.refresh();
    return swapped;
  }

  private setKinds(kinds: [DeviceKind | null, DeviceKind | null]) {
    kinds.forEach((kind, i) => { this.sides[i] = { kind, device: null, ready: !kind, agrees: false }; });
  }

  /** Two controllers: the first is the left side's. Only one player on a controller: any of them will do. */
  private canUse(side: number, device: D) {
    if (this.sides[side].kind !== device.kind) return false;
    return device.kind === 'keyboard' || !this.sides.every((s) => s.kind === 'pad') || this.connectedPads()[side] === device;
  }

  private refresh() {
    const twoPads = this.sides.every((s) => s.kind === 'pad');
    this.view.show(this.sides.map((s, i) => ({ kind: s.kind, ready: s.ready, agrees: s.agrees, number: twoPads ? i + 1 : 0 })), this.phase === 'draw', this.drawn);
  }
}

const cpuSide = () => ({ kind: null, device: null, ready: true, agrees: false });
const other = (kind: DeviceKind): DeviceKind => (kind === 'keyboard' ? 'pad' : 'keyboard');
