import type { AttackDef } from '../../data/attacks';
import type { PiuPiuDef } from '../../data/specials';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

/**
 * Nandão's special: gets his phone out, opens the cover and sends good-morning pictures.
 *  1. cutscene, on him: the phone, and the first pictures leaving it
 *  2. cutscene, on the opponent: they all arrive, one by one, and hurt
 *  3. back in the fight: a short window to hit him and call the rest off
 *  4. the storage is full and the whole arena blows up
 */
export class PiuPiuSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** Pictures seen leaving the phone, and pictures that reached the opponent. */
  sent = 0;
  landed = 0;
  exploded = false;
  /** When the camera cuts to the opponent, when the cutscene ends, and when it all blows up. */
  readonly cutAt: number;
  readonly cutsceneEnd: number;
  readonly boomAt: number;
  private readonly picture: AttackDef;
  private readonly lastPicture: AttackDef;
  private readonly boom: AttackDef;

  constructor(readonly def: PiuPiuDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.cutAt = def.openTime + (def.sendCount - 1) * def.sendInterval + def.sendHold;
    this.cutsceneEnd = this.landsAt(def.count - 1) + def.landHold;
    this.boomAt = this.cutsceneEnd + def.window;
    this.duration = this.boomAt + def.recovery;
    const base = { startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0, unblockable: true };
    // a picture never knocks out: the explosion must be seen
    this.picture = { ...base, id: 'piupiu', hit: 'light', stun: def.landInterval + 0.15, push: 0.3, damage: def.pictureDamage, rapid: true, spares: true };
    this.lastPicture = { ...this.picture, stun: def.landHold }; // free again exactly when the window opens
    this.boom = { ...base, id: 'storageFull', hit: 'heavy', damage: def.damage - def.pictureDamage * def.count };
  }

  /** When picture `i` leaves the phone / hits the opponent. */
  sentAt(i: number) { return this.def.openTime + i * this.def.sendInterval; }
  landsAt(i: number) { return this.cutAt + this.def.landDelay + i * this.def.landInterval; }

  get cinematic() { return this.t < this.cutsceneEnd; }
  readonly takesOver = true;
  get pending() { return !this.exploded; }
  /** The window: a hit now calls off the explosion. */
  get windingUp() { return !this.cinematic && !this.exploded; }

  start() { this.t = 0; this.sent = 0; this.landed = 0; this.exploded = false; }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    if (this.sent < this.def.sendCount && this.t >= this.sentAt(this.sent)) {
      this.sent++;
      host.emit({ type: 'piupiu', fighter: me });
    }
    if (this.landed < this.def.count && this.t >= this.landsAt(this.landed)) {
      this.landed++;
      host.emit({ type: 'piupiu', fighter: me });
      me.opponent.receive(this.landed === this.def.count ? this.lastPicture : this.picture, me);
    }
    if (!this.exploded && this.t >= this.boomAt) {
      this.exploded = true;
      host.emit({ type: 'arenaBlast', fighter: me });
      me.opponent.receive(this.boom, me);
    }
    return this.t >= this.duration ? 'done' : 'running';
  }
}
