import * as THREE from 'three';
import { toon } from '../toon';

const FADE_RATE = 14;

/** A wall or a piece of furniture. It has materials of its own, so it can fade out when it's in the camera's way. */
export class FadingPiece {
  readonly group = new THREE.Group();
  private readonly box = new THREE.Box3();
  private readonly mats = new Map<string, THREE.Material>();
  private readonly clear = new Map<THREE.Material, number>(); // the glass ones, and how solid they look
  private opacity = 1;

  /** `faded`: how much of it is left when it's in the way. */
  constructor(private readonly faded: number) {}

  /** One of its materials, the same one for the same colour and texture. `flat`: not shaded. */
  mat(color: THREE.ColorRepresentation, map: THREE.Texture | null = null, flat = false) {
    const key = `${color}|${map?.uuid}|${flat}`;
    let m = this.mats.get(key);
    if (!m) {
      m = flat ? new THREE.MeshBasicMaterial({ color, map }) : toon(color, map ? { map } : {});
      if (this.opacity < 1) { m.opacity = this.opacity; m.transparent = true; m.depthWrite = false; } // something added while it's faded
      this.mats.set(key, m);
    }
    return m;
  }

  /** See-through even when nothing makes it fade. `opacity`: how solid it looks. */
  glass(color: THREE.ColorRepresentation, opacity: number) {
    const key = `glass|${color}|${opacity}`;
    let m = this.mats.get(key);
    if (!m) {
      m = toon(color, { transparent: true, opacity, depthWrite: false });
      this.clear.set(m, opacity);
      this.mats.set(key, m);
    }
    return m;
  }

  add(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }

  /** A box, given its middle (x, z) and its bottom. */
  block(w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, bottom: number, z: number) {
    return this.add(new THREE.BoxGeometry(w, h, d), this.mat(color), x, bottom + h / 2, z);
  }

  /** Something built elsewhere, with its own materials: it fades like the rest. */
  adopt(o: THREE.Object3D) {
    this.group.add(o);
    o.traverse((part) => {
      for (const m of [(part as THREE.Mesh).material ?? []].flat()) {
        if (m.transparent) this.clear.set(m, m.opacity);
        this.mats.set(m.uuid, m);
      }
    });
  }

  /** Once it is built and in place. */
  measure() { this.group.updateWorldMatrix(true, true); this.box.setFromObject(this.group); }

  /** `targets`: must be in full view. `around`: only what is well in front of these fades. */
  update(dt: number, eye: THREE.Vector3, targets: readonly THREE.Vector3[], around: readonly THREE.Vector3[]) {
    const inTheWay = targets.some((t) => crosses(eye, t, this.box, 0.97)) || around.some((t) => crosses(eye, t, this.box, 0.75));
    const want = inTheWay ? this.faded : 1;
    if (this.opacity === want) return;
    let o = this.opacity + (want - this.opacity) * (1 - Math.exp(-FADE_RATE * dt));
    if (Math.abs(o - want) < 0.01) o = want;
    const turned = (o < 1) !== (this.opacity < 1);
    this.opacity = o;
    this.group.visible = o > 0;
    for (const m of this.mats.values()) {
      const glass = this.clear.get(m);
      m.opacity = o * (glass ?? 1);
      if (turned && glass === undefined) { m.transparent = o < 1; m.depthWrite = o === 1; m.needsUpdate = true; }
    }
  }
}

/** Does the line of sight from `a` to `b` go through `box` in the first `part` of the way? */
function crosses(a: THREE.Vector3, b: THREE.Vector3, box: THREE.Box3, part: number) {
  let enter = 0, leave = part;
  for (const k of ['x', 'y', 'z'] as const) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (a[k] < box.min[k] || a[k] > box.max[k]) return false; continue; }
    const t1 = (box.min[k] - a[k]) / d, t2 = (box.max[k] - a[k]) / d;
    enter = Math.max(enter, Math.min(t1, t2)); leave = Math.min(leave, Math.max(t1, t2));
    if (enter > leave) return false;
  }
  return true;
}
