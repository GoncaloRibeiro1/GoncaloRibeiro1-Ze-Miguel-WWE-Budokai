import * as THREE from 'three';
import { bodyContext, repainted } from './toon';
import type { FighterModel, State } from '../model/FighterModel';
import type { EventBus } from '../core/EventBus';
import type { HitEvent, MatchEvent } from '../model/events';
import { POSES, RIG_GROUND, RIG_SIZE, TRANSFORM_POSES, type Pose, clonePose, drawFighter, lerpPose, stance } from './rig';
import { drawDrunk, sway } from './drunk';
import { TRANSFORM } from '../data/config';
import { drawTears } from './TransformView';
import { ATTACK_POSES } from './attackPoses';
import type { AttackId } from '../data/attacks';
import { TEX } from './EffectsView';
import type { SpecialView } from './specials/SpecialView';
import { AfterimageTrail } from './AfterimageTrail';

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
const CANVAS = 512;       // texture size: sharp enough to read a face
const DASH_LIFT = 0.4;    // homing dash: the lunge pose hovers this high above the mat (view only)
const EVADE_LIFT = 0.12;  // evasive dash: a small hop
const HOVER_BOB = 0.06;   // flying: gentle up/down drift

/** States in which a drunk sways. */
const UPRIGHT = new Set<State>(['idle', 'walk', 'fly', 'turn', 'attack', 'block', 'charge', 'calling', 'blast', 'victory']);

/** States in which someone transformed keeps their aura. */
const GLOWS = new Set<State>(['idle', 'walk', 'fly', 'jump', 'dash', 'turn', 'attack', 'block', 'blockstun', 'hitstun', 'blast', 'getup', 'victory']);

const tmpV = new THREE.Vector3();

export class FighterView {
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
  aura: THREE.Sprite;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private trail: AfterimageTrail;
  /** Left out of the current shot (cutscenes). Set before update(). */
  hidden = false;
  private lift = 0;

  private pose: Pose = clonePose(POSES.idle);
  /** 1 = facing right on screen, -1 = left. */
  facing = 1;
  private clock = Math.random() * 10;
  private flash = 0;
  private walkPhase = 0;
  private hitVariant = false;

