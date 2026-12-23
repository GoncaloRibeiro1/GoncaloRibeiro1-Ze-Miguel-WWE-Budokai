import type { MenuInput } from '../controller/MenuInput';
import type { Scene } from '../core/Scene';
import { alternateColours, mainVersion, resolveVersion, ROSTER, type CharacterDef } from '../data/characters';
import { menuSfx } from '../view/AudioView';
import { SelectView } from '../view/SelectView';

// ============================================================
//  Character select (Budokai style): one wheel of faces per side.
//  Up / down turns the wheel, left / right changes the version
//  (Kid / Teen / Adult), and the last slot is "?" (random).
//  2 players choose at the same time, each on their own device.
//  1 player chooses their fighter first, then the CPU's.
// ============================================================

/** Where a player's wheel is. `slot` = place in ROSTER, `versions` = the version last used of each character. */
export interface Pick { slot: number; versions: number[] }

const SLOTS = ROSTER.length + 1; // the extra one is "?"
const START_DELAY = 1.1;         // seconds both fighters pose before the fight starts

export const firstPick = (slot: number): Pick => ({ slot: slot % ROSTER.length, versions: ROSTER.map(mainVersion) });

/** The fighter a pick stands for; null = "?". */
export function pickedDef(p: Pick, slot = p.slot): CharacterDef | null {
  return ROSTER[slot] ? resolveVersion(ROSTER[slot], p.versions[slot]) : null;
}

export interface SelectActions {
  fight(fighters: [CharacterDef, CharacterDef], picks: [Pick, Pick]): void;
  back(): void;
}

interface Side extends Pick {
  turn: number;  // like `slot` but never wraps, so the wheel keeps turning the same way
  ready: boolean;
}

export class SelectScene implements Scene {
  private view!: SelectView;
  private sides: [Side, Side];
  private startT = 0;

  /** `inputs`: one per human. With only one, they choose for both sides in turn. */
  constructor(private inputs: MenuInput[], private p2Tag: string, picks: [Pick, Pick], private actions: SelectActions) {
    const side = (p: Pick): Side => ({ slot: p.slot, versions: [...p.versions], turn: p.slot, ready: false });
    this.sides = [side(picks[0]), side(picks[1])];
  }

  enter() {
    this.view = new SelectView(['1P', this.p2Tag], SLOTS, (player, slot) => pickedDef(this.sides[player], slot), {
      turn: (player, by) => { if (this.canChoose(player)) this.turn(player, by); },
      version: (player, by) => { if (this.canChoose(player)) this.changeVersion(player, by); },
      confirm: (player) => { if (this.canChoose(player)) this.confirm(player); },
    });
    this.refresh();
  }

  update(dt: number) {
    for (const [i, input] of this.inputs.entries()) {
      const { move, side, confirm, back } = input.read(dt);
      const player = this.inputs.length === 1 && this.sides[0].ready ? 1 : i;
      if (back) {
        if (this.back(player)) return; // left this screen
      } else if (!this.sides[player].ready) {
        if (move) this.turn(player, move);
        if (side) this.changeVersion(player, side);
        if (confirm) this.confirm(player);
      }
    }
    this.view.update(dt);

    if (!this.sides.every((s) => s.ready)) { this.startT = 0; return; }
    this.startT += dt;
    if (this.startT >= START_DELAY) {
      // both are ready, and "?" turns into somebody when confirmed
      const [p1, p2] = this.sides.map((s) => pickedDef(s)!);
      // same fighter twice: P2 changes clothes, but only in the fight. Here, one side never affects the other's wheel.
      this.actions.fight([p1, p1.id === p2.id ? alternateColours(p2) : p2], this.sides.map(({ slot, versions }) => ({ slot, versions })) as [Pick, Pick]);
    }
  }

  render() {} // the screen is all DOM and covers the canvas

  exit() { this.view.close(); }

  // ---------------- choosing ----------------

  /** Is it this side's turn to choose? */
  private canChoose(player: number) {
    return !this.sides[player].ready && (this.inputs.length === 2 || player === 0 || this.sides[0].ready);
  }

  private turn(player: number, by: number) {
    const s = this.sides[player];
    s.turn += by;
    s.slot = ((s.turn % SLOTS) + SLOTS) % SLOTS;
    menuSfx.move();
    this.refresh();
  }

  private changeVersion(player: number, by: number) {
    const s = this.sides[player];
    const n = ROSTER[s.slot]?.versions?.length ?? 1;
    if (n < 2) return;
    s.versions[s.slot] = (s.versions[s.slot] + by + n) % n;
    menuSfx.move();
    this.refresh();
  }

  private confirm(player: number) {
    const s = this.sides[player];
    if (!ROSTER[s.slot]) this.randomise(player);
    s.ready = true;
    menuSfx.confirm();
    this.refresh();
  }

  /** From "?", spin on to a random character and version. */
  private randomise(player: number) {
    const s = this.sides[player];
    const target = Math.floor(Math.random() * ROSTER.length);
    s.turn += target + 1; // "?" is the last slot, so the first character is one step on
    s.slot = target;
    s.versions[target] = Math.floor(Math.random() * (ROSTER[target].versions?.length ?? 1));
  }

  /** Undo one step: un-ready, back to choosing 1P, or leave (returns true). */
  private back(player: number): boolean {
    menuSfx.back();
    if (this.sides[player].ready) this.sides[player].ready = false;
    else if (this.inputs.length === 1 && player === 1) this.sides[0].ready = false;
    else { this.actions.back(); return true; }
    this.refresh();
    return false;
  }

  private refresh() {
    this.sides.forEach((s, player) => {
      const versions = ROSTER[s.slot]?.versions ?? [];
      this.view.show(player, {
        turn: s.turn, slot: s.slot, ready: s.ready, waiting: !s.ready && !this.canChoose(player),
        versions: versions.map((v) => v.label), version: s.versions[s.slot] ?? 0,
      });
    });
  }
}
