import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ============================================================
//  Things the town has many of, each as a single geometry with its
//  colours in the vertices, to be drawn as instances.
// ============================================================

export type Part = readonly [THREE.BufferGeometry, THREE.ColorRepresentation];

/** Several shapes in one. */
export function merged(parts: readonly Part[]) {
  return mergeGeometries(parts.map(([g, color]) => {
    const flat = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), n = flat.attributes.position.count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    flat.deleteAttribute('uv');
    return flat;
  }));
}

export const box = (w: number, h: number, d: number, x: number, bottom: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, bottom + h / 2, z);
const ball = (r: number, x: number, y: number, z: number) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z);

/** One of the other cars, nose towards +x: what gets its own colour, and the rest. */
export function trafficCar() {
  const side = (pts: [number, number][], w: number) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2);
  const L = 2.1, W = 1.86, belt = 0.92, top = 1.56, wheels: Part[] = [];
  for (const x of [-1.3, 1.32]) for (const z of [-1, 1]) {
    wheels.push([new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14).rotateX(Math.PI / 2).translate(x, 0.36, z * (W / 2 - 0.09)), '#15161a']);
    wheels.push([new THREE.CylinderGeometry(0.2, 0.2, 0.25, 8).rotateX(Math.PI / 2).translate(x, 0.36, z * (W / 2 - 0.085)), '#b9c0c8']);
  }
  const lights: Part[] = [-1, 1].flatMap((z): Part[] => [[box(0.06, 0.16, 0.4, L, 0.6, z * 0.62), '#f7f9ff'], [box(0.06, 0.26, 0.28, -L, 0.68, z * 0.7), '#c81f24']]);
  return {
    paint: merged([
      [side([[-L, 0.3], [-L, 0.8], [-L + 0.1, belt], [L * 0.46, belt], [L * 0.9, 0.78], [L, 0.6], [L, 0.3]], W), '#ffffff'],
      [side([[-L + 0.3, top - 0.04], [-L + 0.38, top + 0.03], [0.1, top + 0.03], [0.22, top - 0.04]], W - 0.24), '#ffffff'],
      ...[-1.12, -0.2].map((x): Part => [box(0.1, top - belt, W - 0.27, x, belt, 0), '#ffffff']),
    ]),
    rest: merged([
      [side([[-L + 0.12, belt], [-L + 0.34, top], [0.16, top], [L * 0.44, belt]], W - 0.3), '#36485a'],
      ...wheels, ...lights,
      [box(0.05, 0.13, 0.5, -L - 0.01, 0.5, 0), '#f3f4f8'], [box(0.05, 0.13, 0.5, L + 0.01, 0.42, 0), '#f3f4f8'],
      [box(L * 1.9, 0.01, W * 0.98, 0, 0.015, 0), '#3c3e42'], // its shadow
    ]),
  };
}

/** A round tree, about 6 m high, and its trunk. */
export const treeTop = () => merged([[ball(1.7, 0, 4.3, 0), '#ffffff'], [ball(1.3, 1.1, 3.6, 0.4), '#e2ecd8'], [ball(1.25, -1, 3.7, 0.6), '#d3e2c6'], [ball(1.2, 0.1, 3.5, -1.1), '#c4d8b4'], [ball(1.15, 0.3, 5.3, 0.1), '#f6ffe8']]);
export const treeTrunk = () => merged([[new THREE.CylinderGeometry(0.14, 0.24, 3.2, 7).translate(0, 1.6, 0), '#6b4e36']]);

/** A tall lamp with an arm to each side. */
export const lamp = () => merged([
  [new THREE.CylinderGeometry(0.07, 0.12, 8.6, 8).translate(0, 4.3, 0), '#6d757b'],
  [box(0.09, 0.09, 4.4, 0, 8.4, 0), '#6d757b'], ...[-1, 1].map((k): Part => [box(0.26, 0.14, 0.9, 0, 8.3, k * 2.2), '#dfe5ea']),
]);
/** Roadworks, 2 m of them, along z. */
export const fence = () => merged([
  [box(0.09, 0.3, 2, 0, 0.75, 0), '#e8402c'], ...[-0.66, 0, 0.66].map((z): Part => [box(0.11, 0.3, 0.3, 0, 0.75, z), '#ffffff']),
  [box(0.07, 0.2, 2, 0, 0.3, 0), '#e8402c'], ...[-0.85, 0.85].map((z): Part => [box(0.5, 0.08, 0.1, 0, 0, z), '#8b9096']), ...[-0.85, 0.85].map((z): Part => [box(0.08, 1.1, 0.08, 0, 0, z), '#8b9096']),
]);
