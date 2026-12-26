import * as THREE from 'three';
import type { Look } from '../../data/characters';
import { faceImage } from '../faces';
import { drawBust } from '../rig';
import { canvasTex, toon } from '../toon';

// ============================================================
//  An estate car: Guga's blue one, or the family's dark one (LIVERY).
//  Nose towards +X, passenger side (right)
//  towards +Z, origin on the floor under its middle.
//  The body is one skin bent over a side outline; the sides, the
//  windows and the front are painted on canvases.
// ============================================================

const INK = '#0b0b12', CHROME = '#d9dee8';
export interface Livery { paint: string; dark: string; badge: string; plate: string; glassRoof: boolean }
export const LIVERY = {
  guga: { paint: '#3f6f9f', dark: '#2c5076', badge: 'G', plate: 'GU·64·GA', glassRoof: true },
  family: { paint: '#4b525f', dark: '#2c3039', badge: 'Z', plate: 'ZE·03·MI', glassRoof: false },
} satisfies Record<string, Livery>;
const SCALE = 1.15;          // next to the fighters and their big heads
const BELT = 1, ROOF = 1.54; // where the windows start and end
const WHEEL = { r: 0.34, front: 1.36, rear: -1.36, z: 0.76 };
const SEAT = { x: -0.02, y: 1.185, z: 0.37 };
const HINGE = 0.98, DOOR_END = -0.14;

type XY = [number, number];
/** The outline from the back bumper, over the top (the cabin stands on it), to the front bumper. */
const TOP: XY[] = [[-2.16, 0.26], [-2.23, 0.45], [-2.23, 0.8], [-2.14, BELT], [-1, 1.01], [0.2, 1.01], [1.25, BELT], [1.55, 0.945], [1.8, 0.87], [2.02, 0.75], [2.14, 0.6], [2.2, 0.42], [2.16, 0.24]];
const NOSE = TOP.slice(7);

/** Half as wide as the car is here: it narrows towards both ends. */
const halfWidth = (x: number) => 0.87 - 0.2 * Math.max(0, (x - 1.2) / 1) ** 2 - 0.1 * Math.max(0, (-x - 1.4) / 0.8) ** 2;
/** A point of the outline, `k` (-1..1) of the way across: the nose is rounded, and so are the shoulders. */
function skin([x, y]: XY, k: number, off = 0): [number, number, number] {
  const nose = Math.max(0, x - 1.2), tail = Math.max(0, -1.6 - x);
  return [x - 0.26 * nose * k * k + 0.12 * tail * k * k + (x > 1.9 ? off : 0), y - (y > 0.7 ? 0.05 * k ** 4 : 0) + off, k * (halfWidth(x) + off)];
}

function mesh(points: [number, number, number][], uv: XY[], index: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The skin over a stretch of the outline, all across the car. */
function strip(line: XY[], off = 0) {
  const N = 14, at = [0], pos: [number, number, number][] = [], uv: XY[] = [], index: number[] = [];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  line.forEach((p, i) => {
    for (let j = 0; j <= N; j++) {
      pos.push(skin(p, (j / N) * 2 - 1, off));
      uv.push([1 - j / N, 1 - at[i] / at[at.length - 1]]); // seen from the front, +Z is on the left
      if (!i || !j) continue;
      const c = i * (N + 1) + j, b = c - N - 1;
      index.push(b - 1, b, c - 1, b, c, c - 1);
    }
  });
  return mesh(pos, uv, index);
}

const PX = 320; // canvas pixels per metre of the side pictures, which show x -2.35..2.35, y 0.2..1.7
const SIDE = { x: -2.35, y: 1.7, w: 4.7, h: 1.5 };
const sideTex = (draw: (c: CanvasRenderingContext2D) => void) => canvasTex(SIDE.w * PX, SIDE.h * PX, (c) => { c.setTransform(PX, 0, 0, -PX, -SIDE.x * PX, SIDE.y * PX); c.lineJoin = c.lineCap = 'round'; draw(c); });
const path = (c: CanvasRenderingContext2D, pts: XY[], close = true) => { c.beginPath(); for (const p of pts) c.lineTo(...p); if (close) c.closePath(); };

/** A flat piece of a side, with the side picture on it. `z`: how far out it is at each point. */
function sidePiece(shape: THREE.Shape, z: (x: number, y: number) => [number, number, number]) {
  const g = new THREE.ShapeGeometry(shape, 10), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    uv.setXY(i, (x - SIDE.x) / SIDE.w, 1 - (SIDE.y - y) / SIDE.h);
    pos.setXYZ(i, ...z(x, y));
  }
  g.computeVertexNormals();
  return g;
}

