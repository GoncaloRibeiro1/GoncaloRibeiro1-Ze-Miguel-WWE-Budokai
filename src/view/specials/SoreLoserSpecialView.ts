import * as THREE from 'three';
import { repainted } from '../toon';
import { mainVersion, resolveVersion, ROSTER, type Look } from '../../data/characters';
import type { FighterModel } from '../../model/FighterModel';
import type { SoreLoserSpecial } from '../../model/specials/SoreLoserSpecial';
import { TEX, type EffectsView } from '../EffectsView';
import { dressFace } from '../faces';
import type { Shot } from '../FightCamera';
import { drawFighter, DUNK_POSES, lerpPose, POSES, RIG_GROUND, RIG_SIZE, TABLE_POSES, type Pose } from '../rig';
import { setAxes } from './axes';
import { FLOOR, HEIGHT, UNIT, WIDTH } from './frontBody';
import type { Guest, SpecialView } from './SpecialView';
import { HANDLE_X, TABLE_END, TableFootball } from './tableFootball';
import { drawFriend, drawFright, drawSoreLoser, plainSleeve, type Features } from './tantrum';

const SPRITE_H = 2.7;          // FighterView's billboard
const OUT = HANDLE_X + 0.42;   // metres from the middle of the table to whoever is playing
const FRONT = TABLE_END + 0.75; // …and to where he throws his tantrum, in front of it
const JUMP = 0.42;             // metres the others jump, and how long it takes them
const JUMP_TIME = 0.5;
const EVERY = 1 / 40;          // seconds between one drawing of the friends and the next

/** Who may be playing, in order of preference (neither fighter is): his partner, then the two against them. */
const FRIENDS: [id: string, face: Features][] = [
  ['pedro', { mouth: [0.5, 0.715] }],
  ['guga', { eyes: [[0.4, 0.41], [0.6, 0.41]], mouth: [0.5, 0.612] }],
  ['leo', { eyes: [[0.4, 0.43], [0.6, 0.43]], mouth: [0.5, 0.655] }],
  ['joao', { eyes: [[0.375, 0.4], [0.62, 0.4]], mouth: [0.52, 0.668] }], // if one of them is the opponent
];
/** Where they play, and where they stand when he turns round: (x, z) from the middle of the table, z towards the camera. */
const PLACES: { play: [number, number]; watch: [number, number] }[] = [
  { play: [-OUT, -0.42], watch: [-1.35, 0.1] },
  { play: [OUT, 0.42], watch: [1.3, 0.2] },
  { play: [OUT, -0.42], watch: [2.2, -0.15] },
];
const HIS_PLACE: [number, number] = [-OUT, 0.42];

const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const wave = (x: number) => (Math.sin(x) + 1) / 2;

type Ctx = CanvasRenderingContext2D;

/** Somebody at the table: a drawing that always faces the camera. `side`: like the fighters in a fight, or from the front (frontBody.ts). */
class Cutout {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  readonly shadow: THREE.Mesh;
  readonly ctx: Ctx;

  constructor(parent: THREE.Object3D, side: boolean, px: number) {
    const cv = document.createElement('canvas');
    const w = side ? SPRITE_H : WIDTH / UNIT, h = side ? SPRITE_H : HEIGHT / UNIT;
    cv.width = px; cv.height = Math.round((px * h) / w);
    this.ctx = cv.getContext('2d')!;
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const under = side ? ((RIG_SIZE - RIG_GROUND) / RIG_SIZE) * h : ((HEIGHT - FLOOR) / HEIGHT) * h;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2 - under, 0), repainted(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })));
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    parent.add(this.mesh, this.shadow);
  }

  hide() { this.mesh.visible = this.shadow.visible = false; }

  /** `cam`: in the coordinates of the parent. */
  place([x, z]: readonly [number, number], up: number, size: number, cam: THREE.Vector3) {
    this.mesh.visible = this.shadow.visible = true;
    this.mesh.position.set(x, up, z);
    this.mesh.scale.setScalar(size);
    this.mesh.rotation.y = Math.atan2(cam.x - x, cam.z - z);
    this.shadow.position.set(x, 0.012, z);
    this.shadow.scale.setScalar(1 - up * 0.5);
  }

  drawn() { this.mesh.material.map!.needsUpdate = true; }
}

