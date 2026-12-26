import type { MenuInput } from '../controller/MenuInput';
import type { Scene } from '../core/Scene';
import type { BracketMatch, Tournament } from '../model/Tournament';
import { winChance } from '../model/winChance';
import { menuSfx } from '../view/AudioView';
import { BracketView } from '../view/BracketView';
import type { Entrant } from './EntrantSelectScene';

// ============================================================
//  The tournament's home. First the draw: all the places flick
//  through the entrants and stop at the same time. Then it
//  goes fight by fight: with a player in it, off to fight and back
//  here; between two CPUs, the winner is decided on the spot (by their stats and some luck).
//  The same scene is kept for the whole tournament and entered again
//  after every fight.
// ============================================================

export interface BracketActions {
  fight(match: BracketMatch<Entrant>): void;
  /** The final is decided. Returns how many tournaments that character has won now; null = this one doesn't count. */
  won(champion: Entrant): number | null;
  /** Asked to leave half way. */
  leave(): void;
  /** Done looking at the champion. */
  done(): void;
}

const DRAW_TIME = 5;         // seconds all the places spin
const DRAW_STEPS = 48;       // faces each one goes through
const RISE_TIME = 1;         // the winner climbing to the next round
const CPU_FIGHT = 1.1;       // two CPUs scuffling
const CHAMPION_WAIT = 1.5;   // so a leftover press doesn't skip the ending

type Phase = 'draw' | 'rise' | 'next' | 'cpu' | 'champion';

export class BracketScene implements Scene {
  private view!: BracketView;
  private phase: Phase = 'draw';
  private t = 0;
  private match: BracketMatch<Entrant> | null = null;
  private result: 0 | 1 | null = null; // of the fight we're coming back from

  private wins: number | null = null;  // tournaments won with the champion's character

  // the draw
  private places: number[];   // the ones with somebody (not the byes)
  private entrants: Entrant[]; // who ends up in each of them
  private step = -1;

  constructor(private input: MenuInput, private cup: Tournament<Entrant>, private actions: BracketActions) {
    this.places = cup.rounds[0].flatMap((e, i) => (e ? [i] : []));
    this.entrants = cup.rounds[0].filter((e) => e !== null);
  }

  enter() {
    this.view = new BracketView(this.cup.rounds, () => this.confirm());
    if (this.phase === 'draw') { this.view.status('The Draw', 'Who will face whom?', 'to skip'); return; }
    this.view.fill(this.cup.rounds);
    if (this.result !== null) this.decide(this.result); else this.proceed();
  }

  /** The fight is over: shown when the scene is entered again. */
  finished(winner: 0 | 1) { this.result = winner; }

  update(dt: number) {
    const { confirm, back } = this.input.read(dt);
    if (back && this.phase !== 'champion') { menuSfx.back(); this.actions.leave(); return; }
    this.t += dt;
    this.view.update(dt);
    if (this.phase === 'draw') this.draw();
    else if (this.phase === 'rise' && this.t >= RISE_TIME) this.proceed();
    else if (this.phase === 'cpu' && this.t >= CPU_FIGHT) this.decide(this.cpuWinner());
    if (confirm) this.confirm();
  }

  render() {} // the screen is all DOM and covers the canvas

  exit() { this.view.close(); }

  // ---------------- the draw ----------------

  /** Every place flicks through the entrants at once, slower and slower, and they all stop together. */
  private draw() {
    const k = Math.min(1, this.t / DRAW_TIME);
    if (k === 1) { this.land(); return; }
    const step = Math.floor(DRAW_STEPS * (1 - (1 - k) ** 2.2));
    if (step === this.step) return;
    this.step = step;
    const mixed = this.cup.shuffle(this.entrants); // nobody is in two places at the same time
    this.places.forEach((place, i) => this.view.spin(place, mixed[i]));
    menuSfx.move();
  }

  /** Everyone in their real place; the byes go straight up. */
  private land() {
    this.places.forEach((place, i) => this.view.land(place, this.entrants[i]));
    this.view.fill(this.cup.rounds);
    menuSfx.confirm();
    this.wait('rise');
  }

  // ---------------- the fights ----------------

  /** On to the next fight, or the champion. */
  private proceed() {
    this.match = this.cup.next;
    if (!this.match) {
      const who = this.cup.champion!;
      this.view.status('', '', '');
      this.view.champion(who, this.wins);
      menuSfx.fanfare();
      this.wait('champion');
      return;
    }
    const { pair, round } = this.match;
    const human = pair.some((e) => e.device);
    this.view.next(this.match, human);
    this.view.status(ROUND_NAMES[this.cup.rounds.length - 2 - round], pair.map((e) => `${e.tag} ${e.def.name}`).join(' vs '), human ? 'to fight' : 'to skip');
    this.wait(human ? 'next' : 'cpu');
  }

  /** Two CPUs: better stats win more often, but anyone can win. */
  private cpuWinner(): 0 | 1 {
    const [a, b] = this.match!.pair;
    return Math.random() < winChance(a.def, b.def) ? 0 : 1;
  }

  private decide(winner: 0 | 1) {
    const match = this.match!;
    this.result = null;
    this.cup.win(match, winner);
    // counted now and not with the confetti: leaving while they climb doesn't lose it
    if (this.cup.champion) this.wins = this.actions.won(this.cup.champion);
    this.view.rise(match, winner);
    menuSfx.open();
    this.wait('rise');
  }

  private confirm() {
    if (this.phase === 'draw') this.land(); // skip the rest of it
    else if (this.phase === 'next') { menuSfx.confirm(); this.actions.fight(this.match!); }
    else if (this.phase === 'cpu') this.t = CPU_FIGHT;
    else if (this.phase === 'rise') this.t = RISE_TIME;
    else if (this.phase === 'champion' && this.t > CHAMPION_WAIT) this.actions.done();
  }

  private wait(phase: Phase) { this.phase = phase; this.t = 0; }
}

/** From the last one back. */
const ROUND_NAMES = ['The Final', 'Semi-final', 'Quarter-final', 'Round of 16'];
