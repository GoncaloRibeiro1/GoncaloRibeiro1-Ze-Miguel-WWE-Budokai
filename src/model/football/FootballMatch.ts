import { Vector3 } from 'three';
import type { EventBus } from '../../core/EventBus';
import { RING } from '../../data/config';
import { BALL, PITCH, PLAY, SLIDE, TOOLS, type GoalDef, type Tool } from '../../data/football';
import type { Rect } from '../../data/floorPlan';
import { solidsOf, wayOut } from '../arenas/solids';
import { seededRandom } from '../random';
import { Walker } from '../Walker';

// ============================================================
//  Futebol de Cave: one against one, round the snooker table.
//  Fixed steps, and the only luck in it is seeded: same inputs and
//  seed, same game.
//  Player 0 defends goal 0 and scores in goal 1.
// ============================================================

export type Side = 0 | 1;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);

export type FootballEvent =
  | { type: 'whistle' }                                    // play!
  | { type: 'swing'; side: Side }
  | { type: 'charged'; side: Side }                        // it can't get any harder
  | { type: 'kick'; side: Side; power: number }            // 0 = a tap .. 1
  | { type: 'slide'; side: Side }
  | { type: 'tackled'; side: Side }                        // `side`: brought down
  | { type: 'bounce'; speed: number }
  | { type: 'block'; side: Side }                          // a hard ball against someone
  | { type: 'post' }
  | { type: 'out'; side: Side }                            // `side`: gets the ball
  | { type: 'goal'; side: Side; own: boolean }             // `side`: scored
  | { type: 'over'; winner: Side };

/** What a player wants, in the world. */
export interface FootballInput { x: number; z: number; kick: boolean; /** The button is still down. */ held: boolean; slide: boolean }

export class FootballPlayer {
  readonly body: Walker;
  /** windup: drawing back, for as long as the button is held. slide: a tackle along the floor. down: brought down by one. */
  state: 'free' | 'windup' | 'recover' | 'slide' | 'down' | 'getup' = 'free';
  t = 0;            // seconds in this state
  hit = false;      // this slide has brought the other one down
  safe = 0;         // can't be brought down for this long
  lock = 0;         // can't touch the ball for this long
  readonly stats;

  constructor(readonly side: Side, readonly tool: Tool, solids: readonly Rect[]) {
    this.body = new Walker(solids);
    this.stats = TOOLS[tool];
  }

  get onFeet() { return this.state === 'free' || this.state === 'windup' || this.state === 'recover'; }

  /** How far the shot is charged, 0..1. */
  get power() { return this.state === 'windup' ? Math.min(1, this.t / PLAY.chargeTime) : 0; }
}

const Y = RING.matY;
/** kickoff: everyone waits. out / goal: it stands still for a moment. */
export type Phase = 'kickoff' | 'play' | 'out' | 'goal' | 'over';

export class FootballMatch {
  readonly players: [FootballPlayer, FootballPlayer];
  readonly ball = { pos: new Vector3(), vel: new Vector3() };
  score: [number, number] = [0, 0];
  phase: Phase = 'kickoff';
  phaseT = 0;
  /** Whose feet (or stick) the ball is at. */
  owner: Side | null = null;
  lastTouch: Side = 0;
  /** Who last did something with it on purpose: a shot that goes in off someone is still a goal, not an own goal. */
  private lastPlayed: Side = 0;
  /** This shot can't be stopped by the other player (PLAY.unstoppable). */
  private unstoppable = false;
  private random: () => number;
  /** Who starts with the ball next. */
  restarts: Side = 0;
  winner: Side | null = null;
  private readonly solids: Rect[]; // for the ball

  constructor(tools: readonly [Tool, Tool], private events: EventBus<FootballEvent>, seed = 1) {
    this.random = seededRandom(seed);
    const all = [...solidsOf(PITCH.plan), PITCH.door], forPlayers = [...all, PITCH.beyond];
    this.solids = [...all.filter((s) => s.x0 !== PITCH.table.x0 || s.z0 !== PITCH.table.z0), ...PITCH.legs];
    this.players = [new FootballPlayer(0, tools[0], forPlayers), new FootballPlayer(1, tools[1], forPlayers)];
    this.restart(0);
  }

  /** From someone's own goal, the ball at their feet. */
  private restart(side: Side) {
    const mine = PITCH.goals[side], theirs = PITCH.goals[other(side)], taker = this.players[side], waiting = this.players[other(side)];
    const z = mine.front + mine.out * 0.34;
    taker.body.put(mine.x, Y, z, mine.x, z + mine.out);
    waiting.body.put(theirs.x, Y, theirs.front + theirs.out * 1.3, mine.x, mine.z);
    for (const p of this.players) { p.state = 'free'; p.t = p.lock = p.safe = 0; }
    this.ball.pos.set(mine.x, Y + BALL.radius, z + mine.out * taker.stats.carry);
    this.ball.vel.set(0, 0, 0);
    this.owner = this.lastTouch = this.lastPlayed = side;
    this.enter('kickoff');
  }

