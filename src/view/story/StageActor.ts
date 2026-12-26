import * as THREE from 'three';
import type { CharacterDef } from '../../data/characters';
import type { Placed } from '../../data/storySets';
import type { Walk } from '../../data/story';
import { dressFace } from '../faces';
import { KidView } from '../KidView';
import { HOME_POSES as H, lerpPose, RIG_SIZE, type Pose } from '../rig';
import { OUTLINE } from '../rigMath';
import { canvasTex, repainted } from '../toon';
import { blob, drawFrontBody, FLOOR, HEIGHT, NECK, palm, UNIT, WIDTH, type P } from '../specials/frontBody';
import { frontPrint, frontTie } from '../specials/frontPrints';
import { SCHOOLBAG, schoolbagStraps } from './carried';
import { crossLook } from './crossFace';

const RIG_M = 2.7 / RIG_SIZE;          // metres per unit of the rig, as big as the fighters
const SEAT = 0.57;                     // the hips of someone on a chair, above the floor
const SPEED = 1.75;                    // m/s
const TURN = 9;
const REDRAW = 1 / 30;                 // seconds between two drawings of the same person
const FRONT_PX = 1.3;                  // the front drawing is for close-ups: this much sharper
const FRONT_TOP = NECK - 230;          // the top of the head, there

/**
 * Someone in a cutscene set in a room: stands, sits or walks about. Drawn from the side, from behind
 * (walking away) or, standing or sitting towards the camera, from the front.
 */
export class StageActor {
  readonly pos: THREE.Vector3;
  talking = false;
  angry = false;
  private readonly def: CharacterDef;
  private readonly dir: THREE.Vector3;
  private readonly want: THREE.Vector3;
  private readonly side: KidView;
  private readonly front: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly lift: number;       // sitting: how far off the floor the side drawing is…
  private readonly drop: number;       // …and how far below it the front one
  private path: THREE.Vector3[] = [];
  private wait = 0;
  private leaves = false;
  private gone = false;
  private clock = Math.random() * 7;
  private stride = 0;
  private due = 0;