interface Friend { side: Cutout; front: Cutout; look: Look; scared: Look; watch: [number, number] }

/** Tomás, his friends and the last ball. */
export class SoreLoserSpecialView implements SpecialView {
  private readonly set = new THREE.Group();   // everything, round the middle of the table; +z = towards the camera
  private readonly table = new TableFootball();
  private readonly himSide: Cutout;
  private readonly himFront: Cutout;
  private himLook: Look;
  private readonly friends: Friend[];
  private readonly toOpp = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3(0, 0, 1);
  private readonly mid = new THREE.Vector3();
  private filming = false;
  private clock = 0;
  private drawT = 0;
  private ringT = 0;
  private scored = false;

  constructor(private model: FighterModel, private special: SoreLoserSpecial, scene: THREE.Scene) {
    this.set.add(this.table.group);
    this.himSide = new Cutout(this.set, true, 512);
    this.himFront = new Cutout(this.set, false, 1024);
    this.friends = PLACES.map(() => ({ side: new Cutout(this.set, true, 512), front: new Cutout(this.set, false, 640), look: model.def.look, scared: model.def.look, watch: [0, 0] }));
    this.himLook = model.def.look;
    this.set.visible = false;
    scene.add(this.set);
  }

  reset() { this.filming = false; this.set.visible = false; }

  private get size() { return this.model.def.look.height ?? 1; }

  // ---------------- the two fighters, once the table is gone ----------------

  pose(clock: number): Pose { return lerpPose(TABLE_POSES.sulk, TABLE_POSES.sulk2, wave(clock * 3)); }

  aura() { return 0; }

  /** Hands over their ears, but it doesn't help. */
  guest(): Guest | null {
    const { special: s, model: m } = this;
    if (!m.cinematic || !this.filming || s.t < s.goneAt || s.t >= s.hitAt) return null;
    const pose = lerpPose(POSES.idle, DUNK_POSES.cower, smooth((s.t - s.cutAt) / 0.15));
    return { pose, stage: { pos: m.opponent.pos, facing: this.toOpp.clone().negate() } };
  }

  // ---------------- the camera ----------------

  shot(cam: THREE.Camera): Shot | null {
    const { special: s, model: m, mid } = this, { t } = s, opp = m.opponent;
    if (!m.cinematic) { this.filming = false; return null; }
    if (!this.filming) this.begin(cam);
    const at = (x: number, y: number, z: number) => this.set.localToWorld(new THREE.Vector3(x, y, z)), hide = [m, opp];
    if (t < s.def.playTime) { // the four of them, from behind the goal he defends
      const k = smooth(t / s.def.playTime);
      return { pos: at(0.3 - 0.3 * k, 2.3 - 0.1 * k, 2.95 - 0.25 * k), look: at(0, 1.05, -0.1), fov: 54, hide };
    }
    if (t < s.sadAt) { // the last ball, on its way to that goal
      const k = smooth((t - s.def.playTime) / (s.sadAt - s.def.playTime));
      return { pos: at(0.26, 1.62 - 0.08 * k, -0.42 + 0.16 * k), look: at(0, 0.8, 0.52), fov: 46, hide };
    }
    if (t < s.cutAt) { // him, head to toe, and what the others make of it; further back when he explodes
      const near = smooth((t - s.sadAt) / s.def.sadTime), back = smooth((t - s.screamAt) / 0.18);
      return { pos: at(0, 1.75, FRONT + 4 - 0.3 * near + 0.6 * back), look: at(0, 1.05 + 0.1 * back, FRONT), fov: 42, hide };
    }
    const k = smooth((t - s.cutAt) / (s.duration - s.cutAt));
    return { pos: mid.clone().addScaledVector(this.side, 5.2 - 0.3 * k).setY(mid.y + 1.5), look: mid.clone().setY(mid.y + 1.05), fov: 48, hide: [] };
  }

