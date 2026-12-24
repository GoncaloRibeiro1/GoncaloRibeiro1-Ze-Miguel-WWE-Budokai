import { Vector3 } from 'three';
import { ARENAS } from '../data/arenas';
import { PITCH, PLAY, type FootballLevel } from '../data/football';
import { createArenaRules } from '../model/arenas';
import { other, type FootballMatch, type Side } from '../model/football/FootballMatch';
import { emptyIntent, type IController, type Intent } from './IController';
import { Navigator } from './Navigator';

const LANES = [-1.22, 2.02]; // x of the way past the snooker table, on either side of it
const TABLE = { z0: 1.6, z1: 5.6 };
const SLIDE_FROM = 2.1;                                  // metres: as far as a slide gets
const SLIDE_REST: readonly [number, number] = [1.2, 2.2]; // seconds between two of them
const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

/** Plays Futebol de Cave. Like every CPU, it only knows what the model says. */
export class FootballCpu implements IController {
  private arena = createArenaRules(ARENAS.find((a) => a.id === 'basement')!);
  private way = new Navigator(this.arena);
  private thinkT = 0;
  private lane = 1;
  private hadBall = false;
  private shot: { left: number; aim: () => number } | null = null; // charging: seconds until it lets go, and where to
  private slideT = 0; // seconds until it may think of a sliding tackle again
  private press = false; // go for the ball, not for the goal line

  constructor(private match: FootballMatch, private side: Side, private level: FootballLevel) {}

  read(dt: number): Intent {
    const it = emptyIntent('world'), m = this.match;
    if (m.phase !== 'play') { this.thinkT = 0.3; this.hadBall = false; this.shot = null; return it; }
    this.thinkT -= dt;
    this.slideT -= dt;
    const thinks = this.thinkT <= 0;
    if (thinks) this.thinkT = between(this.level.reaction);

    if (this.wantsSlide(dt)) return this.slideAt(it);
    const mine = m.owner === this.side;
    if (mine) this.attack(it, thinks); else this.defend(it, thinks);
    this.hadBall = mine;
    if (this.shot) { // goes on moving meanwhile
      this.shot.left -= dt;
      it.kickHeld = this.shot.left > 0;
      if (!it.kickHeld) { const a = this.shot.aim(); it.x = Math.cos(a); it.y = Math.sin(a); this.shot = null; return it; }
    }
    it.x *= this.level.pace; it.y *= this.level.pace;
    return it;
  }

  /** A sliding tackle, when it's allowed: at whoever has the ball, or is about to get it. Looked at all the time, not only when it thinks. */
  private wantsSlide(dt: number) {
    const m = this.match, p = m.players[this.side], them = m.players[other(this.side)], ball = m.ball.pos;
    if (!m.canSlide(this.side) || m.owner === this.side || p.state === 'recover' || !p.onFeet || !them.onFeet || them.safe > 0 || this.slideT > 0) return false;
    const { pos } = this.me, to = this.ahead(), near = Math.hypot(to.x - pos.x, to.z - pos.z);
    const theirs = m.owner === them.side || Math.hypot(ball.x - to.x, ball.z - to.z) < 1.3;
    if (!theirs || near > SLIDE_FROM || !this.arena.canWalk(pos, to)) return false;
    return Math.random() < 1 - Math.exp(-this.level.slide * dt);
  }

  private slideAt(it: Intent) {
    const { pos } = this.me, to = this.ahead(), d = Math.hypot(to.x - pos.x, to.z - pos.z) || 1;
    it.x = (to.x - pos.x) / d; it.y = (to.z - pos.z) / d; it.punch = true;
    this.shot = null;
    this.slideT = between(SLIDE_REST);
    return it;
  }

  /** Where the other one will be when a slide gets there. */
  private ahead() { return this.them.pos.clone().addScaledVector(this.them.vel, 0.2); }

  /** Press the button, and let go `seconds` later. `aim`: which way by then. */
  private shoot(it: Intent, seconds: number, aim: () => number) {
    if (this.shot) return;
    it.kick = it.kickHeld = true;
    this.shot = { left: Math.max(this.match.players[this.side].stats.windup + 0.03, seconds), aim };
  }

