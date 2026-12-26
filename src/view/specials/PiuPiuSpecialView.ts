import * as THREE from 'three';
import { repainted } from '../toon';
import { RING } from '../../data/config';
import type { FighterModel } from '../../model/FighterModel';
import type { PiuPiuSpecial } from '../../model/specials/PiuPiuSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import type { Shot } from '../FightCamera';
import { lerpPose, PHONE_POSES } from '../rig';
import type { Joints } from '../rigMath';
import { setAxes } from './axes';
import { drawPhone } from './phone';
import { drawPhoneCloseup } from './phoneCloseup';
import { loadPiuPius, nextPiuPiu } from './piuPius';
import type { SpecialView } from './SpecialView';

const SIZE = 512;            // balloon texture
const MESSAGE_TIME = 3;      // seconds "Armazenamento cheio" stays in the smoke
const BLAST_TIME = 0.7;      // explosions keep going off this long
const FLIGHT = 0.32;         // seconds a picture flies before it hits

// Where balloons sit: x = screen metres (positive = away from Nandão in the opponent's shot), y = metres above their mat.
const BESIDE_HIM = [[-0.8, 1.72], [0.82, 1.6]] as const;                                     // 1st shot: leaving the phone
const AROUND = [[-1.2, 1.5], [1.1, 1.52], [-1.45, 0.52], [1.3, 0.5], [0, 0.3]] as const;    // 2nd shot: stuck around the opponent
const ABOVE = [[-1.7, 2.35], [-0.85, 2.7], [0, 2.8], [0.85, 2.7], [1.7, 2.35]] as const;      // back in the fight: about to blow up
const BUST = 1.72, BUST_Y = 0.74;                                                             // close-up drawing: size, and where its bottom is

const camRight = new THREE.Vector3(), camUp = new THREE.Vector3(), camFwd = new THREE.Vector3(), from = new THREE.Vector3(), chest = new THREE.Vector3();
const smooth = (x: number) => { const k = THREE.MathUtils.clamp(x, 0, 1); return k * k * (3 - 2 * k); };
/** 0 → 1, shooting a little past before it settles. */
const spring = (x: number) => { const k = THREE.MathUtils.clamp(x, 0, 1) - 1; return 1 + 2.2 * k ** 3 + 1.2 * k ** 2; };

interface Balloon { sprite: THREE.Sprite; ctx: CanvasRenderingContext2D; img?: HTMLImageElement; tail: number }
interface Puff { sprite: THREE.Sprite; x: number; y: number; size: number; drift: number; rise: number; delay: number }

/** The cutscene (close-up on Nandão, then the opponent under a rain of pictures) and the explosion after it. */
export class PiuPiuSpecialView implements SpecialView {
  private balloons: Balloon[];
  private bust: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private bustCtx: CanvasRenderingContext2D;
  private message: THREE.Sprite;
  private puffs: Puff[] = [];
  private messageT = Infinity;   // time since the explosion
  private boomed = false;
  private filming = false;
  private landed = 0;            // pictures already seen hitting
  private clock = 0;
  /** Set when the cutscene starts: flat directions to the opponent, and to the side the fight camera is on. */
  private toOpp = new THREE.Vector3(1, 0, 0);
  private side = new THREE.Vector3(0, 0, 1);