  /** Sliding tackles: once someone is a goal away from winning, for whoever is behind, or for both when it's even. */
  canSlide(side: Side) { return Math.max(...this.score) >= SLIDE.fromGoals && this.score[side] <= this.score[other(side)]; }

  private enter(phase: Phase) { this.phase = phase; this.phaseT = 0; }

  step(dt: number, inputs: readonly [FootballInput, FootballInput]) {
    this.phaseT += dt;
    if (this.phase === 'kickoff') {
      if (this.phaseT < PLAY.kickoff) return;
      this.enter('play');
      this.events.emit({ type: 'whistle' });
    }
    if (this.phase === 'out' && this.phaseT > PLAY.outPause) { this.restart(this.restarts); return; }
    if (this.phase === 'goal' && this.phaseT > PLAY.goalPause) { this.restart(this.restarts); return; }

    const playing = this.phase === 'play';
    this.players.forEach((p, i) => this.movePlayer(p, playing ? inputs[i] : { x: 0, z: 0, kick: false, held: false, slide: false }, dt));
    this.keepApart();
    if (playing) { this.tackle(); this.touch(); }
    this.moveBall(dt);
    if (playing) this.referee();
  }

  private movePlayer(p: FootballPlayer, it: FootballInput, dt: number) {
    const before = p.power;
    p.t += dt;
    if (before < 1 && p.power === 1) this.events.emit({ type: 'charged', side: p.side });
    p.lock = Math.max(0, p.lock - dt);
    p.safe = Math.max(0, p.safe - dt);
    if (!p.onFeet) { this.onTheFloor(p, dt); return; }
    const s = p.stats;
    if (it.slide && p.state !== 'recover' && this.owner !== p.side && this.canSlide(p.side)) { this.slide(p, it); return; }
    if (p.state === 'free' && it.kick) { p.state = 'windup'; p.t = 0; }
    p.body.step(dt, it.x, it.z, (this.owner === p.side ? s.withBall : s.speed) * (p.state === 'free' ? 1 : PLAY.chargePace));
    if (p.state === 'windup' && p.t >= s.windup && !it.held) {
      const { power } = p;
      p.state = 'recover'; p.t = 0;
      this.events.emit({ type: 'swing', side: p.side });
      this.kick(p, it, power);
    }
    else if (p.state === 'recover' && p.t >= s.recover) { p.state = 'free'; p.t = 0; }
  }

  private slide(p: FootballPlayer, it: FootballInput) {
    const { pos, dir } = p.body, them = this.players[other(p.side)].body.pos, dx = them.x - pos.x, dz = them.z - pos.z;
    let a = Math.hypot(it.x, it.z) > 0.3 ? Math.atan2(it.z, it.x) : Math.atan2(dir.z, dir.x);
    const to = Math.atan2(dz, dx), off = Math.atan2(Math.sin(to - a), Math.cos(to - a));
    if (Math.abs(off) < SLIDE.helpCone && Math.hypot(dx, dz) < SLIDE.helpDist) a += off * SLIDE.help;
    dir.set(Math.cos(a), 0, Math.sin(a));
    p.state = 'slide'; p.t = 0; p.hit = false;
    this.events.emit({ type: 'slide', side: p.side });
  }

  /** Sliding, lying there, getting up. */
  private onTheFloor(p: FootballPlayer, dt: number) {
    const { body } = p, swept = this.players[other(p.side)].body.dir;
    if (p.state === 'slide') {
      const v = SLIDE.speed * Math.max(0, 1 - p.t / SLIDE.time);
      body.glide(dt, body.dir.x * v, body.dir.z * v);
      if (p.t >= SLIDE.time + (p.hit ? 0 : SLIDE.missed)) { p.state = 'getup'; p.t = 0; }
    } else if (p.state === 'down') {
      const v = SLIDE.thrown * Math.max(0, 1 - p.t / 0.35);
      body.glide(dt, swept.x * v, swept.z * v);
      if (p.t >= SLIDE.down) { p.state = 'getup'; p.t = 0; }
    } else {
      body.glide(dt, 0, 0);
      if (p.t >= SLIDE.getUp) { p.state = 'free'; p.t = 0; }
    }
  }

