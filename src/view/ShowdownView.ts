import type { FighterModel } from '../model/FighterModel';
import type { SpecialClashModel } from '../model/SpecialClashModel';
import { drawBust } from './rig';

// ============================================================
//  The cutscene of a special clash: the screen split in two by a
//  line of lightning, both faces nose to nose. The line moves
//  toward whoever is losing, and the winner takes the whole screen.
//  A 2D canvas (#showdown) over the arena. The buttons and the
//  score on top of it are ClashPromptView's.
// ============================================================

const MAX_W = 1600;       // canvas pixels: enough for a full screen, and light to repaint
const SLIDE_IN = 0.2;     // seconds for both halves to meet
const PUSH = 0.07;        // how much of the screen each race won is worth
const SLANT = 0.06;       // how far the line leans, top and bottom (× width)
const NOSE = 0.37;        // from the line to the middle of a face (× height)
const BUST_W = 1.8;       // width of a drawn face with its shoulders and arms (× height)
const BOLT_EVERY = 0.045; // seconds between one shape of the lightning and the next

type Point = [x: number, y: number];
interface Streak { y: number; x: number; len: number; w: number; speed: number }

const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class ShowdownView {
  private canvas = document.getElementById('showdown') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d')!;
  private busts = [document.createElement('canvas'), document.createElement('canvas')];
  private streaks: Streak[][] = [0, 1].map(() => Array.from({ length: 26 }, () => (
    { y: Math.random(), x: Math.random(), len: 0.12 + Math.random() * 0.3, w: 0.002 + Math.random() * 0.007, speed: 1.2 + Math.random() * 1.8 })));
  private clash: SpecialClashModel | null = null;
  private t = 0;
  private line = 0.5;            // where the line is (× width)
  private wins = [0, 0];         // as of the last frame
  private hurt = [0, 0];         // 1 = has just lost a race, fading
  private bolts: Point[][] = [];
  private boltIn = 0;

  constructor(private fighters: FighterModel[]) {}

  /** The arena can't be seen: no need to draw it. */
  get covers() { return !!this.clash && this.t > SLIDE_IN; }

  /** Once per rendered frame, with real time: it doesn't stop in a freeze-frame. */
  update(dt: number, clash: SpecialClashModel | null) {
    if (clash !== this.clash) {
      this.clash = clash;
      this.canvas.classList.toggle('show', !!clash);
      if (clash) this.open();
    }
    if (!clash) return;
    this.t += dt;
    clash.wins.forEach((n, i) => { if (n > this.wins[i]) this.hurt[1 - i] = 1; this.wins[i] = n; });
    this.hurt = this.hurt.map((h) => Math.max(0, h - dt * 2.2));
    const goal = clash.winner ? (clash.winner.index === 0 ? 1.25 : -0.25) : 0.5 + (this.wins[0] - this.wins[1]) * PUSH;
    this.line += (goal - this.line) * ease(clash.winner ? 7 : 12, dt);
    this.boltIn -= dt;
    if (this.boltIn <= 0) { this.boltIn = BOLT_EVERY; this.newBolts(); }
    for (const s of this.streaks.flat()) { s.x += s.speed * dt; if (s.x > 1.3) { s.x = -s.len; s.y = Math.random(); } }
    this.draw();
  }

  hide() { this.update(0, null); }

  private open() {
    const w = Math.min(MAX_W, innerWidth), h = Math.round((w * innerHeight) / innerWidth);
    this.canvas.width = w; this.canvas.height = h;
    this.busts.forEach((b, i) => {
      b.width = Math.round(h * BUST_W); b.height = h;
      drawBust(b, this.fighters[i].def.look, i === 0 ? 1 : -1);
    });
    this.t = this.boltIn = 0;
    this.line = 0.5;
    this.wins = [0, 0]; this.hurt = [0, 0];
  }

  /** The line at height `y` (0..1), in pixels. */
  private lineAt(y: number) { return (this.line + SLANT * (1 - 2 * y)) * this.canvas.width; }

  private draw() {
    const { ctx, canvas: { width: W, height: H } } = this;
    const away = (1 - Math.min(1, this.t / SLIDE_IN)) ** 2 * W * 0.6;
    ctx.clearRect(0, 0, W, H);
    for (const i of [0, 1]) this.half(i, i === 0 ? -away : away);
    if (away < W * 0.05) this.lightning();
  }

  /** One player's side of the screen, `off` pixels from its place. */
  private half(i: number, off: number) {
    const { ctx, canvas: { width: W, height: H } } = this, side = i === 0 ? 1 : -1; // 1 = looks right
    const top = this.lineAt(0), bottom = this.lineAt(1), mid = this.lineAt(0.5), edge = i === 0 ? -W : 2 * W;
    const front = Math.min(W, Math.max(0, mid)); // where the line is, or the end of the screen it left through
    const color = css(this.fighters[i].def.aura), hurt = this.hurt[i];
    ctx.save();
    ctx.translate(off, 0);
    ctx.beginPath(); ctx.moveTo(edge, 0); ctx.lineTo(top, 0); ctx.lineTo(bottom, H); ctx.lineTo(edge, H); ctx.closePath(); ctx.clip();

    // their colour, brighter near the line
    ctx.fillStyle = '#080a18'; ctx.fillRect(-W, 0, 3 * W, H);
    const g = ctx.createLinearGradient(front, 0, front - side * W * 0.95, 0);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.75; ctx.fillStyle = g; ctx.fillRect(-W, 0, 3 * W, H);
    // speed lines rushing at the other one
    ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.28;
    for (const s of this.streaks[i]) ctx.fillRect(front - side * (1.05 - s.x) * W - (side < 0 ? 0 : s.len * W * 0.5), s.y * H, s.len * W * 0.5, s.w * H);
    ctx.globalAlpha = 1;

    // the face: straining all the time, thrown back when a race is lost
    const cx = i === 0 ? Math.min(mid - NOSE * H, W / 2) : Math.max(mid + NOSE * H, W / 2);
    const strain = H * (0.003 + hurt * 0.014);
    const x = cx - side * hurt * hurt * H * 0.09 + Math.sin(this.t * 67 + i * 2) * strain;
    const y = Math.sin(this.t * 53 + i) * strain + H * 0.02;
    const h = H * (1 + 0.012 * Math.sin(this.t * 5 + i * 3));
    ctx.drawImage(this.busts[i], x - (h * BUST_W) / 2, y - (h - H) / 2, h * BUST_W, h);
    if (hurt > 0) { ctx.globalAlpha = hurt * 0.55; ctx.fillStyle = '#fff'; ctx.fillRect(-W, 0, 3 * W, H); }
    ctx.restore();
  }

  /** New random shapes: three strands along the line, and forks shooting out of it. */
  private newBolts() {
    const { height: H } = this.canvas, r = () => Math.random() - 0.5;
    const strand = (spread: number): Point[] => Array.from({ length: 19 }, (_, k) => {
      const y = k / 18;
      return [this.lineAt(y) + r() * spread * H, y * H + (k % 18 ? r() * 0.03 * H : 0)];
    });
    this.bolts = [strand(0.03), strand(0.075), strand(0.13)];
    for (let n = 0; n < 5; n++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      let [x, y] = this.bolts[0][1 + Math.floor(Math.random() * 17)];
      const fork: Point[] = [[x, y]];
      for (let k = 0; k < 5; k++) { x += side * (0.015 + Math.random() * 0.035) * H; y += r() * 0.09 * H; fork.push([x, y]); }
      this.bolts.push(fork);
    }
  }

  private lightning() {
    const { ctx, canvas: { width: W, height: H } } = this;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // a solid dark edge first, so it reads over light faces and clothes too
    const straight: Point[] = [[this.lineAt(-0.02), -0.02 * H], [this.lineAt(1.02), 1.02 * H]];
    this.stroke(straight, 0.03 * H, '#080a18', 1);
    ctx.globalCompositeOperation = 'lighter';
    const flicker = 0.8 + Math.random() * 0.2;
    this.stroke(straight, 0.1 * H, '#3f7dff', 0.16 * flicker);
    this.stroke(straight, 0.05 * H, '#6fb4ff', 0.3 * flicker);
    this.bolts.forEach((b, n) => {
      const w = n === 0 ? 0.011 : n < 3 ? 0.005 : 0.004;
      this.stroke(b, w * 4 * H, '#4a8cff', 0.35);
      this.stroke(b, w * H, '#fff', 1);
    });
    ctx.restore();
    if (this.t < SLIDE_IN + 0.12) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, W, H); } // the two halves slam together
  }

  private stroke(points: Point[], width: number, color: string, alpha: number) {
    const { ctx } = this;
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
}