  constructor(private model: FighterModel, private special: PiuPiuSpecial, scene: THREE.Scene) {
    loadPiuPius();
    // always over the fight, whatever is in front (order decides who covers whom)
    const sprite = (map: THREE.Texture, order: number, color = 0xffffff) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: false, fog: false }));
      s.renderOrder = order; s.visible = false;
      scene.add(s);
      return s;
    };
    this.balloons = AROUND.slice(0, special.def.count).map((_, i) => {
      const { ctx, tex } = canvas(SIZE, SIZE);
      const balloon = sprite(tex, 20 + i);
      repainted(balloon.material);
      return { sprite: balloon, ctx, tail: 0 };
    });
    const { ctx, tex } = canvas(1024, 1024);
    this.bustCtx = ctx;
    const g = new THREE.PlaneGeometry(BUST, BUST); g.translate(0, BUST / 2, 0);
    this.bust = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false })));
    this.bust.renderOrder = 12; this.bust.visible = false;
    scene.add(this.bust);
    this.message = sprite(messageTexture(), 40);
    // half the smoke behind the letters, half drifting across them
    for (let i = 0; i < 18; i++) {
      const front = i % 2 === 1;
      this.puffs.push({
        sprite: sprite(SMOKE, front ? 41 : 39, front ? 0xb9b6c2 : 0x6d6a78),
        x: (i / 17 - 0.5) * 5.4, y: ((i * 7) % 5) * 0.16 - 0.45, size: 1.3 + ((i * 5) % 7) * 0.14,
        drift: (((i * 11) % 9) - 4) * 0.05, rise: 0.12 + ((i * 3) % 5) * 0.04, delay: ((i * 13) % 6) * 0.03,
      });
    }
  }

  // ---------------- in the fight: the small phone ----------------

  pose(clock: number) {
    if (this.special.exploded) return PHONE_POSES.shock;
    return lerpPose(PHONE_POSES.look, PHONE_POSES.tap, (Math.sin(clock * 40) + 1) / 2 * 0.25); // something is wrong with it
  }

  prop(ctx: CanvasRenderingContext2D, joints: Joints) {
    drawPhone(ctx, joints, this.model.def.look, 1, this.special.exploded || Math.sin(this.clock * 30) > 0 ? '#d3202c' : '#25b35a');
  }

  // ---------------- cutscene camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { model: m, special: s } = this, opp = m.opponent;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) {
      this.filming = true;
      setAxes(this.toOpp, this.side, m.pos, opp.pos, cam);
    }
    if (s.t < s.cutAt) {
      // straight at his face, creeping in
      const k = smooth(s.t / s.cutAt);
      return {
        pos: m.pos.clone().addScaledVector(this.toOpp, 3.2 - 0.45 * k).setY(m.pos.y + 1.68), look: m.pos.clone().setY(m.pos.y + 1.63),
        fov: 36, hide: [m, opp],
      };
    }
    // the opponent, from a little on Nandão's side
    const k = (s.t - s.cutAt) / (s.cutsceneEnd - s.cutAt);
    return {
      pos: opp.pos.clone().addScaledVector(this.side, 4.2 - 0.5 * k).addScaledVector(this.toOpp, -1.1).setY(opp.pos.y + 1.25),
      look: opp.pos.clone().setY(opp.pos.y + 1.12), fov: 38, hide: [m],
    };
  }

  // ---------------- every frame ----------------

  update(dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m } = this, active = m.state === 'special';
    this.clock += simDt;
    camRight.set(1, 0, 0).applyQuaternion(cam.quaternion);
    camUp.set(0, 1, 0).applyQuaternion(cam.quaternion);
    camFwd.set(0, 0, -1).applyQuaternion(cam.quaternion);

    const closeup = active && s.t < s.cutAt;
    this.bust.visible = closeup;
    if (closeup) this.drawBust(cam);

    if (active && !s.exploded) this.balloons.forEach((b, i) => this.placeBalloon(b, i, fx));
    else for (const b of this.balloons) { // called off, or the big bang: whatever is still up pops
      if (b.sprite.visible) fx.spark(b.sprite.position, 0xffffff, active ? 1.8 : 0.6);
      b.sprite.visible = false; b.img = undefined; b.tail = 0;
    }
    this.landed = active ? s.landed : 0;

    if (active && s.exploded && !this.boomed) this.messageT = 0;
    this.boomed = active && s.exploded;
    if (this.messageT < BLAST_TIME) this.explosions(dt, fx);
    this.drawMessage(dt, cam);
  }

  private drawBust(cam: THREE.Camera) {
    const { special: s, model: m } = this, k = s.t / s.def.openTime;
    const since = s.t - s.sentAt(Math.max(0, s.sent - 1));
    const tap = s.sent ? 1 - smooth(since / 0.22) : smooth((k - 0.9) / 0.1); // a poke for each picture
    drawPhoneCloseup(this.bustCtx, m.def.look, spring((k - 0.12) / 0.3), smooth((k - 0.48) / 0.4), tap, this.clock);
    this.bust.material.map!.needsUpdate = true;
    this.bust.position.copy(m.pos); this.bust.position.y += BUST_Y;
    this.bust.rotation.y = Math.atan2(cam.position.x - m.pos.x, cam.position.z - m.pos.z);
  }

  /** Where balloon `i` is at this moment of the special (it all follows from special.t, so freeze-frames hold it still). */
  private placeBalloon(b: Balloon, i: number, fx: EffectsView) {
    const { special: s, model: m } = this, t = s.t, opp = m.opponent, at = b.sprite.position;
    b.sprite.visible = false;
    let size = 1, tilt = (i % 2 ? -1 : 1) * 0.07;

    if (t < s.cutAt) { // 1: out of the phone, beside his head
      const age = t - s.sentAt(i), slot = BESIDE_HIM[i];
      if (!slot || i >= s.def.sendCount || age < 0) return;
      this.write(b, slot[0] < 0 ? -1 : 1);
      const k = spring(age / 0.25);
      from.copy(m.pos).addScaledVector(this.toOpp, 0.3).setY(m.pos.y + 1.15);
      at.copy(m.pos).addScaledVector(this.toOpp, 0.4).addScaledVector(camRight, slot[0]).setY(m.pos.y + slot[1] + Math.sin(age * 5) * 0.015);
      at.lerpVectors(from, at.clone(), k);
      size = 0.72 * k; tilt += (1 - Math.min(1, k)) * 0.6;
    } else if (t < s.cutsceneEnd) { // 2: flies in, hits, and stays stuck around the opponent
      const age = t - s.landsAt(i);
      if (age < -FLIGHT) return;
      const s1 = this.toOpp.dot(camRight) >= 0 ? 1 : -1, slot = AROUND[i];
      this.write(b, s1);
      chest.copy(opp.pos).addScaledVector(this.side, 0.3).setY(opp.pos.y + 1.35);
      if (age < 0) {
        const k = 1 + age / FLIGHT;
        from.copy(chest).addScaledVector(this.toOpp, -3).addScaledVector(this.side, 1.2).setY(opp.pos.y + 2);
        at.lerpVectors(from, chest, k * k);
        size = 1.25; tilt = -s1 * 0.25;
      } else {
        const k = spring(age / 0.22);
        at.copy(opp.pos).addScaledVector(camRight, slot[0] * s1).setY(opp.pos.y + slot[1]);
        at.lerpVectors(chest, at.clone(), k);
        size = 1.02 + 0.4 * (1 - Math.min(1, k));
        if (this.landed <= i && s.landed > i) { fx.spark(chest, 0xffffff, 1.5); fx.shock(chest, m.def.aura, 0.9); }
      }
    } else { // 3: over the opponent's head, more and more nervous
      const left = s.boomAt - t, nerves = 0.02 + 0.09 * (1 - left / s.def.window);
      const s1 = this.toOpp.dot(camRight) >= 0 ? 1 : -1, slot = ABOVE[i];
      at.copy(opp.pos).addScaledVector(camRight, slot[0] * s1).setY(RING.matY + slot[1]);
      at.y += Math.cos(t * 80 + i) * nerves; at.addScaledVector(camRight, Math.sin(t * 90 + i * 2) * nerves);
      size = 0.95 * (1 + nerves * 2);
    }
    b.sprite.visible = true;
    b.sprite.scale.setScalar(Math.max(0.05, size));
    b.sprite.material.rotation = tilt;
  }

  /** Draw the picture into its balloon, if it isn't already, with the tail pointing the right way. */
  private write(b: Balloon, tail: number) {
    if (b.tail === tail) return;
    b.tail = tail;
    b.img ??= nextPiuPiu();
    drawBalloon(b.ctx, b.img, tail);
    b.sprite.material.map!.needsUpdate = true;
  }

  /** Bursts all over the ring and past the ropes. */
  private explosions(dt: number, fx: EffectsView) {
    for (let n = dt * 45; n > 0; n--) {
      if (Math.random() > n) continue;
      const spot = new THREE.Vector3((Math.random() - 0.5) * 15, RING.matY + Math.random() * 2.6, (Math.random() - 0.5) * 15);
      const color = [0xff5020, 0xffa020, 0xffe27a][Math.floor(Math.random() * 3)];
      fx.spark(spot, color, 1.6 + Math.random() * 1.8);
      fx.shock(spot, color, 0.8 + Math.random());
      fx.add(TEX.dust, spot, 0x55505c, 1, 3.4, 1.1 + Math.random() * 0.6, false, new THREE.Vector3(0, 2.5, 0));
    }
  }

  /** Stuck to the screen, just under the health bars, and out of the way of the K.O. banner. */
  private drawMessage(dt: number, cam: THREE.Camera) {
    this.messageT += dt;
    const t = this.messageT, on = t < MESSAGE_TIME;
    this.message.visible = on;
    for (const p of this.puffs) p.sprite.visible = on && t > p.delay;
    if (!on) return;
    const place = (s: THREE.Sprite, x: number, y: number) =>
      s.position.copy(cam.position).addScaledVector(camFwd, 6).addScaledVector(camRight, x).addScaledVector(camUp, 0.92 + y);
    const out = smooth((MESSAGE_TIME - t) / 0.8);
    const pop = smooth((t - 0.12) / 0.25);
    place(this.message, 0, 0);
    this.message.scale.set(4.6 * (1.5 - 0.5 * pop), 1.725 * (1.5 - 0.5 * pop), 1);
    this.message.material.opacity = pop * out;
    for (const p of this.puffs) {
      const age = t - p.delay;
      place(p.sprite, p.x + p.drift * age, p.y + p.rise * age);
      p.sprite.scale.setScalar(p.size * (0.6 + 0.5 * smooth(age / 0.5) + age * 0.12));
      p.sprite.material.rotation = p.x + age * p.drift * 3;
      p.sprite.material.opacity = smooth(age / 0.2) * out * (p.sprite.renderOrder > 40 ? 0.5 - 0.1 * age : 0.8);
    }
  }
}

