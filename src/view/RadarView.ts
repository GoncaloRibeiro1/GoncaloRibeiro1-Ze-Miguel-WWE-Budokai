import type { FloorPlan } from '../data/floorPlan';
import type { Vector3 } from 'three';

// ============================================================
//  The Dragon Radar as a mini map: a glass flask full of green,
//  the walls of the building, the yellow arrow (you) and the orange
//  light of what you're after, which flashes on every beep.
//  North is always up: +z of the plan is down.
// ============================================================

const SIZE = 460;                    // canvas pixels; on screen: #radar in style.css
const CX = 206, CY = 252, R = 176;   // the screen of the radar
const NECK = -Math.PI / 4;

export class RadarView {
  private root = document.getElementById('radar')!;
  private ctx: CanvasRenderingContext2D;
  private back = document.createElement('canvas'); // all that never changes
  private scale: number;
  private mx: number;
  private mz: number;
  private flash = 0;
  private ring = 1;

  constructor(private plan: FloorPlan, private target: { x: number; z: number }) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = this.back.width = this.back.height = SIZE;
    this.root.replaceChildren(canvas);
    this.root.classList.add('show');
    this.ctx = canvas.getContext('2d')!;
    const xs = plan.walls.flatMap((w) => (w.along === 'x' ? [w.from, w.to] : [w.at])), zs = plan.walls.flatMap((w) => (w.along === 'z' ? [w.from, w.to] : [w.at]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    this.mx = (x0 + x1) / 2; this.mz = (z0 + z1) / 2;
    this.scale = (R - 12) / Math.hypot(x1 - x0, z1 - z0) * 2;
    this.drawBack(this.back.getContext('2d')!);
  }

  private at(x: number, z: number): [number, number] { return [CX + (x - this.mx) * this.scale, CY + (z - this.mz) * this.scale]; }

  private drawBack(c: CanvasRenderingContext2D) {
    c.lineJoin = c.lineCap = 'round';
    // the neck and its stopper, up to the right
    c.save(); c.translate(CX, CY); c.rotate(NECK + Math.PI / 2);
    const neck = new Path2D(); neck.moveTo(-40, -R + 4); neck.quadraticCurveTo(-30, -R - 26, -31, -R - 46); neck.lineTo(31, -R - 46); neck.quadraticCurveTo(30, -R - 26, 40, -R + 4); neck.closePath();
    const cap = new Path2D(); cap.roundRect(-37, -R - 66, 74, 26, 12);
    for (const p of [neck, cap]) {
      const g = c.createLinearGradient(-40, 0, 40, 0);
      g.addColorStop(0, '#dff3fb'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#6fa9c6');
      c.lineWidth = 9; c.strokeStyle = '#16324a'; c.stroke(p); c.fillStyle = g; c.fill(p);
    }
    c.restore();
    // the glass
    const glass = c.createRadialGradient(CX - 60, CY - 70, 20, CX, CY, R + 22);
    glass.addColorStop(0, '#ffffff'); glass.addColorStop(0.86, '#bfe3f2'); glass.addColorStop(1, '#5f9dbd');
    c.beginPath(); c.arc(CX, CY, R + 20, 0, Math.PI * 2); c.fillStyle = '#16324a'; c.fill();
    c.beginPath(); c.arc(CX, CY, R + 15, 0, Math.PI * 2); c.fillStyle = glass; c.fill();
    c.beginPath(); c.arc(CX, CY, R + 3, 0, Math.PI * 2); c.fillStyle = '#0a3318'; c.fill();

    c.save();
    c.beginPath(); c.arc(CX, CY, R, 0, Math.PI * 2); c.clip();
    const green = c.createRadialGradient(CX, CY - 20, 10, CX, CY, R);
    green.addColorStop(0, '#0f7a36'); green.addColorStop(1, '#07401d');
    c.fillStyle = green; c.fillRect(0, 0, SIZE, SIZE);
    c.fillStyle = '#17a349'; // where you can walk
    for (const f of this.plan.floors) { const [x, y] = this.at(f.x0, f.z0), [X, Y] = this.at(f.x1, f.z1); c.fillRect(x, y, X - x, Y - y); }
    c.strokeStyle = '#8df0a45c'; c.lineWidth = 2;
    for (let i = -4; i <= 4; i++) { const k = i * 44; c.beginPath(); c.moveTo(CX + k, 0); c.lineTo(CX + k, SIZE); c.moveTo(0, CY + k); c.lineTo(SIZE, CY + k); c.stroke(); }
    for (const [w, color] of [[10, '#04260f'], [4.5, '#d6ffd9']] as const) { // walls, without their open doorways
      c.lineWidth = w; c.strokeStyle = color;
      for (const wall of this.plan.walls) {
        let from = wall.from;
        for (const [a, b] of [...(wall.doors ?? []).filter((d) => d.kind === 'open').map((d) => [d.at - d.width / 2, d.at + d.width / 2]), [wall.to, wall.to]]) {
          const p = (k: number) => (wall.along === 'x' ? this.at(k, wall.at) : this.at(wall.at, k));
          c.beginPath(); c.moveTo(...p(from)); c.lineTo(...p(a)); c.stroke();
          from = b;
        }
      }
    }
    c.restore();
  }

  /** One beep: the light flashes. */
  beep() { this.flash = 1; this.ring = 0; }

  /** `signal`: 0..1, how near it is. */
  update(dt: number, at: Vector3, dir: Vector3, signal: number, found: boolean) {
    const c = this.ctx;
    this.flash = Math.max(0, this.flash - dt * (2.2 + signal * 7));
    this.ring = Math.min(1, this.ring + dt * (1.4 + signal * 3));
    c.clearRect(0, 0, SIZE, SIZE);
    c.drawImage(this.back, 0, 0);
    c.save();
    c.beginPath(); c.arc(CX, CY, R, 0, Math.PI * 2); c.clip();
    if (!found) {
      const [x, y] = this.at(this.target.x, this.target.z), r = 9 + signal * 4;
      if (this.ring < 1) { c.beginPath(); c.arc(x, y, r + this.ring * (26 + signal * 40), 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = `rgba(255,150,40,${1 - this.ring})`; c.stroke(); }
      c.globalAlpha = 0.35 + this.flash * 0.65;
      c.shadowColor = '#ff8a1c'; c.shadowBlur = 14 + 26 * this.flash * (0.4 + signal);
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = this.flash > 0.5 ? '#ffc061' : '#ff8a1c'; c.fill();
      c.shadowBlur = 0; c.globalAlpha = 1;
    }
    c.translate(...this.at(at.x, at.z)); c.rotate(Math.atan2(dir.z, dir.x) + Math.PI / 2);
    c.beginPath(); c.moveTo(0, -17); c.lineTo(12, 13); c.lineTo(0, 6); c.lineTo(-12, 13); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#3c3300'; c.stroke(); c.fillStyle = '#ffee3a'; c.fill();
    c.restore();
    const shine = c.createLinearGradient(CX - R, CY - R, CX, CY);
    shine.addColorStop(0, '#ffffff66'); shine.addColorStop(1, '#ffffff00');
    c.fillStyle = shine; c.beginPath(); c.ellipse(CX - 62, CY - 84, 84, 46, -0.75, 0, Math.PI * 2); c.fill();
    this.root.style.setProperty('--glow', String(found ? 0 : this.flash * signal));
  }

  close() { this.root.classList.remove('show'); this.root.replaceChildren(); }
}