  private get me() { return this.match.players[this.side].body; }
  private get them() { return this.match.players[other(this.side)].body; }

  private attack(it: Intent, thinks: boolean) {
    const m = this.match, me = this.me.pos, them = this.them.pos, ball = m.ball.pos, g = PITCH.goals[other(this.side)];
    if (!this.hadBall || (thinks && this.blocked() && Math.random() < 0.3)) this.lane = this.pickLane();

    const dist = Math.hypot(g.x - ball.x, g.front - ball.z), free = m.clear(ball.x, ball.z, g.x, g.front + g.out * 0.2);
    if (thinks && free && (dist < this.level.range || (this.blocked() && Math.random() < 0.5))) {
      const off = (Math.random() - 0.5) * 2 * this.level.aim; // the further, the longer it charges
      const charge = Math.random() < this.level.full ? PLAY.chargeTime + 0.05 : Math.min(this.level.charge, dist * 0.15);
      this.shoot(it, this.blocked() ? 0.2 : charge, () => Math.atan2(g.front - ball.z, g.x - ball.x) + off);
    }
    if (thinks && this.blocked() && Math.random() < 0.25) { // round them, off the wall
      const side = Math.random() < 0.5 ? 0.5 : -0.5;
      this.shoot(it, 0.15, () => Math.atan2(them.z - me.z, them.x - me.x) + side);
    }
    // past the snooker table by its lane first, unless it's behind already
    const passed = g.out > 0 ? me.z < TABLE.z0 : me.z > TABLE.z1;
    this.go(it, passed ? new Vector3(g.x, 0, g.front + g.out * 0.9) : new Vector3(LANES[this.lane], 0, g.out > 0 ? TABLE.z0 - 0.3 : TABLE.z1 + 0.3), !passed);
  }

  private defend(it: Intent, thinks: boolean) {
    const m = this.match, me = this.me.pos, ball = m.ball, g = PITCH.goals[this.side];
    const d = Math.hypot(ball.pos.x - me.x, ball.pos.z - me.z);
    if (thinks) this.press = m.owner === null || d < 2.6 || Math.random() < 0.35;
    if (thinks && d < m.players[this.side].stats.reach && Math.random() < this.level.tackle) { // kick it away, towards the other goal
      const to = PITCH.goals[other(this.side)], off = (Math.random() - 0.5) * this.level.aim * 3;
      this.shoot(it, 0.12, () => Math.atan2(to.front - ball.pos.z, to.x - ball.pos.x) + off);
    }
    if (this.press) this.go(it, ball.pos.clone().addScaledVector(ball.vel, m.owner === null ? 0.25 : 0.1), false);
    else this.go(it, new Vector3(g.x, 0, g.front + g.out * 0.9).lerp(ball.pos, 0.25), false);
  }

  /** Is the other one standing in front of the ball? */
  private blocked() {
    const { pos, dir } = this.me, x = this.them.pos.x - pos.x, z = this.them.pos.z - pos.z, d = Math.hypot(x, z);
    return d < 1.7 && (x * dir.x + z * dir.z) / (d || 1) > 0.5;
  }

  /** The side of the table the other one isn't on, mostly. */
  private pickLane() {
    const free = this.them.pos.x > 0.4 ? 0 : 1;
    return Math.random() < 0.7 ? free : 1 - free;
  }

  private go(it: Intent, to: Vector3, lane: boolean) {
    // the short way may be the other lane: get beside the table on the right side first
    const me = this.me.pos, inLane = me.z > TABLE.z0 - 0.3 && me.z < TABLE.z1 + 0.3;
    if (lane && !inLane) to = new Vector3(LANES[this.lane], 0, me.z < TABLE.z0 ? TABLE.z0 : TABLE.z1);
    const dir = this.way.towards(me, to) ?? to.clone().sub(me).setY(0).clampLength(0, 1);
    it.x = dir.x; it.y = dir.z;
  }
}
