import * as THREE from 'three';
import { RING } from '../../data/config';
import { BALL } from '../../data/football';
import type { FootballMatch } from '../../model/football/FootballMatch';
import { TEX, type EffectsView } from '../EffectsView';

const FROM = 0.1;        // a tap (less than this much power) shows nothing
const FULL_PULSE = 0.28; // seconds between bursts once it can't get any stronger
const NEARER = 1;         // metres towards the camera that it's drawn, or the floor would cut the lower half off
const BURN = 0.05;        // seconds the ki stays on the ball once it's kicked: only the start of the shot

/**
 * The ball as a ki blast: energy pours out of it while someone charges their shot, in the colour of their aura,
 * and goes off with the kick: it's gone a moment later, and the ball flies on as a plain ball. The harder the shot, the more there is.
 */
export class BallKi {
  private glow = halo(11);
  private core = halo(12);
  private light = new THREE.PointLight(0xffffff, 0, 3.5);
  private color = new THREE.Color();
  private power = 0;   // what is shown, 0..1
  private shot = 0;    // the power it was last kicked with
  private shotT = 0;   // seconds since then
  private due = 0;     // sparks waiting to come out
  private pulseT = 0;
  private t = 0;
  private at = new THREE.Vector3(); // the ball, as seen from the camera, but NEARER

  constructor(private match: FootballMatch, private auras: readonly number[], scene: THREE.Scene, private fx: EffectsView) {
    scene.add(this.glow, this.core, this.light);
  }

  kicked(power: number, side: number) {
    this.shot = power > FROM ? power : 0;
    this.shotT = 0;
    if (!this.shot) return;
    this.color.set(this.auras[side]);
    this.fx.spark(this.at, this.color, 0.4 + power * 0.8);
    this.fx.shock(this.at, this.color, 0.3 + power * 0.7);
  }

  update(dt: number, simDt: number, eye: THREE.Vector3) {
    const { ball, players, owner, phase } = this.match, pos = ball.pos;
    this.t += simDt;
    this.at.subVectors(eye, pos).setLength(NEARER).add(pos);
    // only a ball in reach can be charged
    const by = players.filter((p) => p.power > FROM && Math.hypot(pos.x - p.body.pos.x, pos.z - p.body.pos.z) <= p.stats.reach).sort((a, b) => b.power - a.power)[0];
    this.shotT += simDt;
    if (owner !== null || phase === 'kickoff' || this.shotT > BURN) this.shot = 0;
    const charging = !this.shot && !!by && phase !== 'goal' && phase !== 'over', want = this.shot || (charging ? by.power : 0);
    if (charging) this.color.set(this.auras[by.side]);
    this.power += (want - this.power) * (1 - Math.exp(-(want > this.power ? 20 : 24) * dt));
    const p = this.power;

    this.glow.visible = this.core.visible = p > 0.08;
    this.light.intensity = p * 5;
    if (!this.glow.visible) return;
    const pulse = 1 + Math.sin(this.t * 40) * 0.12 * (0.5 + p);
    this.glow.position.copy(this.at); this.core.position.copy(this.at);
    this.light.position.set(pos.x, RING.matY + 0.5, pos.z);
    this.light.color.copy(this.color); this.glow.material.color.copy(this.color);
    this.glow.scale.setScalar((0.55 + p * 1.15) * pulse);
    this.core.scale.setScalar((0.3 + p * 0.5) * pulse);
    this.core.material.opacity = 0.25 + p * 0.6; // at full power there's only ki to see, no ball

    if (this.shot || charging) this.due += simDt * (this.shot ? 45 : 24 + p * 60);
    for (; this.due >= 1; this.due--) {
      if (this.shot) this.fx.add(TEX.glow, this.at.clone(), this.color, 0.25 + p * 0.6, 0.08, 0.28); // the trail
      else this.fly(p);
    }
    if (charging && by.power === 1 && (this.pulseT -= simDt) <= 0) {
      this.pulseT = FULL_PULSE;
      this.fx.shock(this.at, this.color, 0.42);
      this.fx.add(TEX.star, this.at, 0xffffff, 0.3, 1, 0.16, true, undefined, 6);
    }
  }

  /** One spark, flying out of the ball. */
  private fly(p: number) {
    const a = Math.random() * Math.PI * 2, up = 0.15 + Math.random() * 0.85, out = Math.sqrt(1 - up * up), v = 2 + p * 4.5 * Math.random();
    const dir = new THREE.Vector3(Math.cos(a) * out, up, Math.sin(a) * out), at = this.at.clone().addScaledVector(dir, BALL.radius);
    const star = Math.random() < 0.45, size = 0.13 + p * 0.17;
    this.fx.add(star ? TEX.star : TEX.glow, at, Math.random() < 0.3 ? 0xffffff : this.color, size * (star ? 1.6 : 1.2), 0.03, 0.28 + Math.random() * 0.26, true, dir.multiplyScalar(v), star ? 9 : 0);
  }
}

function halo(order: number) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.renderOrder = order;
  s.visible = false;
  return s;
}
