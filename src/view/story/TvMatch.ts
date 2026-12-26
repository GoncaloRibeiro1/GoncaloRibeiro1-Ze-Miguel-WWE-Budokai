import * as THREE from 'three';
import { CpuController } from '../../controller/CpuController';
import { emptyIntent, type Intent } from '../../controller/IController';
import { NoKi } from '../../controller/NoKi';
import { EventBus } from '../../core/EventBus';
import { ARENAS } from '../../data/arenas';
import { ROSTER, type CharacterDef } from '../../data/characters';
import { CPU_LEVELS } from '../../data/cpu';
import type { MatchEvent } from '../../model/events';
import type { FighterInput } from '../../model/FighterInput';
import { Match } from '../../model/Match';
import { createArenaView } from '../arenas';
import type { ArenaView } from '../arenas/ArenaView';
import { storySfx } from '../AudioView';
import { EffectsView } from '../EffectsView';
import { FightCamera } from '../FightCamera';
import { FighterView } from '../FighterView';
import { createSpecialView } from '../specials';
import type { SpecialView } from '../specials/SpecialView';
import { disposeScene, repainted } from '../toon';

// ============================================================
//  What the kids are playing: a real match between two CPUs in the
//  wrestling ring, filmed onto the TV. Nobody can lose until
//  `finish()` is called; then the first player does.
// ============================================================

const W = 768, H = 432, STEP = 1 / 60;
const LOWEST = 0.22;      // part of their hp they keep until the end is called
const LOSE_RATE = 0.012;  // the first player's bar goes down a bit by itself, so it's clear who's losing

/** A made-up wrestler who only exists on the TV: he can't be picked. */
const EL_TITAN: CharacterDef = {
  id: 'titan',
  name: 'EL TITÁN',
  aura: 0xffb020,
  special: 'marcus', // never used: there is no ki on the TV
  canFly: false,
  stats: { speed: 0.92, power: 1.15 },
  look: {
    skin: '#c98a5e', top: '#c98a5e', shirtless: true, legs: 'trunks', pants: '#6d22b8',
    belt: '#f2c230', boots: '#22222c', wrist: '#f2f2f2',
    hair: 'bald', hairColor: '#000', mask: '#6d22b8', maskTrim: '#f2c230', bulk: 1.22,
  },
};
const MARCUS: CharacterDef = ROSTER.find((c) => c.id === 'marcus')!;

export class TvMatch {
  private target = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  private scene = new THREE.Scene();
  private events = new EventBus<MatchEvent>();
  private arena: ArenaView;
  private camera: FightCamera;
  private fx: EffectsView;
  private match: Match;
  private specials: SpecialView[];
  private views: FighterView[];
  private cpus: NoKi[];
  private bars: CanvasRenderingContext2D;
  private barsTex: THREE.CanvasTexture;
  private acc = 0;
  private ending = false;
  private overT = 0;

  /** `names`: who holds each controller. */
  constructor(private names: [string, string]) {
    const ring = ARENAS.find((a) => a.id === 'ring')!;
    this.arena = createArenaView(this.scene, this.events, ring);
    this.fx = new EffectsView(this.scene);
    this.camera = new FightCamera(W / H, ring);
    this.match = new Match(EL_TITAN, MARCUS, ring, this.events, 7);
    const [a, b] = this.match.fighters;
    this.specials = [a, b].map((f) => createSpecialView(f, this.scene));
    this.views = [a, b].map((f, i) => new FighterView(f, this.specials[i], this.specials[1 - i], this.scene, this.events));
    this.cpus = [new NoKi(new CpuController(a, b, CPU_LEVELS.normal)), new NoKi(new CpuController(b, a, CPU_LEVELS.hard))];
    this.camera.snap(a.pos, b.pos);
    this.events.on('hit', (e) => {
      const at = e.attacker.pos.clone().lerp(e.victim.pos, 0.7); at.y += 1.3;
      this.fx.spark(at, e.kind === 'block' ? 0x9fd8ff : 0xffe14a, e.kind === 'light' ? 1 : 1.7);
      if (e.kind === 'ko') { this.camera.shake(0.7); storySfx.tvKo(); } else storySfx.tvHit();
    });

    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    this.bars = canvas.getContext('2d')!;
    this.barsTex = new THREE.CanvasTexture(canvas);
    this.barsTex.colorSpace = THREE.SRGBColorSpace;
  }

