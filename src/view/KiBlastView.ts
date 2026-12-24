import * as THREE from 'three';
import type { KiBlastModel } from '../model/KiBlastModel';
import { TEX, type EffectsView } from './EffectsView';

const STEP = 1 / 60;

/** Draws one ki blast: a coloured glow, a white core and a trail. */
export class KiBlastView {
  private core: THREE.Sprite;
  private glow: THREE.Sprite;
  private t = 0;
  private size = 1; // follows the model's
  private color: number;

  constructor(readonly model: KiBlastModel, private scene: THREE.Scene) {
    this.color = model.owner.def.aura;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: this.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.core = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.glow.scale.setScalar(1.3); this.core.scale.setScalar(0.5);
    this.glow.renderOrder = this.core.renderOrder = 11;
    this.glow.visible = this.core.visible = false; // until first placed
    scene.add(this.glow, this.core);
  }

  /** Call once per rendered frame. simDt = simulation time that passed (0 during hit-stop). */
  update(simDt: number, fx: EffectsView) {
    const pos = this.model.pos;
    this.t += simDt;
    this.size += (this.model.size - this.size) * (1 - Math.exp(-14 * simDt));
    const pulse = this.size * (1 + Math.sin(this.t * 40) * 0.12);
    this.glow.scale.setScalar(1.3 * pulse); this.core.scale.setScalar(0.5 * pulse);
    this.glow.position.copy(pos); this.core.position.copy(pos);
    this.glow.visible = this.core.visible = true;
    // trail: same density as before (60% chance per simulation step)
    for (let s = Math.round(simDt / STEP); s > 0; s--) {
      if (Math.random() < 0.6) fx.add(TEX.glow, pos.clone(), this.color, 0.5 * this.size, 0.1, 0.25);
    }
  }

  dispose() {
    this.scene.remove(this.glow, this.core);
    this.glow.material.dispose(); this.core.material.dispose();
  }
}
