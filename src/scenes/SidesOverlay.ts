import type { MenuInput } from '../controller/MenuInput';
import type { Overlay } from '../core/Scene';
import { menuSfx } from '../view/AudioView';
import type { DeviceKind } from '../view/deviceIcons';
import { SidesView } from '../view/SidesView';

// ============================================================
//  "2 Players", over the main menu: who is 1P and who is 2P (FIFA
//  style). Every connected device starts in the middle, moves
//  itself to a side and confirms. Once both sides are ready, on to
//  character select. With no controller it asks for one instead,
//  and carries on by itself as soon as one shows up.
// ============================================================

/** Something a player can hold: the keyboard or a controller. */
export interface SideDevice {
  kind: DeviceKind;
  input: MenuInput;
  connected(): boolean;
}

export interface SidesActions<D extends SideDevice> {
  start(p1: D, p2: D): void;
  back(): void;
}

/** -1 = 1P (left), 0 = the middle, 1 = 2P (right). */
export type SidePos = -1 | 0 | 1;
interface Row<D> { device: D; pos: SidePos; ready: boolean }

const START_DELAY = 0.6; // seconds both READY stamps stay up

export class SidesOverlay<D extends SideDevice> implements Overlay {
  private view!: SidesView;
  private rows: Row<D>[] = [];
  private startT = 0;

  constructor(private devices: D[], private actions: SidesActions<D>) {}

  enter() {
    this.view = new SidesView(() => this.leave());
    this.deal();
  }

  update(dt: number) {
    // read them all, even unplugged ones, so the press that makes the browser notice a controller is used up here
    const reads = this.devices.map((device) => ({ device, ...device.input.read(dt) }));
    const now = this.devices.filter((d) => d.connected());
    if (now.length !== this.rows.length) { menuSfx.open(); this.deal(); return; } // plugged in / out: start over

    for (const { device, side, confirm, back } of reads) {
      const row = this.rows.find((r) => r.device === device);
      if (!row) continue;
      if (back) {
        if (!row.ready) { this.leave(); return; }
        row.ready = false;
        menuSfx.back();
      } else if (this.rows.length < 2) {
        if (confirm) { this.leave(); return; } // the only option is Back
      } else if (!row.ready) {
        if (side) this.move(row, side);
        if (confirm) this.confirm(row);
      }
    }
    this.view.show(this.rows);

    const p1 = this.readyAt(-1), p2 = this.readyAt(1);
    if (!p1 || !p2) { this.startT = 0; return; }
    this.startT += dt;
    if (this.startT >= START_DELAY) this.actions.start(p1.device, p2.device);
  }

  exit() { this.view.close(); }

  /** Everyone back to the middle. */
  private deal() {
    this.rows = this.devices.filter((d) => d.connected()).map((device) => ({ device, pos: 0, ready: false }));
    this.startT = 0;
    this.view.deal(this.rows.map((r) => r.device.kind));
    this.view.show(this.rows);
  }

  private move(row: Row<D>, by: -1 | 1) {
    const to = Math.max(-1, Math.min(1, row.pos + by)) as SidePos;
    if (to === row.pos) return;
    if (to !== 0 && this.rows.some((r) => r.pos === to)) { this.refuse(row); return; } // taken
    row.pos = to;
    menuSfx.move();
  }

  private confirm(row: Row<D>) {
    if (row.pos === 0) { this.refuse(row); return; } // choose a side first
    row.ready = true;
    menuSfx.confirm();
  }

  private refuse(row: Row<D>) { menuSfx.back(); this.view.shake(this.rows.indexOf(row)); }
  private readyAt(pos: SidePos) { return this.rows.find((r) => r.pos === pos && r.ready); }
  private leave() { menuSfx.back(); this.actions.back(); }
}