  /** A slide reaching the other one's legs, or the ball. */
  private tackle() {
    for (const p of this.players) {
      if (p.state !== 'slide' || p.t < SLIDE.hits[0] || p.t > SLIDE.hits[1]) continue;
      const them = this.players[other(p.side)], { pos, dir } = p.body, { ball } = this;
      const dx = them.body.pos.x - pos.x, dz = them.body.pos.z - pos.z;
      const legs = !p.hit && them.safe === 0 && them.state !== 'down' && them.state !== 'getup' && Math.hypot(dx, dz) < SLIDE.reach && dx * dir.x + dz * dir.z > 0;
      if (legs) {
        p.hit = true;
        them.state = 'down'; them.t = 0;
        them.safe = SLIDE.down + SLIDE.getUp + SLIDE.safe;
      }
      const theirs = this.owner === them.side;
      if ((legs && theirs) || (p.lock === 0 && this.distance(p) < SLIDE.reach)) {
        this.owner = null;
        this.lastTouch = this.lastPlayed = p.side;
        ball.vel.set(dir.x * SLIDE.poke, 1, dir.z * SLIDE.poke);
        p.lock = PLAY.retake;
      }
      if (legs) this.events.emit({ type: 'tackled', side: them.side });
    }
  }

  private distance(p: FootballPlayer) { return Math.hypot(this.ball.pos.x - p.body.pos.x, this.ball.pos.z - p.body.pos.z); }

  /** Where they push the stick, or else where they look; helped a little when that's nearly at the goal. */
  private kick(p: FootballPlayer, it: FootballInput, power: number) {
    const { pos, vel } = this.ball;
    if (this.phase !== 'play' || this.distance(p) > p.stats.reach) return; // thin air
    let a = Math.hypot(it.x, it.z) > 0.3 ? Math.atan2(it.z, it.x) : Math.atan2(p.body.dir.z, p.body.dir.x);
    const g = PITCH.goals[other(p.side)], gx = Math.min(g.x1 - 0.25, Math.max(g.x0 + 0.25, pos.x));
    const to = Math.atan2(g.front - pos.z, gx - pos.x), off = Math.atan2(Math.sin(to - a), Math.cos(to - a));
    if (Math.abs(off) < PLAY.aimCone && this.clear(pos.x, pos.z, gx, g.front + g.out * 0.2)) a += off * PLAY.aimHelp;
    const { shot, lift } = p.stats, speed = (shot[0] + (shot[1] - shot[0]) * power) * (power === 1 ? PLAY.fullPower : 1);
    vel.set(Math.cos(a) * speed, lift[0] + (lift[1] - lift[0]) * power, Math.sin(a) * speed);
    if (this.owner !== null && this.owner !== p.side) this.players[this.owner].lock = PLAY.retake;
    this.owner = null;
    this.lastTouch = this.lastPlayed = p.side;
    p.lock = PLAY.retake;
    this.unstoppable = power === 1 && this.random() < PLAY.unstoppable;
    this.events.emit({ type: 'kick', side: p.side, power });
  }