  constructor(def: CharacterDef, private readonly placed: Placed, scene: THREE.Scene, private readonly floor: (x: number, z: number) => number) {
    const face = def.look.face!, height = def.look.height ?? 1;
    // bitmaps of the heads: much quicker to draw than the SVGs
    const flat = (file?: string) => { if (file) dressFace(file, `${file}#stage`, () => {}); return file && `${file}#stage`; };
    this.def = { ...def, look: { ...def.look, pants: placed.wears?.pants ?? def.look.pants, face: { ...face, side: flat(face.side)!, front: flat(face.front), back: flat(face.back) } } };
    this.pos = new THREE.Vector3(placed.at[0], floor(...placed.at), placed.at[1]);
    this.dir = new THREE.Vector3(placed.dir[0], 0, placed.dir[1]);
    this.want = this.dir.clone();
    this.side = new KidView(this.def, scene);
    this.gone = !!placed.offstage;
    if (placed.wears?.schoolbag) this.side.prop = SCHOOLBAG;

    // both drawings the same height: from the feet to the top of the head
    const unit = RIG_M * height, head = 58 * (face.size ?? 1) + 52, standing = (92 + head) * unit, sitting = SEAT + head * unit;
    this.lift = placed.sits ? SEAT - 53 * unit : 0;
    this.drop = placed.sits ? standing - sitting : 0;
    const map = canvasTex(WIDTH * FRONT_PX, HEIGHT * FRONT_PX, () => {}), size = (standing * UNIT) / -FRONT_TOP; // metres of the world per metre of the drawing
    this.ctx = (map.image as HTMLCanvasElement).getContext('2d')!;
    const g = new THREE.PlaneGeometry(WIDTH / UNIT, HEIGHT / UNIT).translate(0, (FLOOR - HEIGHT / 2) / UNIT, 0).scale(size, size, size);
    this.front = new THREE.Mesh(g, repainted(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })));
    scene.add(this.front);
  }

  get arrived() { return this.path.length === 0; }

  walk({ to, after = 0, gone = false }: Walk) {
    this.path = to.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.wait = after;
    this.leaves = gone;
    this.gone = false;
  }

  /** Turns to someone. Whoever sits stays as they are. */
  face(at: THREE.Vector3) { if (!this.placed.sits && this.arrived) this.want.set(at.x - this.pos.x, 0, at.z - this.pos.z).normalize(); }

  /** …or back to where they were looking at first. */
  faceAway() { if (this.arrived) this.want.set(this.placed.dir[0], 0, this.placed.dir[1]); }

  /** `cut`: the camera has just jumped, so there's no time to turn round in the picture. */
  update(dt: number, cam: THREE.Camera, cut: boolean) {
    this.clock += dt;
    const moving = this.move(dt);
    const now = Math.atan2(this.dir.z, this.dir.x), to = Math.atan2(this.want.z, this.want.x) - now, a = now + Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-TURN * dt));
    this.dir.set(Math.cos(a), 0, Math.sin(a));

    const dx = this.pos.x - cam.position.x, dz = this.pos.z - cam.position.z, d = Math.hypot(dx, dz) || 1;
    const away = (this.dir.x * dx + this.dir.z * dz) / d, right = (this.dir.z * dx - this.dir.x * dz) / d;
    const frontal = !moving && away < -0.72;
    this.front.visible = frontal && !this.gone;
    this.side.visible = !frontal && !this.gone;
    if (this.gone) return;
    this.side.place(this.pos, cam);
    this.side.mesh.position.y += this.lift;
    this.front.position.copy(this.pos); this.front.position.y -= this.drop;
    this.front.rotation.y = Math.atan2(-dx, -dz);

    this.due -= dt;
    if (this.due > 0 && !cut) return;
    const since = REDRAW - this.due;
    this.due = REDRAW * (0.8 + Math.random() * 0.4); // not everybody in the same frame
    if (frontal) this.drawFront();
    else if (away > 0.6 && this.def.look.face?.back && !this.placed.sits) this.side.drawBack(moving ? Math.sin(this.stride) : 0, false);
    else this.side.drawSide(cut ? 1 : since, this.pose(moving), right, false);
  }

  /** True while they walk. */
  private move(dt: number) {
    if (!this.path.length || (this.wait -= dt) > 0) return false;
    const next = this.path[0], x = next.x - this.pos.x, z = next.z - this.pos.z, left = Math.hypot(x, z), step = SPEED * dt;
    if (left > 1e-3) this.want.set(x / left, 0, z / left);
    if (left <= step) {
      this.pos.x = next.x; this.pos.z = next.z;
      this.path.shift();
      if (!this.path.length && this.leaves) this.gone = true;
    } else { this.pos.x += (x / left) * step; this.pos.z += (z / left) * step; }
    this.pos.y = this.floor(this.pos.x, this.pos.z);
    this.stride += dt * SPEED * 3.9;
    return true;
  }

  private pose(moving: boolean): Pose {
    const t = this.clock, swing = (a: Pose, b: Pose, rate: number) => lerpPose(a, b, (Math.sin(t * rate) + 1) / 2);
    if (moving) return lerpPose(H.walkA, H.walkB, (Math.sin(this.stride) + 1) / 2);
    if (this.placed.sits) {
      if (this.angry) return swing(H.protest, H.protest2, 9);
      if (this.talking) return swing(H.chat, H.chat2, 6);
      return Math.sin(t * 1.5) > 0.45 ? H.bite : H.sit;
    }
    if (this.angry) return swing(H.scold, H.scold2, 9);
    return this.talking ? swing(H.tell, H.tell2, 6) : swing(H.stand, H.stand2, 2);
  }

  private drawFront() {
    const c = this.ctx, L = this.angry ? crossLook(this.def.look) : this.def.look, t = this.clock, { sits, wears } = this.placed, beat = Math.sin(t * (this.angry ? 13 : 7));
    const rest: P = sits ? [86, NECK + 150] : [122, NECK + 222];
    // one hand goes along with the words; in anger both do
    const up: P = this.angry ? [196, NECK - 62 + beat * 24] : [190, NECK - 14 + beat * 14];
    const raised = [this.talking && this.angry, this.talking];
    const nod = this.talking ? 3 + 3 * Math.sin(t * 11) : sits && !this.angry ? Math.max(0, Math.sin(t * 1.5)) * 7 : 1 + Math.sin(t * 2);
    const arms = drawFrontBody(c, L, { hands: [raised[0] ? up : rest, raised[1] ? up : rest], nod }, () => { frontPrint(c, L); frontTie(c, L); if (wears?.schoolbag) schoolbagStraps(c, NECK); });
    arms.forEach(({ side, ha }, i) => {
      if (raised[i]) { palm(c, L.skin, ha, side, 0.95, 1); return; }
      const p = blob(21, 24);
      c.save(); c.translate(...ha); c.lineWidth = 14; c.strokeStyle = OUTLINE; c.stroke(p); c.fillStyle = L.skin; c.fill(p); c.restore();
    });
    this.front.material.map!.needsUpdate = true;
  }
}
