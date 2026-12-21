import * as THREE from 'three';
import { RING } from '../data/config';
import type { FighterModel } from '../model/FighterModel';
import type { EventBus } from '../core/EventBus';
import type { HitEvent, MatchEvent } from '../model/events';
import { POSES, type Pose, clonePose, drawFighter, lerpPose } from './rig';
import { ATTACK_POSES } from './attackPoses';
import { TEX } from './EffectsView';

// ============================================================
//  Draws one fighter: blends the pose, repaints its canvas,
//  places the billboard, shadow and aura. Only READS the model.
//
//  Two clocks:
//   - simDt (simulation time): animation clocks (idle bob, walk
//     cycle, hit flash, aura flicker). They freeze in hit-stop and
//     slow down in KO slow-mo, exactly like the fight does.
//   - dt (real time): smoothing (pose blend, aura fade), so motion
//     keeps easing even during a freeze frame.
// ============================================================

const SPRITE_H = 2.7;
const CANVAS = 256;

const tmpV = new THREE.Vector3();

export class FighterView {
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
  aura: THREE.Sprite;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;

  private pose: Pose = clonePose(POSES.idle);
  private facing = 1;
  private clock = Math.random() * 10;
  private flash = 0;
  private walkPhase = 0;
  private hitVariant = false;

  constructor(readonly model: FighterModel, scene: THREE.Scene, events: EventBus<MatchEvent>) {
    events.on('hit', (e) => { if (e.victim === model) this.onHit(e.kind); });

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CANVAS;
    this.ctx = canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;

    const g = new THREE.PlaneGeometry(SPRITE_H, SPRITE_H);
    const groundGap = ((CANVAS - 246) / CANVAS) * SPRITE_H;
    g.translate(0, SPRITE_H / 2 - groundGap, 0);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide }));
    scene.add(this.mesh);

    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.75),
      new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.shadow);

    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX.aura, color: model.def.aura, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0,
    }));
    this.aura.scale.set(2.4, 3.1, 1);
    scene.add(this.aura);
  }

  reset() { this.pose = clonePose(POSES.idle); }

  /** This fighter was hit: white flash + alternate hit pose. */
  private onHit(kind: HitEvent) {
    if (kind === 'block') return;
    this.flash = 1;
    // alternate between the two hit poses on consecutive grounded light hits
    if (kind === 'light' && this.model.state === 'hitstun') this.hitVariant = !this.hitVariant;
  }

  private targetPose(): Pose {
    const P = POSES;
    const m = this.model;
    switch (m.state) {
      case 'idle': return lerpPose(P.idle, P.idle2, (Math.sin(this.clock * 3.2) + 1) / 2);
      case 'walk': return lerpPose(P.walkA, P.walkB, (Math.sin(this.walkPhase) + 1) / 2);
      case 'dash': return P.dash;
      case 'jump': return P.jump;
      case 'attack': {
        const a = m.attack!;
        const p = ATTACK_POSES[a.id];
        return m.t < a.startup ? p.windup : p.strike;
      }
      case 'hitstun': return this.hitVariant ? P.hit : P.hit2;
      case 'block': case 'blockstun': return P.block;
      case 'launched': return m.grounded ? P.down : P.launched;
      case 'down': return P.down;
      case 'getup': return P.getup;
      case 'charge': return lerpPose(P.charge, P.charge2, (Math.sin(this.clock * 30) + 1) / 2);
      case 'blast': return m.t < 0.16 ? P.blastW : P.blastS;
      case 'ko': return m.grounded && m.bounced > 0 || (m.grounded && m.t > 0.3) ? P.down : P.launched;
      case 'victory': return P.victory;
    }
  }

  /** Call once per rendered frame. */
  update(dt: number, simDt: number, cam: THREE.Camera, camRight: THREE.Vector3) {
    const m = this.model;

    // animation clocks (simulation time)
    this.clock += simDt;
    this.flash = Math.max(0, this.flash - simDt * 7);
    if (m.state === 'idle' || m.state === 'walk') this.walkPhase += simDt * Math.hypot(m.vel.x, m.vel.z) * 2.4;

    const fast = m.state === 'attack' || m.state === 'hitstun' || m.state === 'launched' || m.state === 'blast';
    const rate = fast ? 34 : m.state === 'dash' ? 24 : 13;
    this.pose = lerpPose(this.pose, this.targetPose(), 1 - Math.exp(-rate * dt));

    // face the opponent on screen (fighters always face each other, like Budokai)
    if (!['launched', 'ko', 'down'].includes(m.state)) {
      const side = tmpV.subVectors(m.opponent.pos, m.pos).dot(camRight);
      if (Math.abs(side) > 0.05) this.facing = side > 0 ? 1 : -1;
    }
    drawFighter(this.ctx, this.pose, m.def.look, this.facing, this.flash * 0.55);
    this.tex.needsUpdate = true;

    this.mesh.position.copy(m.pos);
    this.mesh.rotation.y = Math.atan2(cam.position.x - m.pos.x, cam.position.z - m.pos.z);

    const h = m.pos.y - RING.matY;
    this.shadow.position.set(m.pos.x, RING.matY + 0.012, m.pos.z);
    const ss = Math.max(0.35, 1 - h * 0.18);
    this.shadow.scale.set(ss, ss, 1);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = ss;

    // aura: placed slightly behind the fighter so the body hides its centre
    const target = m.state === 'charge' ? 0.85 + Math.sin(this.clock * 25) * 0.15 : 0;
    const mat = this.aura.material;
    mat.opacity += (target - mat.opacity) * (1 - Math.exp(-12 * dt));
    const away = tmpV.subVectors(m.pos, cam.position).setY(0).normalize();
    this.aura.position.copy(m.pos).addScaledVector(away, 0.25);
    this.aura.position.y += 1.05;
    const flick = 1 + Math.sin(this.clock * 47) * 0.06;
    this.aura.scale.set(2.4 * flick, 3.2 * flick, 1);
    this.aura.visible = mat.opacity > 0.01;
  }
}