// ---------------- textures ----------------

function canvas(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { ctx: cv.getContext('2d')!, tex };
}

/** A lump of overlapping soft blobs. */
const SMOKE = (() => {
  const { ctx, tex } = canvas(128, 128);
  for (const [x, y, r] of [[64, 66, 44], [40, 74, 30], [88, 76, 30], [50, 46, 28], [80, 46, 30]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.6)'); g.addColorStop(0.6, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  }
  return tex;
})();

/** White speech balloon round the picture. `side`: 1 = Nandão is on its left, so the tail points left. */
function drawBalloon(ctx: CanvasRenderingContext2D, img: HTMLImageElement | undefined, side: number) {
  const pad = 18, max = 400;
  const iw = img?.naturalWidth ?? 4, ih = img?.naturalHeight ?? 3, k = max / Math.max(iw, ih);
  const w = iw * k + pad * 2, h = ih * k + pad * 2, x = (SIZE - w) / 2, y = (SIZE - 50 - h) / 2 + 4;
  const tailX = side > 0 ? x + w * 0.24 : x + w * 0.76;
  ctx.clearRect(0, 0, SIZE, SIZE);
  const shape = new Path2D();
  shape.roundRect(x, y, w, h, 34);
  const tail = new Path2D();
  tail.moveTo(tailX - 28, y + h - 8); tail.lineTo(tailX - side * 58, y + h + 52); tail.lineTo(tailX + 28, y + h - 8);
  ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = '#0b0b12';
  ctx.stroke(shape); ctx.stroke(tail);
  ctx.fillStyle = '#fff'; ctx.fill(shape); ctx.fill(tail);
  ctx.save();
  const inner = new Path2D(); inner.roundRect(x + pad, y + pad, w - pad * 2, h - pad * 2, 20);
  ctx.clip(inner);
  if (img) ctx.drawImage(img, x + pad, y + pad, w - pad * 2, h - pad * 2);
  else { // pictures not loaded (yet)
    ctx.fillStyle = '#b8182c'; ctx.font = 'italic 900 76px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Bom dia!', SIZE / 2, y + h / 2 + 24);
  }
  ctx.restore();
}

/** Ash-coloured letters, eaten away at the bottom as if they were burning into smoke. */
function messageTexture() {
  const { ctx, tex } = canvas(1024, 384);
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const [text, y, size] of [['ARMAZENAMENTO', 160, 108], ['CHEIO', 325, 172]] as const) {
    ctx.font = `italic 900 ${size}px 'Arial Black', Impact, 'DejaVu Sans', sans-serif`;
    ctx.lineWidth = 22; ctx.strokeStyle = '#120d14'; ctx.strokeText(text, 512, y, 960);
    const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#ffc46b'); g.addColorStop(1, '#e2401c');
    ctx.fillStyle = g; ctx.fillText(text, 512, y, 960);
  }
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 46; i++) {
    const x = (i * 197) % 1024, y = 150 + ((i * 89) % 230), r = 16 + ((i * 31) % 34);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return tex;
}