  /** Could the ball roll straight from here to there? (players don't count) */
  clear(x0: number, z0: number, x1: number, z1: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.12) || 1;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      if (this.solids.some((s) => wayOut(s, x, z, BALL.radius * 0.8))) return false;
    }
    return true;
  }

  private keepApart() {
    if (this.players.some((p) => !p.onFeet)) return; // over or past someone on the floor
    const [a, b] = this.players.map((p) => p.body), dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    if (d >= PLAY.bodies) return;
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0, by = (PLAY.bodies - d) / 2;
    a.pos.x -= nx * by; a.pos.z -= nz * by;
    b.pos.x += nx * by; b.pos.z += nz * by;
    a.contain(); b.contain();
  }

  /** Stopping it, losing it to someone in the way, running with it. */
  private touch() {
    const { pos, vel } = this.ball;
    if (this.owner !== null || Math.hypot(vel.x, vel.z) < PLAY.unstoppableUntil) this.unstoppable = false;
    // the nearest one first: neither side is favoured
    const byDistance = [...this.players].sort((a, b) => this.distance(a) - this.distance(b));
    for (const p of byDistance) {
      if (p.side === this.owner || p.lock > 0 || !p.onFeet || (this.unstoppable && p.side !== this.lastPlayed)) continue;
      const d = this.distance(p), rel = Math.hypot(vel.x - p.body.vel.x, vel.z - p.body.vel.z);
      const nx = (pos.x - p.body.pos.x) / (d || 1), nz = (pos.z - p.body.pos.z) / (d || 1), into = -(vel.x * nx + vel.z * nz);
      if (this.owner === null && rel > PLAY.hard) {
        if (d > 0.3 + BALL.radius || into <= 0) continue;
        vel.x += nx * into * (1 + PLAY.blocked); vel.z += nz * into * (1 + PLAY.blocked);
        vel.x *= 0.7; vel.z *= 0.7;
        this.lastTouch = p.side;
        this.events.emit({ type: 'block', side: p.side });
        continue;
      }
      // taking it from someone needs it right at your feet
      if (d > (this.owner === null ? p.stats.touch : 0.3 + BALL.radius)) continue;
      if (this.owner !== null) this.players[this.owner].lock = PLAY.retake;
      this.owner = this.lastTouch = this.lastPlayed = p.side;
    }
    if (this.owner === null) return;
    const p = this.players[this.owner], b = p.body;
    if (this.distance(p) > p.stats.reach + 0.25) { this.owner = null; return; } // it stayed behind something
    // pulled to its place in front of them
    const pull = 14, x = b.pos.x + b.dir.x * p.stats.carry - pos.x, z = b.pos.z + b.dir.z * p.stats.carry - pos.z;
    vel.x = b.vel.x + x * pull; vel.z = b.vel.z + z * pull;
    const v = Math.hypot(vel.x, vel.z), most = 6;
    if (v > most) { vel.x *= most / v; vel.z *= most / v; }
  }

  private moveBall(dt: number) {
    const { pos, vel } = this.ball, r = BALL.radius;
    if (this.owner === null || this.phase !== 'play') {
      const v = Math.hypot(vel.x, vel.z), left = Math.max(0, v - (BALL.slow + BALL.drag * v) * dt);
      if (v > 0) { vel.x *= left / v; vel.z *= left / v; }
    }
    if (this.owner === null) this.rollOut(dt);
    vel.y -= BALL.gravity * dt;
    pos.addScaledVector(vel, dt);
    if (pos.y < Y + r) { pos.y = Y + r; vel.y = vel.y < -0.8 ? -vel.y * BALL.hop : 0; }
    for (let pass = 0; pass < 2; pass++) for (const s of this.solids) {
      const g = PITCH.goals.find((o) => o.x0 === s.x0 && o.z0 === s.z0);
      if (g && this.under(g)) continue;
      const out = wayOut(s, pos.x, pos.z, r);
      if (!out) continue;
      pos.x += out.nx * out.by; pos.z += out.nz * out.by;
      const into = -(vel.x * out.nx + vel.z * out.nz);
      if (into <= 0) continue;
      this.unstoppable = false;
      vel.x += out.nx * into * (1 + BALL.bounce); vel.z += out.nz * into * (1 + BALL.bounce);
      if (into > 1.2 && this.owner === null) this.events.emit(g ? { type: 'post' } : { type: 'bounce', speed: into });
    }
  }

  /** Slow under the snooker table: on to the nearest long side of it. */
  private rollOut(dt: number) {
    const { pos, vel } = this.ball, t = PITCH.table;
    if (pos.x < t.x0 || pos.x > t.x1 || pos.z < t.z0 || pos.z > t.z1 || Math.hypot(vel.x, vel.z) > BALL.rollOut) return;
    const way = Math.abs(vel.x) > 0.3 ? Math.sign(vel.x) : pos.x < t.x ? -1 : 1;
    vel.x += way * BALL.rollOutPull * dt;
    // level with a pair of legs it could bounce between them for ever: off to one side
    const leg = PITCH.legs.find((l) => pos.z > l.z0 - BALL.radius * 1.5 && pos.z < l.z1 + BALL.radius * 1.5);
    if (leg) vel.z += (pos.z * 2 < leg.z0 + leg.z1 ? -1 : 1) * BALL.rollOutPull * dt;
  }

  /** Between the legs of a goal: that part of it is open. */
  private under(g: GoalDef) { const { pos } = this.ball; return pos.x > g.x0 + 0.1 && pos.x < g.x1 - 0.1; }

  private referee() {
    const { pos } = this.ball;
    PITCH.goals.forEach((g, i) => {
      if (this.phase !== 'play' || !this.under(g) || (g.front - pos.z) * g.out < BALL.radius) return;
      const side = other(i as Side);
      this.score[side]++;
      this.ball.vel.multiplyScalar(0.2); // it stays in there
      this.owner = null;
      this.restarts = i as Side;
      this.events.emit({ type: 'goal', side, own: this.lastPlayed !== side });
      if (this.score[side] < PLAY.goalsToWin) { this.enter('goal'); return; }
      this.winner = side;
      this.enter('over');
      this.events.emit({ type: 'over', winner: side });
    });
    if (this.phase !== 'play' || pos.x > PITCH.line.x - BALL.radius) return;
    this.owner = null;
    this.restarts = other(this.lastTouch);
    this.enter('out');
    this.events.emit({ type: 'out', side: this.restarts });
  }
}
