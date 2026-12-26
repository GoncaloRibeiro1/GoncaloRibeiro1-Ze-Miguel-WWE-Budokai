import * as THREE from 'three';
import { ballTexture } from '../football/ballTexture';
import { OUTLINE, type V } from '../rigMath';
import { canvasTex, toon } from '../toon';

export const BALL_R = 0.17;
const H = 2.5;            // metres, floor to crossbar
const POST = 0.06;        // half its thickness
const HOLE = { y: 1.05, r: 0.8 }; // where a body goes through the net
const CELL = 0.17;        // metres between the net's strings

const line = () => new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide });

export function createFootball(scene: THREE.Scene): THREE.Mesh {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 28, 20), toon(0xffffff, { map: ballTexture() }));
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(BALL_R + 0.026, 24, 16), line()));
  ball.visible = false;
  scene.add(ball);
  return ball;
}

/** The net's strings, `w` × `h` metres. `torn`: with a ragged hole in it. */
function netTexture(w: number, h: number, torn: boolean) {
  const px = 150;
  return canvasTex(Math.round(w * px), Math.round(h * px), (c) => {
    const W = c.canvas.width, Hh = c.canvas.height, step = CELL * px;
    for (const [width, color] of [[8, '#3a4052'], [4.5, '#ffffff']] as const) {
      c.strokeStyle = color; c.lineWidth = width;
      for (let x = 0; x <= W + 1; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); }
      for (let y = 0; y <= Hh + 1; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    }
    if (!torn) return;
    const cx = W / 2, cy = Hh - HOLE.y * px, N = 22;
    const edge = (i: number) => { const a = (i / N) * Math.PI * 2, r = HOLE.r * px * (i % 2 ? 0.86 : 1.08); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const; };
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    for (let i = 0; i < N; i++) c.lineTo(...edge(i));
    c.closePath(); c.fill();
    c.globalCompositeOperation = 'source-over';
    for (const [width, color] of [[8, '#3a4052'], [4.5, '#ffffff']] as const) { // loose ends, hanging
      c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const [x, y] = edge(i), long = 14 + ((i * 37) % 23);
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (cx - x) * 0.12, y + long * 0.4, x + (cx - x) * 0.1, y + long); c.stroke();
      }
    }
  });
}

/** A goal. Its origin is the middle of the goal line, on the floor; the net is `depth` metres further along +X. */
export class PenaltyGoal {
  readonly group = new THREE.Group();
  /** The back of the net, whole and ripped: the same surface, one of them shown. */
  private readonly back: THREE.Mesh;
  private readonly rags: THREE.Mesh;
  private readonly sides: THREE.Mesh[] = [];
  private readonly flat: Float32Array; // that surface at rest

  constructor(scene: THREE.Scene, width: number, depth: number) {
    const half = width / 2;
    const bar = (from: THREE.Vector3, to: THREE.Vector3, r: number, color = 0xf7f8fc) => {
      const long = from.distanceTo(to);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, long, 12), toon(color));
      m.add(new THREE.Mesh(new THREE.CylinderGeometry(r + 0.028, r + 0.028, long + 0.05, 12), line()));
      m.position.copy(from).lerp(to, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      this.group.add(m);
    };
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    bar(v(0, H, -half), v(0, H, half), POST);
    for (const z of [-half, half]) {
      bar(v(0, 0, z), v(0, H, z), POST);
      bar(v(0, H, z), v(depth, H, z), 0.03, 0xaab2c6);
      bar(v(depth, 0, z), v(depth, H, z), 0.03, 0xaab2c6);
      bar(v(0, 0.03, z), v(depth, 0.03, z), 0.03, 0xaab2c6);
    }
    bar(v(depth, H, -half), v(depth, H, half), 0.03, 0xaab2c6);

    const strings = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide });
    const sideMap = netTexture(depth, H, false);
    for (const z of [-half, half]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(depth, H), strings(sideMap));
      m.position.set(depth / 2, H / 2, z);
      this.sides.push(m);
      this.group.add(m);
    }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(depth, width), strings(netTexture(depth, width, false)));
    top.position.set(depth / 2, H, 0);
    top.rotation.x = Math.PI / 2;
    this.group.add(top);

    const surface = new THREE.PlaneGeometry(width, H, 30, 20).rotateY(Math.PI / 2).translate(depth, H / 2, 0);
    this.flat = Float32Array.from(surface.attributes.position.array);
    [this.back, this.rags] = [false, true].map((torn) => {
      const m = new THREE.Mesh(surface, strings(netTexture(width, H, torn)));
      m.frustumCulled = false; // it stretches
      this.group.add(m);
      return m;
    });

    this.group.visible = false;
    scene.add(this.group);
  }

  /** `side`: towards the camera (the net on that side isn't drawn: it would hide the keeper). `way`: from the goal line to the net. `up`: metres above its place. `lean`: radians it rocks. `bulge`: metres the net is pushed out where the keeper is. */
  place(at: THREE.Vector3, way: THREE.Vector3, side: THREE.Vector3, up: number, lean: number, bulge: number, torn: boolean) {
    this.group.visible = true;
    this.group.position.copy(at); this.group.position.y += up;
    this.group.rotation.set(0, Math.atan2(-way.z, way.x), lean, 'YXZ');
    const near = side.x * -way.z + side.z * way.x > 0 ? 1 : 0; // the goal's own +Z, in the world, is (-way.z, way.x)
    this.sides.forEach((m, i) => { m.visible = i !== near; });
    this.back.visible = !torn;
    this.rags.visible = torn;
    const pos = this.back.geometry.attributes.position, { flat } = this;
    for (let i = 0; i < pos.count; i++) {
      const y = flat[i * 3 + 1], z = flat[i * 3 + 2];
      const d = Math.hypot(z, (y - HOLE.y) * 0.8), hold = Math.min(1, (H - y) / 0.5); // the top is tied to the bar
      pos.setX(i, flat[i * 3] + bulge * Math.exp(-((d / 0.75) ** 2)) * hold);
    }
    pos.needsUpdate = true;
  }

  hide() { this.group.visible = false; }
}

// ---------------- drawn on the keeper (rig units) ----------------

/** The ball in their arms. `turn`: radians it has spun. */
export function drawHeldBall(ctx: CanvasRenderingContext2D, at: V, r: number, turn: number) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fbfbf8'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.rotate(turn);
  ctx.fillStyle = '#17181d';
  const patch = (x: number, y: number, size: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size); }
    ctx.closePath(); ctx.fill();
  };
  patch(0, 0, r * 0.36);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; patch(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.32); }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = OUTLINE; ctx.stroke();
  ctx.restore();
}

/** A goalkeeper's glove over a hand. */
export function drawGlove(ctx: CanvasRenderingContext2D, elbow: V, hand: V, light: boolean) {
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(Math.atan2(hand.y - elbow.y, hand.x - elbow.x));
  ctx.lineWidth = 3.5; ctx.strokeStyle = OUTLINE; ctx.lineJoin = 'round';
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); ctx.stroke(); };
  box(-13, -7.5, 9, 15, 3, light ? '#17181d' : '#0f1014');         // the strap
  box(-6, -10.5, 23, 21, 8, light ? '#d8f23c' : '#a4b92c');       // the palm and fingers
  box(-1, -15.5, 11, 8, 4, light ? '#d8f23c' : '#a4b92c');        // the thumb
  ctx.lineWidth = 1.8;
  for (const y of [-3.5, 3]) { ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(16, y); ctx.stroke(); }
  ctx.restore();
}
