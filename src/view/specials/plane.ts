import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, toon } from '../toon';

const WHITE = 0xf2f3f8, NAVY = 0x1d2c4f, GREEN = 0x2fae6a, METAL = 0x9aa0b4;
const R = 1.6;                                   // the body's radius
const DOOR = { x0: -3.05, x1: -1.35, low: -36, high: 52 }; // along the body, and round it (degrees up from the side)
/** Where someone stands in the door, seen from the plane. */
export const DOOR_STEP = new THREE.Vector3(-2.2, -0.93, 1.5);

/** The body, nose to tail: x, radius, height of the middle. */
const BODY: [number, number, number][] = [
  [6.2, 0.06, -0.45], [6, 0.5, -0.38], [5.4, 1.02, -0.22], [4.4, 1.45, -0.06], [3.3, R, 0], [DOOR.x1, R, 0], [DOOR.x0, R, 0],
  [-4.2, 1.5, 0.08], [-6, 0.95, 0.5], [-7.4, 0.42, 0.9], [-7.6, 0.08, 0.98],
];

/** A piece of the body's skin: between two places along it and two angles round it, `off` metres further out. */
function skin(x0: number, x1: number, deg0: number, deg1: number, off = 0): THREE.BufferGeometry {
  const at = (x: number): [number, number, number] => {
    const i = Math.max(1, BODY.findIndex((s) => s[0] <= x)), a = BODY[i - 1], b = BODY[i], k = (a[0] - x) / (a[0] - b[0]);
    return [x, a[1] + (b[1] - a[1]) * k + off, a[2] + (b[2] - a[2]) * k];
  };
  const rings = [at(x1), ...BODY.filter((s) => s[0] < x1 - 1e-6 && s[0] > x0 + 1e-6).map((s) => at(s[0])), at(x0)];
  const n = Math.max(2, Math.ceil((deg1 - deg0) / 11)), pos: number[] = [], uv: number[] = [], index: number[] = [];
  rings.forEach(([x, r, y], i) => {
    for (let j = 0; j <= n; j++) {
      const a = THREE.MathUtils.degToRad(deg0 + ((deg1 - deg0) * j) / n);
      pos.push(x, y + Math.sin(a) * r, Math.cos(a) * r);
      uv.push((x - x0) / (x1 - x0), j / n);
      if (!i || !j) continue;
      const c = i * (n + 1) + j, p = c - n - 1;
      index.push(p - 1, p, c - 1, p, c, c - 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** João's cargo plane: nose towards +X, side door towards +Z. */
export class Plane {
  readonly group = new THREE.Group();
  private props: THREE.Group[] = [];

  constructor(scene: THREE.Scene) {
    const line = new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide, fog: false });
    const black = new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.DoubleSide, fog: false });
    const paint = (color: number, extra: Partial<THREE.MeshToonMaterialParameters> = {}) => toon(color, { fog: false, side: THREE.DoubleSide, ...extra });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.group) => { const mesh = new THREE.Mesh(g, m); parent.add(mesh); return mesh; };
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, r = 0.08) => {
      const m = add(new RoundedBoxGeometry(w, h, d, 2, r), paint(color));
      m.position.set(x, y, z);
      m.add(new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, h + 0.12, d + 0.12, 2, r), line));
      return m;
    };

    // the skin, all but the door; inside it is dark
    const white = paint(WHITE), nose = 6.2, tail = -7.6, { x0, x1, low, high } = DOOR;
    add(skin(x1, nose, -90, 270), white);
    add(skin(tail, x0, -90, 270), white);
    add(skin(x0, x1, high, 360 + low), white);
    add(skin(x0 - 1.5, x1 + 1.5, -90, 270, -0.06), new THREE.MeshBasicMaterial({ color: 0x2a2233, side: THREE.BackSide, fog: false }));
    add(skin(tail, nose, -90, 270, 0.07), line);
    // paint job
    for (const side of [0, 180]) {
      const flip = (a: number, b: number): [number, number] => (side ? [180 - b, 180 - a] : [a, b]);
      add(skin(x1, 5.6, ...flip(-90, -40), 0.012), paint(NAVY));
      add(skin(-6.5, x0, ...flip(-90, -40), 0.012), paint(NAVY));
      add(skin(x1, 5.6, ...flip(-40, -34), 0.014), paint(GREEN));
      add(skin(-6.5, x0, ...flip(-40, -34), 0.014), paint(GREEN));
      add(skin(4.35, 5.35, ...flip(22, 78), 0.015), new THREE.MeshBasicMaterial({ color: 0x18243c, side: THREE.DoubleSide, fog: false })); // cockpit glass
    }
    add(skin(x0, x1, -90, low, 0.012), paint(NAVY));
    add(skin(-1.15, 3.9, -24, 12, 0.016), new THREE.MeshBasicMaterial({ map: nameTexture(), transparent: true, side: THREE.DoubleSide, fog: false }));
    for (let i = 0; i < 5; i++) {
      const w = add(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: 0x18243c, fog: false }));
      w.position.set(-0.75 + i * 0.95, 0.72, 1.45); w.rotation.x = -0.45;
    }
    // the door's frame and its step
    for (const x of [x0, x1]) add(skin(x - 0.06, x + 0.06, low, high, 0.03), black);
    for (const a of [low, high]) add(skin(x0 - 0.06, x1 + 0.06, a - 2, a + 2, 0.03), black);
    box(1.9, 0.1, 0.8, -2.2, -1, 1.45, METAL, 0.04);

    // wings (above the body, ahead of the door), engines, tail
    box(1.9, 0.22, 13, 1.4, 1.62, 0, WHITE);
    for (const s of [-1, 1]) {
      box(1.9, 0.24, 1.1, 1.4, 1.62, s * 6.2, GREEN);
      box(2.3, 0.72, 0.72, 1.9, 1.3, s * 3.3, NAVY, 0.3);
      const prop = new THREE.Group();
      prop.position.set(3.2, 1.3, s * 3.3);
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.06, 1.9, 0.16), black, prop).rotation.x = (i * Math.PI) / 3;
      const blur = add(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false }), prop);
      blur.rotation.y = Math.PI / 2;
      this.group.add(prop);
      this.props.push(prop);
    }
    box(1.3, 0.16, 5, -6.8, 1.15, 0, WHITE);
    const fin = new THREE.Shape([[0, 0], [-1.9, 0], [-2.2, 2.2], [-1.2, 2.2]].map(([x, y]) => new THREE.Vector2(x, y)));
    const finMesh = add(new THREE.ExtrudeGeometry(fin, { depth: 0.16, bevelEnabled: false }), paint(GREEN));
    finMesh.position.set(-5.4, 0.95, -0.08);
    const finLine = add(new THREE.ExtrudeGeometry(fin, { depth: 0.16, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 }), line);
    finLine.position.copy(finMesh.position);

    this.group.visible = false;
    scene.add(this.group);
  }

  spin(angle: number) { for (const p of this.props) p.rotation.x = angle; }
}