  /** Sets the table between the two of them and calls the others. */
  private begin(cam: THREE.Camera) {
    const { model: m, set } = this, opp = m.opponent;
    this.filming = true;
    this.scored = false;
    this.drawT = this.ringT = 0;
    setAxes(this.toOpp, this.side, m.pos, opp.pos, cam);
    this.mid.copy(m.pos).lerp(opp.pos, 0.5);
    this.mid.y = m.arena.floorAt(this.mid);
    set.position.copy(this.mid);
    set.rotation.y = Math.atan2(this.side.x, this.side.z);
    set.updateMatrixWorld(true);

    const mine = m.def.look, head = mine.face!.front!, own = `${head}#table`;
    dressFace(head, own, (c) => plainSleeve(c, mine));
    this.himLook = { ...mine, face: { ...mine.face!, front: own } };
    const fighting = (id: string) => [m, opp].some(({ def }) => def.id === id || def.id.startsWith(`${id}-`));
    FRIENDS.filter(([id]) => !fighting(id)).slice(0, PLACES.length).forEach(([id, features], i) => {
      const entry = ROSTER.find((c) => c.id === id)!, { look } = resolveVersion(entry, mainVersion(entry)), face = look.face!;
      const plain = `${face.front}#table`, scared = `${face.front}#fright`; // bitmaps: much quicker to draw than the SVG
      dressFace(face.front!, plain, () => {});
      dressFace(face.front!, scared, (c) => drawFright(c, c.canvas.width, features));
      this.friends[i].watch = this.roomFor(PLACES[i].watch);
      this.friends[i].look = { ...look, face: { ...face, front: plain } };
      this.friends[i].scared = { ...look, face: { ...face, front: scared } };
    });
  }

  /** That spot, or nearer to the table if an elbow would be inside a wall. */
  private roomFor([x, z]: [number, number]): [number, number] {
    const out = Math.sign(x), { arena } = this.model;
    const free = (at: number) => { const p = this.set.localToWorld(new THREE.Vector3(at + out * 0.5, 0, z)); return arena.standable(p.x, p.z); };
    let at = x;
    while (Math.abs(at) > 1.1 && !free(at)) at -= out * 0.1;
    return [at, z];
  }

  // ---------------- every frame ----------------

  update(_dt: number, simDt: number, cam: THREE.Camera, fx: EffectsView) {
    const { special: s, model: m, set } = this, { t } = s, on = m.cinematic && this.filming && t < s.goneAt;
    this.clock += simDt;
    if (set.visible && !on) {
      set.visible = false;
      if (m.cinematic) this.puff(fx);
    }
    if (m.cinematic && this.filming && t >= s.goneAt) this.echo(simDt, fx);
    if (!on) return;
    set.visible = true;

    const { playTime, knocks } = s.def;
    this.table.play({ clock: Math.min(this.clock, 1e6), pass: (t / playTime) * knocks, shot: (t - s.shotAt) / s.def.ballTime }, knocks);
    if (!this.scored && t >= s.goalAt) {
      this.scored = true;
      fx.spark(set.localToWorld(this.table.ballAt.clone()), 0xffe27a, 0.7);
    }

    this.drawT -= simDt;
    const draw = this.drawT <= 0, eye = set.worldToLocal(cam.position.clone());
    if (draw) this.drawT = EVERY;
    if (t < s.sadAt) this.game(draw, eye, cam);
    else this.tantrum(draw, eye, simDt, fx);
  }

