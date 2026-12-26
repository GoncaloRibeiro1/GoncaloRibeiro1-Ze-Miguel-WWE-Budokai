import type { AttackDef } from '../../data/attacks';
import type { PhotoDef } from '../../data/specials';
import { placeBeside } from '../arenas/ArenaRules';
import type { FighterHost, FighterModel } from '../FighterModel';
import type { SpecialMove } from './SpecialMove';

type Beat = 'photoFocus' | 'photoSnap' | 'photoCall' | 'photoView' | 'photoLast' | 'photoBlast' | 'photoDaze';

/**
 * Márcia wants a picture of the opponent. All of it is a cutscene, and nobody can get out of it.
 *  1. down on one knee with her phone, she takes her time, and takes it
 *  2. up again to look at it: half of them is missing, so she calls them back to pose
 *  3. down again, but this time the flash grows and grows until it blows up in their face. Covered in soot, they see stars and keel over
 * The opponent is still lying there when the fight goes on.
 */
export class PhotoSpecial implements SpecialMove {
  readonly name: string;
  readonly kiCost: number;
  readonly duration: number;
  /** Seconds since the start. */
  t = 0;
  /** The picture, up on her feet and looking at it, calling them, back on her knee. */
  readonly snapAt: number;
  readonly viewAt: number;
  readonly callAt: number;
  readonly againAt: number;
  /** The second flash starts to grow, blows up (the damage), they start to fall, and the thud. */
  readonly flashAt: number;
  readonly hitAt: number;
  readonly fallAt: number;
  readonly thudAt: number;
  /** What happens when, in order, and how much of it already has. */
  private readonly script: { at: number; type: Beat }[];
  private next = 0;
  private hurt = false;
  private fallen = false;
  private readonly flash: AttackDef;

  constructor(readonly def: PhotoDef) {
    this.name = def.name;
    this.kiCost = def.kiCost;
    this.snapAt = def.kneelTime + def.aimTime;
    this.viewAt = this.snapAt + def.snapHold + def.riseTime;
    this.callAt = this.viewAt + def.viewTime;
    this.againAt = this.callAt + def.callTime;
    this.flashAt = this.againAt + def.kneelTime + def.aimAgainTime;
    this.hitAt = this.flashAt + def.flashTime;
    this.fallAt = this.hitAt + def.dazeTime;
    this.thudAt = this.fallAt + def.fallTime;
    this.duration = this.thudAt + def.lieTime;
    const focus = (from: number, time: number) => [0.25, 0.65].map((k) => ({ at: from + def.kneelTime + time * k, type: 'photoFocus' as const }));
    this.script = [
      ...focus(0, def.aimTime), { at: this.snapAt, type: 'photoSnap' },
      { at: this.viewAt, type: 'photoView' }, { at: this.callAt, type: 'photoCall' },
      ...focus(this.againAt, def.aimAgainTime), { at: this.flashAt, type: 'photoLast' },
      { at: this.hitAt, type: 'photoBlast' }, { at: this.hitAt + 0.3, type: 'photoDaze' },
    ];
    this.flash = {
      id: 'photo', startup: 0, active: 0, recovery: 0, chain: 0, range: 0, lunge: 0, kiGain: 0,
      hit: 'heavy', unblockable: true, pins: true, damage: def.damage,
    };
  }

  readonly cinematic = true;
  readonly takesOver = true;
  get pending() { return !this.hurt; }
  readonly windingUp = false;

  start(me: FighterModel) {
    this.t = 0;
    this.next = 0;
    this.hurt = this.fallen = false;
    const opp = me.opponent, dir = me.pos.clone().sub(opp.pos);
    opp.standInArena();
    me.standInArena();
    // far enough to get all of them in the picture: less where there's no room
    for (const dist of this.def.apart) if (placeBeside(me.arena, opp.pos, dir, dist, me.pos)) break;
    me.pos.y = me.floor;
  }

  update(dt: number, me: FighterModel, host: FighterHost) {
    this.t += dt;
    const opp = me.opponent;
    while (this.next < this.script.length && this.t >= this.script[this.next].at) host.emit({ type: this.script[this.next++].type, fighter: me });
    if (!this.hurt && this.t >= this.hitAt) {
      this.hurt = true;
      opp.receive(this.flash, me);
      opp.vel.set(0, 0, 0); // even a knock-out: they just drop where they are
    }
    if (!this.fallen && this.t >= this.thudAt) {
      this.fallen = true;
      host.emit({ type: 'land', fighter: opp, hard: true });
    }
    if (this.t < this.duration) return 'running';
    if (opp.state === 'pinned') opp.setState('down');
    return 'done';
  }
}
