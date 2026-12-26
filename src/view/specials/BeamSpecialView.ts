import * as THREE from 'three';
import type { FighterModel } from '../../model/FighterModel';
import type { BeamSpecial } from '../../model/specials/BeamSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import { lerpPose, POSES } from '../rig';
import type { SpecialView } from './SpecialView';

const STEP = 1 / 60;

/** Soft across, solid along: the strip a beam is made of. */
const BEAM_TEX = (() => {
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 64;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.5, '#fff'); g.addColorStop(0.7, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(cv);
})();

const xAxis = new THREE.Vector3(), yAxis = new THREE.Vector3(), zAxis = new THREE.Vector3();
const from = new THREE.Vector3(), tip = new THREE.Vector3();

/** The ki beam: a ball of ki growing at the hip, then a glowing strip turned to the camera, bright at both ends. */
export class BeamSpecialView implements SpecialView {
  private readonly handScale: number;
  private readonly outer: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly core: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ball: THREE.Sprite;      // in the hands
  private readonly ballCore: THREE.Sprite;
  private readonly head: THREE.Sprite;      // at the tip
  private clock = 0;
  private open = 0;                         // 0..1: the beam swells when fired and thins out at the end

  /** `ready`: the ball is already full size when the wind-up starts (it grew in a cutscene). */
  constructor(private model: FighterModel, private beam: BeamSpecial, scene: THREE.Scene, private ready = false) {
    this.handScale = model.def.look.height ?? 1; // kids are drawn smaller: so are their hands' height
    const strip = (color: number, order: number, blending: THREE.Blending) => {
      const g = new THREE.PlaneGeometry(1, 1);
      g.translate(0.5, 0, 0); // starts at the hands
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
        map: BEAM_TEX, color, blending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      }));
      m.renderOrder = order; m.matrixAutoUpdate = false; m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    const glow = (color: number, order: number) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.renderOrder = order;
      scene.add(s);
      return s;
    };
    // the colour covers what's behind it (added to the white mat it would just turn white); only the core glows
    this.outer = strip(this.color, 11, THREE.NormalBlending); this.core = strip(0xffffff, 12, THREE.AdditiveBlending);
    this.ball = glow(this.color, 11); this.ballCore = glow(0xffffff, 12); this.head = glow(this.color, 11);
    this.hide();
  }

  /** Read every time: a transformation can change the aura. */
  private get color() { return this.beam.def.color ?? this.model.def.aura; }

  pose(clock: number) {
    return this.beam.windingUp ? lerpPose(POSES.blastW, POSES.charge, (Math.sin(clock * 45) + 1) * 0.06) : POSES.blastS;
  }

  private hide() { for (const o of [this.outer, this.core, this.ball, this.ballCore, this.head]) o.visible = false; }

  update(dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { model: m, beam } = this;
    this.clock += simDt;
    const active = m.state === 'special';
    const charging = active && beam.windingUp, firing = active && beam.firing;
    this.open += ((firing ? 1 : 0) - this.open) * (1 - Math.exp(-(firing ? 30 : 16) * dt));
    this.hide();
    for (const o of [this.outer, this.ball, this.head]) o.material.color.setHex(this.color);
    if (charging) this.drawCharge(simDt, cam, fx);
    else if (this.open > 0.03) this.drawBeam(simDt, firing, cam, fx);
  }

  private drawCharge(simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { model: m, beam } = this;
    const k = this.ready ? 1 : beam.t / beam.def.chargeTime;
    // hands cupped at the hip, on the far side from the opponent
    from.copy(m.pos).addScaledVector(xAxis.copy(beam.dir).setY(0), -0.4 * this.handScale);
    from.y += 0.95 * this.handScale;
    this.towardCamera(from, cam, 0.3);
    const size = (0.35 + k * 0.9) * (0.8 + beam.def.width * 0.6) * (1 + Math.sin(this.clock * 50) * 0.1);
    this.place(this.ball, from, size * 1.5);
    this.place(this.ballCore, from, size * 0.6);
    // ki drawn in from all around
    for (let s = Math.round(simDt / STEP); s > 0; s--) {
      if (Math.random() > 0.55) continue;
      const a = Math.random() * Math.PI * 2, r = 0.7 + Math.random() * 0.6;
      const p = from.clone(); p.x += Math.cos(a) * r * 0.7; p.z += Math.cos(a) * r * 0.7; p.y += Math.sin(a) * r;
      fx.add(TEX.glow, p, this.color, 0.3, 0.05, 0.25, true, from.clone().sub(p).multiplyScalar(5));
    }
  }

  private drawBeam(simDt: number, firing: boolean, cam: THREE.Camera, fx: EffectsView) {
    const { beam } = this;
    tip.copy(beam.origin).addScaledVector(beam.dir, beam.length);
    from.copy(beam.origin); from.y -= 1.3 * (1 - this.handScale);
    this.towardCamera(from, cam, 0.15); this.towardCamera(tip, cam, 0.15);

    // a strip along the beam, turned to face the camera
    const len = xAxis.subVectors(tip, from).length();
    if (len < 0.01) return;
    xAxis.divideScalar(len);
    zAxis.subVectors(cam.position, from);
    yAxis.crossVectors(zAxis, xAxis).normalize();
    zAxis.crossVectors(xAxis, yAxis);
    const width = beam.def.width * this.open * (1 + Math.sin(this.clock * 70) * 0.08);
    for (const [mesh, w] of [[this.outer, width * 2.3], [this.core, width * 0.8]] as const) {
      mesh.matrix.makeBasis(xAxis.clone().multiplyScalar(len), yAxis.clone().multiplyScalar(w), zAxis).setPosition(from);
      mesh.visible = true;
    }
    this.place(this.ball, from, width * 2.8);
    this.place(this.ballCore, from, width * 1.3);
    this.place(this.head, tip, width * 3);

    if (!firing) return;
    for (let s = Math.round(simDt / STEP); s > 0; s--) {
      const p = from.clone().addScaledVector(xAxis, Math.random() * len).addScaledVector(yAxis, (Math.random() - 0.5) * width * 1.6);
      fx.add(TEX.glow, p, this.color, 0.22, 0.05, 0.3, true, xAxis.clone().multiplyScalar(5));
    }
  }

  private place(s: THREE.Sprite, at: THREE.Vector3, size: number) {
    s.position.copy(at); s.scale.setScalar(size); s.visible = true;
  }

  /** Nudge toward the camera, so it draws over the bodies. */
  private towardCamera(p: THREE.Vector3, cam: THREE.Camera, by: number) {
    p.addScaledVector(zAxis.subVectors(cam.position, p).normalize(), by);
  }
}