const cabinZ = (y: number) => 0.81 - (y - BELT) * 0.28;
const CABIN: XY[] = [[-2.12, BELT - 0.02], [1.27, BELT - 0.02], [0.34, ROOF], [-1.8, ROOF]];

export class Car {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group(); // what rocks on the wheels
  private readonly wheels: THREE.Group[] = [];
  private readonly door = new THREE.Group();
  private readonly gap: THREE.Mesh;
  private readonly beams: THREE.Sprite[] = [];
  private readonly seats: { mesh: THREE.Mesh; front: THREE.Texture | null; side: THREE.Texture | null; back: THREE.Texture | null }[];
  private readonly stops: THREE.Sprite[] = [];
  /** The front wheels, radians: + = to the right. */
  steer = 0;
  /** The brake lights, 0..1. */
  braking = 0;

  constructor(scene: THREE.Object3D, glow: THREE.Texture, livery: Livery = LIVERY.guga) {
    const { paint, dark } = livery;
    const both = { side: THREE.DoubleSide } as const;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = this.body) => { const o = new THREE.Mesh(g, m); to.add(o); return o; };
    const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, to?: THREE.Object3D) => {
      const o = add(new THREE.BoxGeometry(w, h, d), toon(color), to);
      o.position.set(x, y, z);
      o.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, d + 0.05), ink));
      return o;
    };
    const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, color: string, to?: THREE.Object3D) => {
      const len = a.distanceTo(b);
      for (const [radius, m] of [[r, toon(color)], [r + 0.02, ink]] as const) {
        const o = add(new THREE.CylinderGeometry(radius, radius, len, 8), m, to);
        o.position.copy(a).lerp(b, 0.5);
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      }
    };

    // the body, and a slightly bigger black one inside out round it: the outline
    const outline = new THREE.Shape();
    for (const [x, y] of TOP) outline.lineTo(x, y);
    for (const x of [WHEEL.front, WHEEL.rear]) { outline.lineTo(x + 0.42, 0.24); outline.absarc(x, 0.34, 0.43, -0.23, Math.PI + 0.23, false); }
    outline.closePath();
    const top = strip(TOP), sides = [-1, 1].map((k) => sidePiece(outline, (x, y) => skin([x, y], k)));
    add(top, toon(paint, both));
    const flank = toon(0xffffff, { map: sideTex((c) => paintSide(c, paint, dark)), ...both });
    for (const s of sides) add(s, flank);
    for (const g of [top, ...sides]) {
      const o = add(g, new THREE.MeshBasicMaterial({ color: INK, side: g === top ? THREE.BackSide : THREE.DoubleSide }));
      o.scale.set(1.018, 1.045, 1);
      o.position.y = -0.022;
      if (g !== top) o.position.z = g === sides[0] ? 0.03 : -0.03; // peeping out round the edges only
    }
    box(3.9, 0.3, 1.3, 0, 0.42, 0, '#15151d');
    add(strip(NOSE, 0.012), new THREE.MeshToonMaterial({ map: noseTexture(livery), ...both, transparent: true }));

    // the cabin: painted sides, see-through glass, roof
    const frame = new THREE.Shape(CABIN.map(([x, y]) => new THREE.Vector2(x, y)));
    const windows = new THREE.MeshBasicMaterial({ map: sideTex((c) => paintWindows(c, paint)), transparent: true, depthWrite: false, ...both });
    for (const k of [-1, 1]) add(sidePiece(frame, (x, y) => [x, y, k * cabinZ(y)]), windows).renderOrder = 3;
    const pane = (a: XY, b: XY, m: THREE.Material, lift = 0) => add(mesh(
      [a, b].flatMap(([x, y]) => [-1, 1].map((k): [number, number, number] => [x, y + lift, k * cabinZ(y)])), [[0, 0], [1, 0], [0, 1], [1, 1]], [0, 1, 2, 1, 3, 2]), m);
    const glass = (tex: THREE.Texture) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, ...both });
    pane(CABIN[1], CABIN[2], glass(windscreenTexture(0.16))).renderOrder = 3;
    pane(CABIN[0], CABIN[3], glass(windscreenTexture(0.62))).renderOrder = 3;
    pane(CABIN[3], CABIN[2], toon(paint, both), 0.03);
    if (livery.glassRoof) pane([-1.35, ROOF], [0.3, ROOF], new THREE.MeshBasicMaterial({ color: 0x141c2b, ...both }), 0.036); // the glass roof he leaves through
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    for (const k of [-1, 1]) {
      const lo = k * cabinZ(BELT), hi = k * cabinZ(ROOF);
      rod(V(1.27, BELT, lo), V(0.34, ROOF, hi), 0.03, paint);
      rod(V(-2.12, BELT, lo), V(-1.8, ROOF, hi), 0.045, paint);
      rod(V(0.34, ROOF, hi), V(-1.8, ROOF, hi), 0.03, paint);
      rod(V(0.2, ROOF + 0.1, hi), V(-1.6, ROOF + 0.1, hi), 0.024, CHROME); // roof rails
      for (const x of [0.2, -0.75, -1.6]) rod(V(x, ROOF, hi), V(x, ROOF + 0.1, hi), 0.02, CHROME);
      box(0.13, 0.15, 0.2, 0.98, BELT + 0.08, k * 0.95, paint);
      box(0.1, 0.42, 0.16, -2.19, 0.82, k * 0.68, '#c9202c');
    }
    box(0.05, 0.13, 0.5, -2.25, 0.62, 0, '#f3f4f8');
    box(1.2, 0.3, 1.4, -0.9, BELT, 0, '#20222e'); // the back seat

    // the front passenger's door, and the dark hole behind it
    const doorShape = new THREE.Shape([[DOOR_END, 0.36], [HINGE, 0.36], [HINGE, BELT], [DOOR_END, BELT]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.gap = add(sidePiece(doorShape, (x, y) => skin([x, y], 1, 0.014)), new THREE.MeshBasicMaterial({ color: 0x11131c, ...both }));
    const panel = sidePiece(doorShape, (x, y) => [x - HINGE, y, 0]);
    add(panel, flank, this.door);
    const rim = [V(0, BELT, 0), V(DOOR_END - HINGE, BELT, 0), V(DOOR_END - HINGE, ROOF - 0.05, 0), V(-0.42, ROOF - 0.05, 0), V(0, BELT, 0)];
    for (let i = 1; i < rim.length; i++) rod(rim[i - 1], rim[i], 0.025, paint, this.door);
    this.door.position.set(HINGE, 0, halfWidth(HINGE) + 0.02);
    this.body.add(this.door);

    // wheels
    const hub = hubTexture();
    for (const x of [WHEEL.front, WHEEL.rear]) for (const k of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(x, WHEEL.r, k * WHEEL.z);
      add(new THREE.CylinderGeometry(WHEEL.r, WHEEL.r, 0.22, 24).rotateX(Math.PI / 2), toon('#1b1b22'), w);
      const cap = add(new THREE.CircleGeometry(WHEEL.r * 0.98, 28), new THREE.MeshBasicMaterial({ map: hub, ...both }), w);
      cap.position.z = k * 0.115;
      this.group.add(w);
      this.wheels.push(w);
    }

    // who is in it: [driver, passenger]
    this.seats = [-1, 1].map((k) => {
      const o = add(new THREE.PlaneGeometry(0.67, 0.67), new THREE.MeshBasicMaterial({ alphaTest: 0.5, ...both }));
      o.position.set(SEAT.x, SEAT.y, k * SEAT.z);
      return { mesh: o, front: null, side: null, back: null };
    });
    for (const k of [-1, 1]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xfff3c4, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.position.set(2.1, 0.72, k * 0.56);
      s.visible = false;
      this.body.add(s);
      this.beams.push(s);
      const stop = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xff2a1c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      stop.position.set(-2.32, 0.86, k * 0.68);
      stop.scale.setScalar(0.95);
      stop.visible = false;
      this.body.add(stop);
      this.stops.push(stop);
    }

    this.group.add(this.body);
    this.group.scale.setScalar(SCALE);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** Metres from its middle to its passenger's door, seen from outside (forwards, and to its right). */
  static readonly DOOR = { along: 0.42 * SCALE, right: 1.3 * SCALE };
  static readonly ROOF_Y = ROOF * SCALE;

  /** Who sits there: 0 = driver, 1 = passenger. Null = empty. */
  seat(i: 0 | 1, look: Look | null) {
    const s = this.seats[i];
    s.front?.dispose(); s.side?.dispose(); s.back?.dispose();
    s.front = s.side = s.back = null;
    s.mesh.visible = !!look;
    if (!look) return;
    s.front = canvasTex(384, 384, (c) => { const img = faceImage(look.face?.front); if (img) c.drawImage(img, 0, 0, 384, 384); });
    s.side = canvasTex(384, 384, (c) => drawBust(c.canvas, look, 1));
    const behind = faceImage(look.face?.back);
    if (behind) s.back = canvasTex(384, 384, (c) => c.drawImage(behind, 0, 0, 384, 384));
  }

  /** `dir`: the way its nose points (flat). `pitch`: nose up. `bounce`: metres the body sits lower on its springs. */
  place(at: THREE.Vector3, dir: THREE.Vector3, pitch: number, bounce: number, rolled: number, lights: number, cam: THREE.Camera, clock: number) {
    const { group } = this, yaw = Math.atan2(-dir.z, dir.x);
    group.visible = true;
    group.position.copy(at);
    group.rotation.set(0, yaw, pitch, 'YXZ');
    this.body.position.y = -bounce;
    this.wheels.forEach((w, i) => { w.rotation.set(0, i < 2 ? -this.steer : 0, -rolled / (WHEEL.r * SCALE), 'YXZ'); });
    for (const s of this.stops) { s.visible = this.braking > 0.05; s.material.opacity = this.braking * 0.8; }
    for (const b of this.beams) { b.scale.setScalar(0.4 + lights * 0.8); b.material.opacity = lights * 0.6; b.visible = lights > 0.01; }
    // the people in it are flat: turned to the camera, and drawn from the front or from the side
    const toCam = cam.position.clone().sub(at).setY(0).normalize(), ahead = toCam.dot(dir);
    const right = toCam.x * -dir.z + toCam.z * dir.x; // is the camera on the car's right?
    this.seats.forEach((s, i) => {
      if (!s.mesh.visible) return;
      const m = s.mesh.material as THREE.MeshBasicMaterial, map = ahead > 0.72 ? s.front : ahead < -0.6 && s.back ? s.back : s.side;
      if (m.map !== map) { m.map = map; m.needsUpdate = true; }
      s.mesh.rotation.y = Math.atan2(toCam.x, toCam.z) - yaw;
      s.mesh.scale.x = map === s.side && right < 0 ? -1 : 1;
      s.mesh.position.y = SEAT.y + Math.sin(clock * 9 + i * 1.7) * 0.012;
    });
  }

  /** 0 = shut .. 1 = wide open. */
  openDoor(k: number) {
    this.door.visible = this.gap.visible = k > 0.001;
    this.door.rotation.y = k * 1.15;
  }

  hide() { this.group.visible = false; }
}

/** One flank, front to the right (the other side shows it from behind, mirrored). */
function paintSide(c: CanvasRenderingContext2D, paint: string, dark: string) {
  c.fillStyle = paint; c.fillRect(SIDE.x, 0, SIDE.w, 2);
  c.fillStyle = dark; c.fillRect(SIDE.x, 0, SIDE.w, 0.42);
  c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(SIDE.x, 0.86, SIDE.w, 0.05);
  c.strokeStyle = INK; c.lineWidth = 0.022;
  path(c, [[HINGE, 1], [HINGE, 0.5], [0.9, 0.36], [DOOR_END, 0.36], [DOOR_END, 1]], false); c.stroke();          // front door
  path(c, [[DOOR_END, 0.36], [-0.86, 0.36], [-1.04, 0.72], [-1.12, 1]], false); c.stroke();                       // back door
  path(c, [[1.8, 0.62], [2.3, 0.6]], false); c.stroke();                                                          // bumpers
  path(c, [[-2.3, 0.62], [-1.8, 0.62]], false); c.stroke();
  for (const x of [0.02, -0.98]) { c.fillStyle = CHROME; c.beginPath(); c.roundRect(x, 0.83, 0.24, 0.055, 0.025); c.fill(); c.lineWidth = 0.014; c.stroke(); }
  c.fillStyle = dark; c.fillRect(-0.95, 0.55, 1.9, 0.06);
  c.lineWidth = 0.012; c.strokeRect(-0.95, 0.55, 1.9, 0.06);
  c.fillStyle = CHROME; c.fillRect(-0.95, 0.545, 1.9, 0.014);
  for (const x of [WHEEL.front, WHEEL.rear]) { c.beginPath(); c.arc(x, 0.34, 0.445, 0, Math.PI * 2); c.lineWidth = 0.035; c.stroke(); }
  c.fillStyle = '#f39a2a'; c.beginPath(); c.arc(1.12, 0.72, 0.03, 0, Math.PI * 2); c.fill();                       // the little indicator
  // the headlight comes round the corner
  path(c, [[1.52, 0.9], [2.02, 0.72], [2.1, 0.6], [1.86, 0.63]]);
  c.fillStyle = '#e8eef6'; c.fill(); c.lineWidth = 0.022; c.stroke();
}

function paintWindows(c: CanvasRenderingContext2D, paint: string) {
  path(c, CABIN); c.fillStyle = paint; c.fill();
  const panes: XY[][] = [
    [[1.12, 1.03], [0.0, 1.03], [0.0, 1.485], [0.33, 1.485]],
    [[-0.1, 1.03], [-1.06, 1.03], [-0.98, 1.485], [-0.1, 1.485]],
    [[-1.16, 1.03], [-2.0, 1.03], [-1.76, 1.485], [-1.08, 1.485]],
  ];
  panes.forEach((p, i) => {
    path(c, p);
    c.save();
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = i ? 'rgba(16,24,38,0.72)' : 'rgba(40,62,88,0.22)'; c.fill();
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.16)';
    const x = p[1][0];
    path(c, [[x + 0.25, 1], [x + 0.42, 1], [x + 0.75, 1.6], [x + 0.58, 1.6]]); c.fill();
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 0.028; path(c, p); c.stroke();
  });
}