function nameTexture() {
  return canvasTex(1160, 232, (c) => {
    c.font = `italic 900 128px 'Arial Black', Impact, 'DejaVu Sans', sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#1d2c4f'; c.fillText('DUBAI AIRLINES', 580, 122, 1120);
  });
}

/** A missile, 1.2 m long, nose towards +Z. */
export function createMissile(scene: THREE.Scene): THREE.Group {
  const group = new THREE.Group(), line = new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide, fog: false });
  const add = (g: THREE.BufferGeometry, hull: THREE.BufferGeometry, color: number, z: number) => {
    for (const [geo, m] of [[g, toon(color, { fog: false })], [hull, line]] as const) {
      const mesh = new THREE.Mesh(geo.rotateX(Math.PI / 2), m);
      mesh.position.z = z;
      group.add(mesh);
    }
  };
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.75, 14), new THREE.CylinderGeometry(0.165, 0.165, 0.8, 14), WHITE, 0);
  add(new THREE.ConeGeometry(0.13, 0.34, 14), new THREE.ConeGeometry(0.17, 0.44, 14), 0xd3202c, 0.54);
  for (const [w, h] of [[0.52, 0.04], [0.04, 0.52]]) add(new THREE.BoxGeometry(w, 0.26, h), new THREE.BoxGeometry(w + 0.06, 0.32, h + 0.06), 0xd3202c, -0.3);
  group.visible = false;
  scene.add(group);
  return group;
}