  /** The picture, `w` × `h` metres, facing +z: the match, and its bars on top. */
  screen(w: number, h: number) {
    const g = new THREE.PlaneGeometry(w, h), group = new THREE.Group();
    group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.target.texture })));
    const bars = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map: this.barsTex, transparent: true })));
    bars.position.z = 0.004;
    group.add(bars);
    return group;
  }

  /** Time for the first player to lose. */
  finish() { this.ending = true; }
  /** Lost, and long enough ago to have seen it. */
  get finished() { return this.overT > 2.4; }

  update(dt: number) {
    const { match } = this, [a, b] = match.fighters;
    const inputs = this.cpus.map((c, i) => toWorld(match.over || (this.ending && i === 0) ? emptyIntent('world') : c.read(dt)));
    this.acc += match.over && this.overT < 0.9 ? dt * 0.4 : dt; // slow motion
    let first = true;
    while (this.acc >= STEP) {
      match.step(STEP, first ? inputs[0] : held(inputs[0]), first ? inputs[1] : held(inputs[1]));
      this.acc -= STEP;
      first = false;
      if (match.over) continue;
      if (this.ending) { a.hp = Math.min(a.hp, 1); b.hp = Math.max(b.hp, 1); } else {
        a.hp = Math.max(a.hp - a.stats.maxHp * LOSE_RATE * STEP, a.stats.maxHp * LOWEST);
        b.hp = Math.max(b.hp, b.stats.maxHp * (LOWEST + 0.25));
      }
    }
    if (match.over) {
      if (this.overT < 1.3 && this.overT + dt >= 1.3) match.celebrate();
      this.overT += dt;
    }
    this.camera.update(dt, a.pos, b.pos);
    this.fx.update(dt);
    this.arena.update(dt, this.camera.cam.position, [a.pos, b.pos]);
    for (const v of this.views) v.update(dt, dt, this.camera.cam, this.camera.viewRight);
    for (const v of this.specials) v.update(dt, dt, this.camera.cam, this.fx);
    this.drawBars();
  }

  /** Before the scene the TV is in. */
  render(renderer: THREE.WebGLRenderer) {
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera.cam);
    renderer.setRenderTarget(null);
  }

  dispose() {
    disposeScene(this.scene);
    this.target.dispose();
    this.barsTex.dispose();
  }

  private drawBars() {
    const c = this.bars;
    c.clearRect(0, 0, W, H);
    c.lineJoin = 'round';
    const text = (s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign) => {
      c.font = `italic 900 ${size}px 'Arial Black', Impact, sans-serif`; c.textAlign = align;
      c.strokeStyle = '#000'; c.lineWidth = size / 4; c.strokeText(s, x, y);
      c.fillStyle = color; c.fillText(s, x, y);
    };
    this.match.fighters.forEach((f, i) => {
      const w = 300, x = i ? W - 24 - w : 24, left = Math.max(0, f.hp / f.stats.maxHp) * w;
      c.fillStyle = '#000'; c.fillRect(x - 5, 51, w + 10, 30);
      c.fillStyle = '#5a1414'; c.fillRect(x, 56, w, 20);
      c.fillStyle = left < w * 0.3 ? '#ff5a3c' : '#ffd23c'; c.fillRect(i ? x : x + w - left, 56, left, 20);
      text(this.names[i], i ? W - 24 : 24, 42, 34, '#fff', i ? 'right' : 'left');
    });
    if (this.match.over && this.overT > 0.5) {
      text('K.O.!', W / 2, 235, 120, '#ffe14a', 'center');
      text(`${this.names[this.match.winner === this.match.p1 ? 0 : 1]} WINS`, W / 2, 300, 46, '#fff', 'center');
    }
    this.barsTex.needsUpdate = true;
  }
}

/** A CPU thinks in world space already. */
const toWorld = (it: Intent): FighterInput => ({ ...it, moveX: it.x, moveZ: it.y, onPad: false });
const held = (i: FighterInput): FighterInput => ({ ...i, punch: false, kick: false, ki: false, jump: false, dash: false, tapped: [] });
