import * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import { RING } from '../../data/config';
import type { CharacterDef } from '../../data/characters';
import { BALL, PITCH } from '../../data/football';
import type { FootballEvent, FootballMatch, FootballPlayer } from '../../model/football/FootballMatch';
import { EffectsView, TEX } from '../EffectsView';
import { KidView } from '../KidView';
import { lerpPose, POSES, stance, type Pose } from '../rig';
import { canvasTex, toon } from '../toon';
import { BallKi } from './BallKi';
import { stickPoses } from './stick';
import { FOOT_POSES } from './footPoses';

const COLOURS = ['#3f7bff', '#ff6a2b']; // whose goal is whose
const Y = RING.matY;
const FALL = 0.32; // seconds from being hit to lying there

/** Futebol de Cave on top of the basement: both players, the ball, the line and whose goal is whose. Only reads the match. */
export class PitchView {
  private kids: KidView[];
  private phase = [0, 0];
  private clock = 0;
  private dustT = 0;
  private ball: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private marker: THREE.Sprite;
  private ki: BallKi;
  private rolled = new THREE.Vector3();
  private fx: EffectsView;

  constructor(private match: FootballMatch, defs: readonly CharacterDef[], private scene: THREE.Scene, events: EventBus<FootballEvent>) {
    this.fx = new EffectsView(scene);
    this.kids = defs.map((d) => new KidView(d, scene, 0.45));

    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.radius, 28, 20), toon(0xffffff, { map: ballTexture() }));
    this.ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    scene.add(this.ball, this.ballShadow);

    const { x, z0, z1 } = PITCH.line, tape = new THREE.MeshBasicMaterial({ color: 0xfdf6d8 });
    for (let z = z0; z < z1; z += 0.34) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, Math.min(0.22, z1 - z)).rotateX(-Math.PI / 2), tape);
      m.position.set(x, Y + 0.012, z + 0.11);
      scene.add(m);
    }
    PITCH.goals.forEach((g, i) => {
      const w = g.x1 - g.x0, glow = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLOURS[i], transparent: true, opacity: 0.45, depthWrite: false }));
      glow.position.set(g.x, Y + 0.011, g.front + g.out * 0.25);
      const frame = new THREE.MeshBasicMaterial({ color: COLOURS[i] }); // coloured tape round the mouth
      const bar = (bw: number, bh: number, bx: number, by: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.035), frame); m.position.set(bx, Y + by, g.front + g.out * 0.012); scene.add(m); };
      bar(w, 0.035, g.x, g.h - 0.02); bar(0.04, g.h, g.x0 + 0.02, g.h / 2); bar(0.04, g.h, g.x1 - 0.02, g.h / 2);
      const tag = sprite(`BALIZA: ${defs[i].name}`, COLOURS[i]);
      tag.position.set(g.x, Y + g.h + 0.42, g.z);
      scene.add(glow, tag);
    });
    this.marker = sprite('▼', '#ffe14a', 0.34);
    scene.add(this.marker);

    this.ki = new BallKi(match, defs.map((d) => d.aura), scene, this.fx);

    events.on('kick', ({ power, side }) => {
      this.fx.spark(match.ball.pos, 0xffffff, 0.35);
      this.ki.kicked(power, side);
      this.fx.dust(match.ball.pos.clone().setY(Y), 3, 0.35);
    });
    events.on('bounce', ({ speed }) => { if (speed > 2.5) this.fx.dust(match.ball.pos.clone().setY(Y), 2, 0.3); });
    events.on('tackled', ({ side }) => {
      const at = match.players[side].body.pos.clone(); at.y += 0.35;
      this.fx.spark(at, 0xffffff, 0.8);
      this.fx.dust(at.setY(Y), 6, 0.6);
    });
    events.on('block', () => this.fx.spark(match.ball.pos, 0xffffff, 0.35));
    events.on('goal', ({ side }) => {
      for (let i = 0; i < 5; i++) this.fx.spark(match.ball.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.9, (Math.random() - 0.5) * 0.8)), COLOURS[side], 0.8);
      this.fx.shock(match.ball.pos, 0xffe14a, 0.9);
    });
  }

  update(dt: number, simDt: number, cam: THREE.PerspectiveCamera, right: THREE.Vector3) {
    this.clock += simDt;
    const { ball } = this.match;
    this.match.players.forEach((p, i) => {
      this.phase[i] += simDt * p.body.speed * 3.4;
      const kid = this.kids[i];
      kid.place(p.body.pos, cam);
      const lost = this.match.phase === 'over' && this.match.winner !== p.side, celebrates = (this.match.phase === 'over' || this.match.phase === 'goal') && !lost && this.match.restarts !== p.side;
      const pose = celebrates ? this.celebration(p) : this.pose(p, i);
      kid.drawSide(dt, pose, p.body.dir.dot(right), p.tool === 'stick', p.state !== 'free');
      if (p.state === 'down') kid.mesh.position.y += Math.sin(Math.min(1, p.t / FALL) * Math.PI) * 0.35;
      if (p.state === 'slide' && p.body.speed > 1.5 && (this.dustT -= simDt) <= 0) { this.dustT = 0.05; this.fx.dust(p.body.pos, 1, 0.35); }
      if (celebrates) kid.mesh.position.y += Math.abs(Math.sin(this.clock * 7)) * 0.22;
    });
    this.kids[0].top(this.marker.position);
    this.marker.position.y += 0.2 + Math.sin(this.clock * 5) * 0.04;

    const step = this.rolled.subVectors(ball.pos, this.ball.position).setY(0), d = step.length();
    if (d > 1e-5 && d < 0.5) this.ball.rotateOnWorldAxis(step.set(step.z, 0, -step.x).normalize(), d / BALL.radius);
    this.ball.position.copy(ball.pos);
    this.ballShadow.position.set(ball.pos.x, Y + 0.014, ball.pos.z);
    this.ki.update(dt, simDt, cam.position);
    this.fx.update(dt);
  }

  private pose(p: FootballPlayer, i: number): Pose {
    const swing = (Math.sin(this.phase[i]) + 1) / 2, breathe = (Math.sin(this.clock * 3.2 + i) + 1) / 2, moving = p.body.speed > 0.4;
    if (p.state === 'slide') return FOOT_POSES.slide;
    if (p.state === 'down') return p.t < FALL * 0.7 ? FOOT_POSES.fall : POSES.down;
    if (p.state === 'getup') return POSES.getup;
    if (p.tool === 'stick') {
      const s = stickPoses(this.kids[i].def.look);
      if (p.state === 'windup') return this.drawnBack(p, s.back, lerpPose(s.runA, s.runB, swing));
      if (p.state === 'recover') return s.hit;
      return moving ? lerpPose(s.runA, s.runB, swing) : lerpPose(s.ready, s.ready2, breathe);
    }
    if (p.state === 'windup') return this.drawnBack(p, FOOT_POSES.back, lerpPose(FOOT_POSES.runA, FOOT_POSES.runB, swing));
    if (p.state === 'recover') return FOOT_POSES.kick;
    return moving ? lerpPose(FOOT_POSES.runA, FOOT_POSES.runB, swing) : lerpPose(...stance(this.kids[i].def.look).idle, breathe);
  }

  /** Charging: the legs keep running if they're on the move, and it all trembles once it's full. */
  private drawnBack(p: FootballPlayer, back: Pose, run: Pose): Pose {
    const shake = p.power === 1 ? Math.sin(this.clock * 70) * 2.5 : 0, moving = p.body.speed > 0.4;
    const pose = !moving ? back : p.tool === 'stick' ? { ...back, legF: run.legF, legB: run.legB } : { ...run, lean: run.lean - 8 * p.power };
    return { ...pose, lean: pose.lean + shake };
  }

  private celebration(p: FootballPlayer) { return p.tool === 'stick' ? stickPoses(this.kids[p.side].def.look).found : POSES.victory; }
}

function ballTexture() {
  return canvasTex(256, 128, (c) => {
    c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#17181d';
    const patch = (x: number, y: number, r: number, wide: number) => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; c.lineTo(x + Math.cos(a) * r * wide, y + Math.sin(a) * r); } c.closePath(); c.fill(); };
    for (let i = 0; i < 5; i++) { patch(i * 51.2 + 12, 44, 13, 1.1); patch(i * 51.2 + 38, 84, 13, 1.1); }
    c.fillRect(0, 0, 256, 9); c.fillRect(0, 119, 256, 9); // the poles
  });
}

function sprite(text: string, color: string, height = 0.24) {
  const map = canvasTex(512, 96, (c) => {
    c.font = "italic 900 62px 'Arial Black', Impact, 'DejaVu Sans', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 16; c.strokeStyle = '#0b0b12'; c.strokeText(text, 256, 50, 490);
    c.fillStyle = color; c.fillText(text, 256, 50, 490);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
  s.scale.set((height * 512) / 96, height, 1);
  s.renderOrder = 20;
  return s;
}
