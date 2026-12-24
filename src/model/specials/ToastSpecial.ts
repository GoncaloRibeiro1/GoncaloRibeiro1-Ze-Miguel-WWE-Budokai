import * as THREE from 'three';
import type { AttackDef } from '../../data/attacks';
import type { ToastDef } from '../../data/specials';
import type { FighterInput } from '../FighterInput';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { MatchEvent } from '../events';
import type { SpecialMove } from './SpecialMove';

const APART = 1.5; // metres between them, with the bar in the middle

/** Parts of the time spent on two glasses: bottle in hand, over the 1st, over the 2nd, bottle back down. */
export const POUR = { grab: 0.16, first: [0.3, 0.54], second: [0.62, 0.84] } as const;

/**
 * Leo's special: a round at his bar, all of it a cutscene that nothing can stop.
 *  1. on him: he ducks for two shot glasses, then two AEFEUP cups, and fills them with his left hand
 *  2. he and the opponent clink the shots and down them
 *  3. "penálti": both hammer punch to empty their cup first
 *  4. back in the fight, whoever lost is hit (a draw hurts nobody); after a few rounds both are drunk (FighterModel.drink)
 */
export class ToastSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  readonly windingUp = false;
  /** Seconds since the start. */
  t = 0;
  /** When each part starts. */
  readonly beersAt: number;
  readonly toastAt: number;
  readonly clinkAt: number;
  readonly readyAt: number;
  readonly raceAt: number;
  /** When the race ended, and who won it (null = a draw). */
  raceEnd = Infinity;
  winner: FighterModel | null = null;
  /** Punch presses in the race so far: [him, the opponent]. */
  readonly gulps: [number, number] = [0, 0];
  private heard = [0, 0];
  private over = false;
  private cue = 0;
  private readonly cues: [at: number, event: (me: FighterModel) => MatchEvent][];
  private readonly knock: AttackDef;

  constructor(readonly def: ToastDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.beersAt = def.fetchTime + def.shotsTime;
    this.toastAt = this.beersAt + def.beersTime;
    this.clinkAt = this.toastAt + def.toastTime * 0.33;
    this.readyAt = this.toastAt + def.toastTime;
    this.raceAt = this.readyAt + def.readyTime;
    this.duration = this.raceAt + def.raceTime + def.resultTime; // at the longest
    this.knock = { id: 'penalti', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0, hit: 'heavy', unblockable: true, damage: def.damage };
    const down = (fighter: FighterModel): MatchEvent => ({ type: 'glassDown', fighter });
    const pour = (fighter: FighterModel): MatchEvent => ({ type: 'pour', fighter });
    this.cues = [
      [def.fetchTime * 0.45, down], [def.fetchTime * 0.95, down],
      ...[0, 1, 2, 3].map((i): [number, typeof pour] => [this.pours(i)[0], pour]),
      [this.clinkAt, (fighter) => ({ type: 'clink', fighter })],
      [this.toastAt + def.toastTime * 0.55, (fighter) => ({ type: 'gulp', fighter })],
      [this.toastAt + def.toastTime * 0.86, down],
      [this.raceAt, (fighter) => ({ type: 'raceGo', fighter })],
    ];
  }

  /** From when to when glass `i` is being filled: 0, 1 = shots; 2, 3 = cups. */
  pours(i: number): [number, number] {
    const [at, time] = i < 2 ? [this.def.fetchTime, this.def.shotsTime] : [this.beersAt, this.def.beersTime];
    const [a, b] = i % 2 ? POUR.second : POUR.first;
    return [at + a * time, at + b * time];
  }

  get cinematic() { return !this.over; }
  get racing() { return this.t >= this.raceAt && this.raceEnd === Infinity; }
  get mashing() { return this.racing; }

  start(me: FighterModel) {
    this.t = this.cue = 0;
    this.raceEnd = Infinity;
    this.winner = null;
    this.over = false;
    this.gulps.fill(0); this.heard.fill(0);
    this.stand(me); // a bar needs a floor
  }

  input(mine: FighterInput, theirs: FighterInput) {
    if (!this.racing) return;
    if (mine.punch) this.gulps[0]++;
    if (theirs.punch) this.gulps[1]++;
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    const opp = me.opponent, wasAt = this.t;
    if (opp.state === 'ko') { this.over = true; return 'done'; } // something already in flight got them: nobody to drink with
    this.t += dt;
    while (this.cue < this.cues.length && this.t >= this.cues[this.cue][0]) host.emit(this.cues[this.cue++][1](me));
    if (wasAt < this.toastAt && this.t >= this.toastAt) this.meet(me);

    [me, opp].forEach((fighter, i) => {
      if (this.gulps[i] > this.heard[i]) { this.heard[i] = this.gulps[i]; host.emit({ type: 'gulp', fighter }); }
    });
    const [mine, theirs] = this.gulps, { presses, raceTime, resultTime } = this.def;
    if (this.racing && (Math.max(mine, theirs) >= presses || this.t >= this.raceAt + raceTime)) {
      this.raceEnd = this.t;
      this.winner = mine === theirs ? null : mine > theirs ? me : opp;
      host.emit({ type: 'raceEnd', fighter: me, winner: this.winner });
    }
    if (this.t < this.raceEnd + resultTime) return 'running';

    this.over = true;
    if (this.winner) this.winner.opponent.receive(this.knock, this.winner);
    if (!me.def.juice && !opp.def.juice) for (const f of [me, opp]) f.drink(this.def.drunk, this.def.drunkFrom);
    return this.winner === opp ? 'running' : 'done'; // hit himself: that already took him out of the special
  }

  private stand(f: FighterModel) {
    f.awayDir = null;
    f.standInArena();
  }

  /** The opponent joins him at the bar. */
  private meet(me: FighterModel) {
    const opp = me.opponent, dir = opp.pos.clone().sub(me.pos).setY(0);
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    this.stand(me); this.stand(opp);
    opp.setState('idle');
    opp.pos.copy(me.pos).addScaledVector(dir.normalize(), APART);
    const { inner } = me.arena.def;
    for (const axis of ['x', 'z'] as const) { // both inside the arena
      const out = opp.pos[axis] - THREE.MathUtils.clamp(opp.pos[axis], -inner, inner);
      me.pos[axis] -= out; opp.pos[axis] -= out;
    }
  }
}
