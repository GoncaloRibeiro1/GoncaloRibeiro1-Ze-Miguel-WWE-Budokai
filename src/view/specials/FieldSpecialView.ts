import type * as THREE from 'three';
import type { Look } from '../../data/characters';
import type { FighterModel } from '../../model/FighterModel';
import { fieldRadius } from '../../model/KiFieldModel';
import type { FieldSpecial } from '../../model/specials/FieldSpecial';
import type { EffectsView } from '../EffectsView';
import { dressFace } from '../faces';
import type { Shot } from '../FightCamera';
import { POSES } from '../rig';
import { drawBeretSide } from './beret';
import { drawBeretScene } from './beretCloseup';
import { FrontStage } from './FrontStage';
import { KiFieldLooks } from './kiField';
import type { SpecialView } from './SpecialView';

const SIDE_VIEW = { x: 4, y: 2, width: 184 }; // the viewBox of mauricio-side.svg

/** Maurício puts his beret on (cutscene), and keeps it on for as long as the middle of the ring burns. */
export class FieldSpecialView implements SpecialView {
  private readonly front: FrontStage;
  private readonly field: KiFieldLooks;
  private readonly inBeret: Look;

  constructor(private model: FighterModel, private special: FieldSpecial, scene: THREE.Scene) {
    this.front = new FrontStage(model, scene);
    this.field = new KiFieldLooks(scene, model.def.aura, fieldRadius(special.def, model.arena.def));
    const look = model.def.look, side = look.face!.side, dressed = `${side}+beret`;
    dressFace(side, dressed, (ctx) => {
      const k = ctx.canvas.width / SIDE_VIEW.width;
      ctx.scale(k, k); ctx.translate(-SIDE_VIEW.x, -SIDE_VIEW.y);
      drawBeretSide(ctx);
    });
    this.inBeret = { ...look, face: { ...look.face!, side: dressed } };
  }

  pose() { return POSES.idle; } // never seen: all of it is a cutscene

  wearing() { return this.special.field && !this.special.field.dead ? this.inBeret : null; }

  shot(cam: THREE.Camera): Shot | null { return this.front.shot(cam, this.special.t / this.special.duration); }

  update(dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m } = this;
    if (this.front.update(cam)) drawBeretScene(this.front.ctx, m.def.look, s.t, s.def.hatTime);
    this.field.update(s.field, dt, simDt, cam, fx);
  }
}
