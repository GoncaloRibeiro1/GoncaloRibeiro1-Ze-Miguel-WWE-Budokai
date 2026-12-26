import type { InputDevice } from '../../controller/IController';
import { BELL } from '../../data/drive';
import type { Drive } from '../../model/drive/Drive';
import type { Path } from '../../model/drive/Path';

// ============================================================
//  On the screen while driving: what to do, how to, the map (the
//  Dragon Radar again, with the streets; up = where the car is
//  going), the speed and how far the school is.
//  Over it all, the time left until the school's bell.
//  DOM: #scroll, #hint, #shout, #radar, #speed and #bell.
// ============================================================

const SIZE = 460, C = SIZE / 2, R = 190; // canvas pixels
const SCALE = 1.75;                      // …per metre

export class DriveHud {
  private scroll = document.getElementById('scroll')!;
  private hint = document.getElementById('hint')!;
  private shoutEl = document.getElementById('shout')!;
  private radar = document.getElementById('radar')!;
  private speed = document.getElementById('speed')!;
  private bell = document.getElementById('bell')!;
  private c: CanvasRenderingContext2D;
  private streets = new Path2D();
  private way = new Path2D();
  private shown = '';
  private shoutT = 0;
  private clock = 0;

  constructor(private drive: Drive, objective: string) {
    const { town } = drive;
    this.scroll.innerHTML = '<i></i><span></span><u></u>';
    this.scroll.querySelector('span')!.textContent = objective;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.radar.replaceChildren(canvas);
    this.c = canvas.getContext('2d')!;
    this.speed.innerHTML = '<b></b><small>km/h</small><i></i>';
    this.bell.innerHTML = '<small>Toque da escola</small><b></b>';
    for (const el of [this.scroll, this.hint, this.radar, this.speed, this.bell]) el.classList.add('show');
    document.body.classList.add('on-story');
    const trace = (to: Path2D, path: Path, end = path.length) => path.points.forEach((p, i) => { if (i * 2 <= end) { if (i) to.lineTo(p.x, p.z); else to.moveTo(p.x, p.z); } });
    for (const r of town.roads) trace(this.streets, r.path);
    for (const r of town.roundabouts) { this.streets.moveTo(r.x + (r.outer + r.island) / 2, r.z); this.streets.arc(r.x, r.z, (r.outer + r.island) / 2, 0, Math.PI * 2); }
    trace(this.way, town.way, town.finish);
  }

  shout(text: string, seconds: number) {
    this.shoutEl.textContent = text;
    this.shoutEl.classList.add('show', 'small');
    this.shoutT = seconds;
  }

  /** At the school, or too late. */
  over(text: string) {
    for (const el of [this.scroll, this.hint, this.radar, this.speed, this.bell]) el.classList.remove('show');
    this.shout(text, 5);
  }

  update(dt: number, device: InputDevice = 'keyboard') {
    this.clock += dt;
    if (this.shoutT > 0 && (this.shoutT -= dt) <= 0) this.shoutEl.classList.remove('show');
    const { car, left, time } = this.drive, seconds = Math.ceil(time);
    this.bell.lastElementChild!.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    this.bell.classList.toggle('hurry', time < BELL.hurry);
    const [kmh, , way] = this.speed.children;
    kmh.textContent = String(Math.round(Math.abs(car.speed) * 3.6));
    way.textContent = `Escola: ${Math.round(left / 10) * 10} m`;
    this.map();
    if (device === this.shown) return;
    this.shown = device;
    this.hint.innerHTML = device === 'pad' ? '<b>R2</b> acelerar &nbsp; <b>L2</b> travar / marcha atrás &nbsp; <b>analógico</b> virar &nbsp; <b>R1</b> drift &nbsp; <b>Start</b> pausa'
      : '<b>W</b> acelerar &nbsp; <b>S</b> travar / marcha atrás &nbsp; <b>A D</b> virar &nbsp; <b>Espaço</b> drift &nbsp; <b>Esc</b> pausa';
  }

  private map() {
    const { c } = this, { car, town, traffic } = this.drive;
    c.clearRect(0, 0, SIZE, SIZE);
    const disc = (r: number, fill: string | CanvasGradient) => { c.beginPath(); c.arc(C, C, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
    const glass = c.createRadialGradient(C - 60, C - 70, 20, C, C, R + 26);
    glass.addColorStop(0, '#fff'); glass.addColorStop(0.86, '#bfe3f2'); glass.addColorStop(1, '#5f9dbd');
    disc(R + 26, '#16324a'); disc(R + 20, glass); disc(R + 4, '#0a3318');
    c.save();
    c.beginPath(); c.arc(C, C, R, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#17713a'; c.fillRect(0, 0, SIZE, SIZE);
    c.save();
    c.translate(C, C + 50); c.rotate(-car.heading - Math.PI / 2); c.scale(SCALE, SCALE); c.translate(-car.pos.x, -car.pos.z);
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = '#0b4422'; c.lineWidth = 15; c.stroke(this.streets);
    c.strokeStyle = '#8ff0ab'; c.lineWidth = 11; c.stroke(this.streets);
    c.strokeStyle = '#1aa7ff'; c.lineWidth = 5; c.stroke(this.way);
    c.fillStyle = '#e9fff0'; for (const t of traffic) { c.beginPath(); c.arc(t.x, t.z, 2.2, 0, Math.PI * 2); c.fill(); }
    c.restore();
    // the school: on the rim while it's too far to be on the map
    const goal = town.way.at(town.finish), a = Math.atan2(goal.z - car.pos.z, goal.x - car.pos.x) - car.heading - Math.PI / 2, d = Math.hypot(goal.x - car.pos.x, goal.z - car.pos.z) * SCALE;
    let x = Math.cos(a) * d, y = Math.sin(a) * d + 50;
    const far = Math.hypot(x, y), k = Math.min(1, (R - 20) / far); x *= k; y *= k;
    const pulse = 1 + Math.sin(this.clock * 6) * 0.18, glow = c.createRadialGradient(C + x, C + y, 2, C + x, C + y, 30 * pulse);
    glow.addColorStop(0, '#fff3c4'); glow.addColorStop(0.35, '#ff9d1c'); glow.addColorStop(1, 'rgba(255,120,0,0)');
    c.fillStyle = glow; c.fillRect(0, 0, SIZE, SIZE);
    c.translate(C, C + 50); // us
    c.beginPath(); c.moveTo(0, -20); c.lineTo(14, 15); c.lineTo(0, 8); c.lineTo(-14, 15); c.closePath();
    c.fillStyle = '#ffe14a'; c.strokeStyle = '#3b2a00'; c.lineWidth = 5; c.stroke(); c.fill();
    c.restore();
  }

  close() {
    for (const el of [this.scroll, this.hint, this.shoutEl, this.radar, this.speed, this.bell]) { el.classList.remove('show', 'small', 'hurry'); el.replaceChildren(); }
    document.body.classList.remove('on-story');
  }
}