  constructor(readonly model: FighterModel, private special: SpecialView, private theirs: SpecialView, scene: THREE.Scene, events: EventBus<MatchEvent>) {
    events.on('hit', (e) => { if (e.victim === model) this.onHit(e.kind); });
    events.on('fieldHit', (e) => { if (e.fighter === model) this.flash = 0.8; });
    events.on('transform', (e) => { if (e.fighter === model) this.flash = 1.8; }); // out of the light in the new clothes
    // the billboard hasn't moved yet: leave a ghost where the fighter vanished
    events.on('teleport', (e) => { if (e.fighter === model) this.trail.leave(this.ctx.canvas, this.mesh); });

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CANVAS;
    this.ctx = bodyContext(canvas);
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;

    const g = new THREE.PlaneGeometry(SPRITE_H, SPRITE_H);
    const groundGap = ((RIG_SIZE - RIG_GROUND) / RIG_SIZE) * SPRITE_H;
    g.translate(0, SPRITE_H / 2 - groundGap, 0);
    this.mesh = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide })));
    scene.add(this.mesh);
    this.trail = new AfterimageTrail(scene, g, CANVAS, model.def.aura);

    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.75),
      new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 2; // over whatever lies on the floor
    scene.add(this.shadow);

    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX.aura, color: model.def.aura, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0,
    }));
    this.aura.scale.set(2.4, 3.1, 1);
    scene.add(this.aura);
  }

  /** What draws our special and the opponent's now (a transformation can change them). */
  use(special: SpecialView, theirs: SpecialView) { this.special = special; this.theirs = theirs; }

  reset() { this.pose = clonePose(POSES.idle); this.lift = 0; }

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
    // two ki blasts pushing against each other: both lean into it
    if (m.blastClash && (m.canAct || m.state === 'blast')) return P.blastS;
    switch (m.state) {
      case 'vanish': // not drawn
      case 'turn':
      case 'idle': return lerpPose(...stance(m.def.look).idle, (Math.sin(this.clock * 3.2) + 1) / 2);
      case 'walk': return lerpPose(...stance(m.def.look).walk, (Math.sin(this.walkPhase) + 1) / 2);
      case 'dash': {
        if (m.dashKind === 'evade') return P.dashEvade;
        // tilt the lunge with the flight path: nose up when flying up at someone, down when diving
        const pitch = THREE.MathUtils.radToDeg(Math.atan2(m.vel.y, Math.hypot(m.vel.x, m.vel.z)));
        const p = clonePose(P.dashLunge);
        p.rot -= THREE.MathUtils.clamp(pitch, -40, 40);
        return p;
      }
      case 'fly': return lerpPose(P.fly, P.fly2, (Math.sin(this.clock * 2.6) + 1) / 2);
      case 'jump': return P.jump;
      case 'attack': {
        const a = m.attack!;
        const p = ATTACK_POSES[a.id as AttackId]; // a fighter's own attack is always a table entry
        return m.t < a.startup ? p.windup : p.strike;
      }
      case 'hitstun': return this.hitVariant ? P.hit : P.hit2;
      case 'block': case 'blockstun': return P.block;
      case 'launched': return m.grounded ? P.down : P.launched;
      case 'pinned': return lerpPose(P.down, P.pinned, (Math.sin(this.clock * 9) + 1) / 2); // struggling
      case 'down': return P.down;
      case 'getup': return P.getup;
      case 'charge': return lerpPose(P.charge, P.charge2, (Math.sin(this.clock * 30) + 1) / 2);
      case 'blast': return m.t < 0.16 ? P.blastW : P.blastS;
      case 'calling': return lerpPose(P.charge, P.charge2, (Math.sin(this.clock * 40) + 1) / 2);
      case 'special': return this.special.pose(this.clock);
      case 'transform': {
        const T = TRANSFORM_POSES;
        return m.t < TRANSFORM.burstAt ? lerpPose(T.gather, T.gather2, (Math.sin(this.clock * (24 + this.surge * 26)) + 1) / 2) : lerpPose(T.burst, T.burst2, (Math.sin(this.clock * 26) + 1) / 2);
      }
      case 'ko': return m.grounded && m.bounced > 0 || (m.grounded && m.t > 0.3) ? P.down : P.launched;
      case 'victory': return P.victory;
    }
  }

  /** 0..1: how far the power has built up before a transformation. */
  private get surge() { return this.model.transforming ? Math.min(1, this.model.t / TRANSFORM.burstAt) : 0; }

  /** Call once per rendered frame. */
  update(dt: number, simDt: number, cam: THREE.Camera, camRight: THREE.Vector3) {
    const m = this.model;
    const guest = this.theirs.guest?.() ?? null; // taking part in the opponent's cutscene

    // animation clocks (simulation time)
    this.clock += simDt;
    this.flash = Math.max(0, this.flash - simDt * 7);
    if (m.state === 'idle' || m.state === 'walk') this.walkPhase += simDt * Math.hypot(m.vel.x, m.vel.z) * 2.4;

    const fast = m.state === 'attack' || m.state === 'hitstun' || m.state === 'launched' || m.state === 'blast' || m.state === 'calling' || m.state === 'special' || m.transforming;
    const dashing = m.state === 'dash';
    const homing = dashing && m.dashKind === 'homing';
    const rate = fast || dashing ? 34 : 13;
    const want = guest?.pose ?? this.targetPose();
    this.pose = lerpPose(this.pose, m.drunk && !guest && UPRIGHT.has(m.state) ? sway(want, this.clock) : want, 1 - Math.exp(-rate * dt));
    const liftT = homing ? DASH_LIFT : dashing ? EVADE_LIFT : 0;
    this.lift += (liftT - this.lift) * (1 - Math.exp(-(liftT > this.lift ? 30 : 14) * dt));

    // face the opponent on screen, like Budokai, unless our back is turned (teleported behind)
    const stage = guest?.stage ?? (m.state === 'special' ? this.special.stage?.() ?? null : null), at = stage?.pos ?? m.pos;
    if (!['launched', 'ko', 'down', 'pinned'].includes(m.state)) {
      const side = (stage ? tmpV.copy(stage.facing) : m.awayDir ? tmpV.copy(m.awayDir) : tmpV.subVectors(m.opponent.pos, m.pos)).dot(camRight);
      if (Math.abs(side) > 0.05) this.facing = side > 0 ? 1 : -1;
    }
    const look = (m.state === 'special' && this.special.look?.()) || this.special.wearing?.() || m.def.look;
    drawFighter(this.ctx, this.pose, look, this.facing, Math.min(1, this.flash * 0.55) + (m.hasForm ? this.surge ** 5 * 0.7 : 0), (ctx, joints) => {
      if (m.transforming && m.hasForm) drawTears(ctx, joints, (this.surge - 0.3) / 0.7, `#${m.def.aura.toString(16).padStart(6, '0')}`);
      if (m.drunk) drawDrunk(ctx, joints, look, this.clock, Math.min(1, m.drunkLeft));
      if (guest) guest.prop?.(ctx, joints);
      else if (m.state === 'special') this.special.prop?.(ctx, joints);
    });
    this.tex.needsUpdate = true;

    const bob = m.state === 'fly' ? Math.sin(this.clock * 2.6) * HOVER_BOB : 0;
    this.mesh.visible = this.shadow.visible = m.state !== 'vanish' && !this.hidden;
    this.mesh.position.copy(at);
    this.mesh.position.y += this.lift + bob;
    this.mesh.rotation.y = Math.atan2(cam.position.x - at.x, cam.position.z - at.z);
    this.trail.update(simDt, dashing, this.ctx.canvas, this.mesh);

    const floor = stage ? m.arena.floorAt(at) : m.floor, h = at.y - floor + this.lift;
    this.shadow.position.set(at.x, floor + 0.012, at.z);
    if (stage && h > 4) this.shadow.visible = false; // up in a plane
    const ss = Math.max(0.35, 1 - h * 0.18);
    this.shadow.scale.set(ss, ss, 1);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = ss;

    // aura: placed slightly behind the fighter so the body hides its centre
    const target = m.transforming ? 1 : m.state === 'charge' || m.state === 'calling' || m.state === 'special' ? (0.85 + Math.sin(this.clock * 25) * 0.15) * ((m.state === 'special' ? this.special.aura?.() : undefined) ?? 1) : m.transformed && GLOWS.has(m.state) ? 0.5 + Math.sin(this.clock * 9) * 0.08 : homing ? 0.35 : 0; // transformed: it never quite goes out
    const mat = this.aura.material;
    mat.color.setHex(m.def.aura); this.trail.color = m.def.aura; // a transformation may change it
    mat.opacity += (target - mat.opacity) * (1 - Math.exp(-12 * dt));
    const away = tmpV.subVectors(m.pos, cam.position).setY(0).normalize();
    this.aura.position.copy(m.pos).addScaledVector(away, 0.25);
    const flick = (1 + Math.sin(this.clock * 47) * 0.06) * (m.transforming ? 1.1 + this.surge * 0.4 : 1);
    this.aura.position.y += 1.05 + (flick - 1) * 1.4; // bigger, it grows upwards: the floor would cut it
    this.aura.scale.set(2.4 * flick, 3.2 * flick, 1);
    this.aura.visible = mat.opacity > 0.01 && !this.hidden;
  }
}