function windscreenTexture(tint: number) {
  return canvasTex(512, 256, (c) => {
    c.fillStyle = `rgba(30,48,72,${tint})`; c.fillRect(0, 0, 512, 256);
    c.fillStyle = 'rgba(255,255,255,0.13)';
    path(c, [[60, 256], [120, 256], [220, 0], [160, 0]]); c.fill();
    path(c, [[140, 256], [160, 256], [260, 0], [240, 0]]); c.fill();
    c.strokeStyle = INK; c.lineWidth = 14; c.strokeRect(0, 0, 512, 256);
  });
}

/** The bonnet's end, the big swept-back lights, the wide mouth, the plate. */
function noseTexture({ badge, plate }: Livery) {
  return canvasTex(1024, 640, (c) => {
    c.lineJoin = 'round'; c.strokeStyle = INK;
    c.lineWidth = 7; path(c, [[0, 250], [200, 330], [512, 350], [824, 330], [1024, 250]], false); c.stroke(); // where the bonnet shuts
    for (const flip of [false, true]) {
      c.save();
      if (flip) { c.translate(1024, 0); c.scale(-1, 1); }
      path(c, [[0, 60], [90, 130], [350, 352], [322, 378], [150, 372], [0, 330]]);
      c.fillStyle = '#dfe8f2'; c.fill(); c.lineWidth = 12; c.stroke();
      for (const [x, y, r] of [[105, 270, 52], [215, 318, 36]]) {
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#aebccd'; c.fill(); c.lineWidth = 7; c.stroke();
        c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
      }
      c.beginPath(); c.arc(170, 520, 40, 0, Math.PI * 2); c.fillStyle = CHROME; c.fill(); c.lineWidth = 9; c.stroke(); // fog lamp
      c.beginPath(); c.arc(170, 520, 20, 0, Math.PI * 2); c.fillStyle = '#7f8ca0'; c.fill();
      c.restore();
    }
    path(c, [[270, 420], [754, 420], [800, 450], [740, 560], [284, 560], [224, 450]]);
    c.fillStyle = '#12141c'; c.fill(); c.lineWidth = 12; c.stroke();
    c.fillStyle = '#8b94a6'; for (const y of [452, 484, 516]) c.fillRect(270, y, 484, 7);
    // a badge of its own: a shield with a letter
    path(c, [[462, 322], [562, 322], [552, 385], [512, 412], [472, 385]]);
    c.fillStyle = CHROME; c.fill(); c.lineWidth = 9; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1b2a40'; c.font = `italic 900 60px 'Arial Black', Impact, sans-serif`;
    c.fillText(badge, 510, 362);
    // plate
    c.fillStyle = '#fff'; c.fillRect(372, 545, 280, 70); c.lineWidth = 8; c.strokeRect(372, 545, 280, 70);
    c.fillStyle = '#2456c4'; c.fillRect(376, 549, 30, 62);
    c.fillStyle = INK; c.font = `900 50px 'Arial Narrow', Arial, sans-serif`; c.fillText(plate, 530, 583, 230);
  });
}

function hubTexture() {
  return canvasTex(256, 256, (c) => {
    const disc = (r: number, color: string) => { c.beginPath(); c.arc(128, 128, r, 0, Math.PI * 2); c.fillStyle = color; c.fill(); };
    disc(128, '#1b1b22'); disc(94, INK); disc(86, '#4a4f5c');
    c.strokeStyle = CHROME; c.lineWidth = 27; c.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5 + 0.3; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); c.stroke(); }
    c.beginPath(); c.arc(128, 128, 82, 0, Math.PI * 2); c.lineWidth = 11; c.stroke();
    disc(20, '#aab2c2');
  });
}
