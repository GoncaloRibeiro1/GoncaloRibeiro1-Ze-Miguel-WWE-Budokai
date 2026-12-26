import type { MenuInput } from '../controller/MenuInput';
import type { Scene } from '../core/Scene';
import { ROSTER, type CharacterDef } from '../data/characters';
import { menuSfx } from '../view/AudioView';
import type { DeviceKind } from '../view/deviceIcons';
import { EntrantSelectView } from '../view/EntrantSelectView';
import { firstPick, pickedDef, randomise, SLOTS, turnVersion, turnWheel, type WheelPick } from './wheelPick';

// ============================================================
//  Tournament entry: the players take turns, on any device. Each
//  one picks a character on the wheel, then says whether they
//  would rather play with the keyboard or a controller.
//  Two players can bring the same character.
// ============================================================

export interface Entrant {
  tag: string;                // "P1"... or "CPU"
  def: CharacterDef;
  device: DeviceKind | null;  // what they'd rather play with; null = the computer
}

export interface EntrantSelectActions {
  /** Tournaments won with the character in this place of ROSTER. */
  wins(slot: number): number;
  /** `slots`: their places in ROSTER, so the CPUs can be somebody else. */
  done(players: Entrant[], slots: number[]): void;
  back(): void;
}

const NEXT_DELAY = 0.7; // seconds the READY pose stays before the next player

interface Entry { pick: WheelPick; device: DeviceKind; step: 'character' | 'device' | 'ready' }
const newEntry = (n: number): Entry => ({ pick: { ...firstPick(n), turn: n % ROSTER.length }, device: 'pad', step: 'character' });

export class EntrantSelectScene implements Scene {
  private view!: EntrantSelectView;
  private entries: Entry[] = [newEntry(0)]; // the last one is choosing now
  private readyT = 0;

  constructor(private input: MenuInput, private count: number, private padConnected: () => boolean, private actions: EntrantSelectActions) {}

  enter() {
    this.view = new EntrantSelectView(SLOTS, (slot) => pickedDef(this.now.pick, slot), this.actions.wins, {
      turn: (by) => this.turn(by), version: (by) => this.version(by),
      confirm: () => { if (this.now.step === 'character') this.confirm(); },
      device: (kind) => { if (this.now.step === 'device') { this.now.device = kind; this.confirm(); } },
    });
    this.refresh();
  }

  update(dt: number) {
    const { move, side, confirm, back } = this.input.read(dt);
    const { step } = this.now;
    if (back) {
      if (this.back()) return; // left this screen
    } else if (step === 'character') {
      if (move) this.turn(move);
      if (side) this.version(side);
      if (confirm) this.confirm();
    } else if (step === 'device') {
      if (side || move) this.chooseDevice((side || move) < 0 ? 'pad' : 'keyboard');
      if (confirm) this.confirm();
    }
    this.view.update(dt, this.padConnected());

    if (this.now.step !== 'ready') { this.readyT = 0; return; }
    this.readyT += dt;
    if (this.readyT < NEXT_DELAY) return;
    this.readyT = 0;
    if (this.entries.length === this.count) this.actions.done(this.entrants(), this.entries.map((e) => e.pick.slot));
    else { this.entries.push(newEntry(this.entries.length)); this.refresh(); }
  }

  render() {} // the screen is all DOM and covers the canvas

  exit() { this.view.close(); }

  private get now() { return this.entries[this.entries.length - 1]; }

  private entrants(): Entrant[] {
    return this.entries.map((e, i) => ({ tag: `P${i + 1}`, def: pickedDef(e.pick)!, device: e.device }));
  }

  private turn(by: number) {
    if (this.now.step !== 'character') return;
    turnWheel(this.now.pick, by);
    menuSfx.move();
    this.refresh();
  }

  private version(by: number) {
    if (this.now.step !== 'character' || !turnVersion(this.now.pick, by)) return;
    menuSfx.move();
    this.refresh();
  }

  private chooseDevice(kind: DeviceKind) {
    if (kind === this.now.device) return;
    this.now.device = kind;
    menuSfx.move();
    this.refresh();
  }

  private confirm() {
    const e = this.now;
    if (e.step === 'character') {
      if (!ROSTER[e.pick.slot]) randomise(e.pick);
      e.step = 'device';
    } else e.step = 'ready';
    menuSfx.confirm();
    this.refresh();
  }

  /** Undo one step: the device, the character, then the player before. Leaves (returns true) from the first one. */
  private back(): boolean {
    menuSfx.back();
    if (this.now.step === 'ready') this.now.step = 'device';
    else if (this.now.step === 'device') this.now.step = 'character';
    else if (this.entries.length > 1) { this.entries.pop(); this.now.step = 'device'; }
    else { this.actions.back(); return true; }
    this.refresh();
    return false;
  }

  private refresh() {
    const { pick, device, step } = this.now;
    this.view.show({
      turn: pick.turn, slot: pick.slot, ready: step !== 'character', waiting: false,
      versions: (ROSTER[pick.slot]?.versions ?? []).map((v) => v.label), version: pick.versions[pick.slot] ?? 0,
    }, {
      player: this.entries.length, count: this.count, device, step,
      entered: this.entrants().slice(0, step === 'ready' ? undefined : -1),
    });
  }
}
