import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from '../toon';
import { drawLogo, RAIL, RED, RED_TOP } from './barScene';
import { drawBottle, drawCup, drawShot, type Drink } from './drinks';

export const BAR_TOP = 1.02; // metres above the mat
const LONG = 1.9, DEEP = 0.44, ITEMS = 0.62; // metres; ITEMS = side of the board the glasses are drawn on

function box(w: number, h: number, d: number, color: THREE.ColorRepresentation) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.02), toon(color));
  m.add(new THREE.Mesh(new RoundedBoxGeometry(w + 0.035, h + 0.035, d + 0.035, 2, 0.02), new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide })));
  return m;
}

/** The bar with both of them at it, seen from its end: a real 3D model, plus beer crates for whoever is too short. */
export class Bar {
  private group = new THREE.Group();
  private crates: THREE.Mesh[];
  private items: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private ctx: CanvasRenderingContext2D;
  private shown = '';

  constructor(scene: THREE.Scene) {
    const add = (m: THREE.Mesh, y: number, x = 0) => { m.position.set(x, y, 0); this.group.add(m); };
    add(box(DEEP - 0.08, BAR_TOP - 0.05, LONG - 0.08, RED), (BAR_TOP - 0.05) / 2);
    add(box(DEEP, 0.07, LONG, RED_TOP), BAR_TOP - 0.035);
    for (const x of [-1, 1]) add(box(0.03, 0.03, LONG - 0.1, RAIL), 0.17, x * (DEEP / 2));
    const sign = document.createElement('canvas');
    sign.width = sign.height = 256;
    const sc = sign.getContext('2d')!;
    sc.translate(128, 128); drawLogo(sc, 124);
    const logo = new THREE.CanvasTexture(sign); logo.colorSpace = THREE.SRGBColorSpace;
    const end = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: logo, transparent: true })); // on the end we see
    end.position.set(0, 0.84, LONG / 2 - 0.01);
    this.group.add(end);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 384;
    this.ctx = cv.getContext('2d')!;
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.PlaneGeometry(ITEMS, ITEMS); g.translate(0, ITEMS / 2, 0);
    this.items = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.1 }));
    this.items.position.set(0, BAR_TOP, 0.35);
    this.group.add(this.items);
    this.crates = [0, 1].map(() => box(0.62, 1, 0.5, '#c8202c'));
    this.group.visible = false;
    for (const c of this.crates) { c.visible = false; scene.add(c); }
    scene.add(this.group);
  }

  hide() { this.group.visible = false; for (const c of this.crates) c.visible = false; }

  /** `side`: towards the camera. `feet`: where each of them stands; higher than the mat means on a crate. `cups`: the cups are still on the bar (else the empty shots are). */
  show(at: THREE.Vector3, side: THREE.Vector3, feet: THREE.Vector3[], cups: boolean, drinks: [Drink, Drink]) {
    this.group.visible = true;
    this.group.position.copy(at);
    this.group.rotation.y = Math.atan2(side.x, side.z);
    feet.forEach((f, i) => {
      const h = f.y - at.y, c = this.crates[i];
      c.visible = h > 0.02;
      if (!c.visible) return;
      c.scale.y = h; c.position.copy(f).setY(at.y + h / 2);
      c.rotation.y = this.group.rotation.y;
    });
    const now = `${cups}${drinks}`;
    if (now === this.shown) return;
    this.shown = now;
    const { ctx } = this;
    const put = (x: number, y: number, k: number, draw: () => void) => { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); draw(); ctx.restore(); };
    ctx.clearRect(0, 0, 384, 384);
    put(150, 366, 1.45, () => drawBottle(ctx, drinks[0]));
    put(234, 366, 1.45, () => drawBottle(ctx, drinks[1]));
    for (const x of [124, 260]) put(x, 380, cups ? 2 : 2.2, () => (cups ? drawCup(ctx, 1, drinks[1]) : drawShot(ctx, 0, drinks[0])));
    this.items.material.map!.needsUpdate = true;
  }
}