  /** Everyone at their rods, from the side. */
  private game(draw: boolean, eye: THREE.Vector3, cam: THREE.Camera) {
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), across = this.set.localToWorld(new THREE.Vector3(1, 0, 0)).sub(this.set.position);
    const flip = right.dot(across) >= 0 ? 1 : -1; // which way the table is on the screen
    this.himFront.hide();
    [{ c: this.himSide, look: this.model.def.look, at: HIS_PLACE }, ...this.friends.map((f, i) => ({ c: f.side, look: f.look, at: PLACES[i].play }))].forEach(({ c, look, at }, i) => {
      c.place(at, 0, 1, eye);
      if (!draw) return;
      const k = wave(this.clock * 9 + i * 2.3), pose = lerpPose(TABLE_POSES.play, TABLE_POSES.play2, k);
      pose.armB[1] += Math.sin(this.clock * 13 + i) * 10; // one hand pushes while the other one pulls
      drawFighter(c.ctx, pose, look, at[0] < 0 ? flip : -flip);
      c.drawn();
    });
    for (const f of this.friends) f.front.hide();
  }

  /** Him in front of the table and the others behind him, all of them from the front. */
  private tantrum(draw: boolean, eye: THREE.Vector3, simDt: number, fx: EffectsView) {
    const { special: s, clock } = this, since = s.t - s.screamAt, loud = since >= 0;
    this.himSide.hide();
    this.himFront.place([0, FRONT], 0, this.size, eye);
    this.himFront.mesh.rotation.z = loud ? Math.sin(clock * 31) * 0.035 : 0;
    // drawn every frame: he is what you look at
    drawSoreLoser(this.himFront.ctx, this.himLook, {
      sad: smooth((s.t - s.sadAt) / (s.def.sadTime * 0.7)), scream: loud ? 0.35 + 0.65 * wave(since * 7 + 1) : 0, clock,
    });
    this.himFront.drawn();

    this.friends.forEach((f, i) => {
      const u = (since - 0.04 - i * 0.05) / JUMP_TIME, fright = smooth(u * 5);
      const hop = u > 0 && u < 1 ? Math.sin(u * Math.PI) * JUMP : u > 1 && u < 1.6 ? Math.sin(((u - 1) / 0.6) * Math.PI) * JUMP * 0.25 : 0;
      f.side.hide();
      f.front.place(f.watch, hop, f.look.height ?? 1, eye);
      if (u > 1) f.front.mesh.position.x += Math.sin(clock * 60 + i) * 0.008; // still shaking
      if (!draw) return;
      const cheer = i === 0 ? 0 : 1 - smooth((s.t - s.sadAt - s.def.sadTime * 0.75) / 0.25); // the two who won
      drawFriend(f.front.ctx, fright > 0.2 ? f.scared : f.look, cheer, fright, clock + i * 0.4);
      f.front.drawn();
    });

    this.ringT -= simDt;
    if (loud && this.ringT <= 0) { // the noise he makes
      this.ringT = 0.26;
      fx.shock(this.set.localToWorld(new THREE.Vector3(0, 1.62 * this.size, FRONT - 0.1)), this.model.def.aura, 0.85);
    }
  }

  private puff(fx: EffectsView) {
    const spots: [number, number][] = [[0, FRONT], [0, 0.4], [0, -0.4], ...this.friends.map((f) => f.watch)];
    for (const [x, z] of spots) for (const y of [0.3, 0.9, 1.5]) {
      const at = this.set.localToWorld(new THREE.Vector3(x, y, z));
      fx.add(TEX.dust, at, 0xffffff, 1, 2.1, 0.5, false);
    }
  }

  /** He is gone, but you can still hear him: rings from where he was to the opponent. */
  private echo(simDt: number, fx: EffectsView) {
    const { special: s, model: m } = this, k = (s.t - s.cutAt) / s.def.echoTime;
    if (k < 0 || k > 1 || (this.ringT -= simDt) > 0) return;
    this.ringT = 0.07;
    const at = m.pos.clone().lerp(m.opponent.pos, 0.2 + 0.75 * k); at.y += 1.3;
    fx.shock(at, m.def.aura, 0.5 + 0.7 * k);
  }
}
