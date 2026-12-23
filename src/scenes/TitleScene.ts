import type * as THREE from 'three';
import type { MenuInput } from '../controller/MenuInput';
import type { Scene } from '../core/Scene';
import type { CharacterDef } from '../data/characters';
import type { CpuLevelId } from '../data/cpu';
import { menuSfx } from '../view/AudioView';
import { TitleView } from '../view/TitleView';

// ============================================================
//  Title screen (over a CPU vs CPU demo fight) and main menu. Pages: press any button → main menu →
//  difficulty (1 player) or who plays with what (2 players).
//  A new mode (Story...) is a new option in `mainPage`.
// ============================================================

/** What the menu needs from main.ts, which knows the devices and the other scenes. */
export interface TitleActions {
  startVsCpu(level: CpuLevelId): void;
  startVersus(): void;
  /** Which device each player would use right now; null = not enough devices for 2 players. */
  versusDevices(): [p1: string, p2: string] | null;
}

interface Page { title: string; options: { label: string; hint: string; run: () => void }[]; back?: () => void }

const LEVELS: { id: CpuLevelId; label: string; hint: string }[] = [
  { id: 'easy', label: 'Easy', hint: 'A relaxed opponent.\nPerfect for learning the combos!' },
  { id: 'normal', label: 'Normal', hint: 'A fair fight. It blocks,\nteleports and hits back.' },
  { id: 'hard', label: 'Hard', hint: 'No mercy and no breaks.\nAre you sure about this?' },
];

export class TitleScene implements Scene {
  private view!: TitleView;
  private page: Page | null = null; // null = "press any button"
  private index = 0;
  private woken = false;
  private inMoves = false;
  private devices = ''; // what the 2-player page currently says

  /** `demo`: the fight behind the menu. `level`: the difficulty highlighted first.
   *  `showcase`: whose move list Controls shows.
   *  `skipPress`: straight to the menu (coming back from a fight). */
  constructor(private demo: Scene, private input: MenuInput, private actions: TitleActions,
    private level: CpuLevelId, private skipPress: boolean, private showcase: CharacterDef) {}

  enter() {
    this.demo.enter?.();
    this.view = new TitleView((i) => this.select(i), (i) => { this.select(i); this.confirm(); }, () => this.closeMoves());
    if (this.skipPress) this.open(this.mainPage()); else this.view.showPress();
  }

  /** Any key, button or click (they arrive outside the menu's own input). */
  wake() { this.woken = true; }

  update(dt: number) {
    if (!this.page) this.demo.update(dt); // the menu covers it
    const { move, confirm, back } = this.input.read(dt);
    if (!this.page) {
      // this press only opens the menu: whatever it was, it's dropped by the read above
      if (this.woken) { menuSfx.confirm(); this.open(this.mainPage()); }
      return;
    }
    if (this.inMoves) { if (confirm || back) this.closeMoves(); return; }
    if (this.page.title === VERSUS && String(this.actions.versusDevices()) !== this.devices) this.open(this.versusPage()); // plugged in / out
    const n = this.page.options.length;
    if (move) this.select((this.index + move + n) % n);
    if (back && this.page.back) { menuSfx.back(); this.page.back(); } else if (confirm) this.confirm();
  }

  render(renderer: THREE.WebGLRenderer) { if (!this.page) this.demo.render(renderer); }
  resize(width: number, height: number) { this.demo.resize?.(width, height); }

  exit() {
    this.view.close();
    this.demo.exit?.();
  }

  // ---------------- pages ----------------

  private mainPage(): Page {
    return {
      title: 'Main Menu',
      options: [
        { label: '1 Player', hint: 'Fight against the computer.\nHow strong should it be?', run: () => this.open(this.levelPage(), LEVELS.findIndex((l) => l.id === this.level)) },
        { label: '2 Players', hint: 'Grab a controller and settle it\nwith someone on the same couch!', run: () => this.open(this.versusPage()) },
        { label: 'Controls', hint: 'Every button, combo\nand technique.', run: () => { this.inMoves = true; this.view.showMoves(this.showcase); } },
      ],
    };
  }

  private levelPage(): Page {
    return {
      title: 'Difficulty',
      options: LEVELS.map(({ id, label, hint }) => ({ label, hint, run: () => this.actions.startVsCpu(id) })),
      back: () => this.open(this.mainPage()),
    };
  }

  private versusPage(): Page {
    const d = this.actions.versusDevices();
    this.devices = String(d);
    const back = () => this.open(this.mainPage(), 1);
    return {
      title: VERSUS,
      options: [
        ...(d ? [{ label: 'Fight!', hint: `1P: ${d[0]}\n2P: ${d[1]}`, run: () => this.actions.startVersus() }] : []),
        { label: 'Back', hint: d ? 'Return to the main menu.' : 'Connect a controller and\npress any button on it.', run: back },
      ],
      back,
    };
  }

  // ---------------- navigation ----------------

  private open(page: Page, index = 0) {
    this.page = page;
    this.index = index;
    this.view.showPage(page);
    this.view.highlight(index);
  }

  private select(i: number) {
    if (i === this.index) return;
    this.index = i;
    this.view.highlight(i);
    menuSfx.move();
  }

  private closeMoves() { this.inMoves = false; menuSfx.back(); this.view.showMoves(null); }

  private confirm() { menuSfx.confirm(); this.page?.options[this.index].run(); }
}

const VERSUS = '2 Players';
