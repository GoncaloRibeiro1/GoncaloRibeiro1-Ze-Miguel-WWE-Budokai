import * as THREE from 'three';
import { canvasTex, toon } from '../toon';

/** Heights above the floor, and distances from the spot under the ring's near side (where the opponent stands), in metres. */
export const RIM = { y: 3, x: 0.3, r: 0.32 };
export const BALL_R = 0.19;
const BOARD = { x: 0.74, y: 3.48, w: 1.7, h: 1.1 };
const NET_H = 0.5;

const INK = 0x0b0b12;
const line = () => new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/** The ball: orange, with its black seams. */
export function createBall(scene: THREE.Scene): THREE.Mesh {
  const map = canvasTex(512, 256, (c) => {
    c.fillStyle = '#f07a1e'; c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#1a0f0a'; c.lineWidth = 9;
    const stroke = (draw: () => void) => { c.beginPath(); draw(); c.stroke(); };
    stroke(() => { c.moveTo(0, 128); c.lineTo(512, 128); });
    for (const x of [0, 256, 512]) stroke(() => { c.moveTo(x, 0); c.lineTo(x, 256); });
    for (const x of [128, 384]) stroke(() => c.ellipse(x, 128, 62, 84, 0, 0, Math.PI * 2)); // the curved ones
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), toon(0xffffff, { map }));
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(BALL_R + 0.028, 24, 16), line()));
  ball.visible = false;
  scene.add(ball);
  return ball;
}

/** A street hoop. Its origin is the floor under the opponent; the pole stands `behind` metres further along +X, the ring reaches back over them. */
export class Hoop {
  readonly group = new THREE.Group();
  private readonly top = new THREE.Group(); // what rattles
  private readonly net: THREE.Mesh;

  constructor(scene: THREE.Scene, behind: number) {
    const add = (g: THREE.BufferGeometry, hull: THREE.BufferGeometry | null, color: number, x: number, y: number, parent: THREE.Object3D = this.top) => {
      const m = new THREE.Mesh(g, toon(color));
      m.position.set(x, y, 0);
      if (hull) m.add(new THREE.Mesh(hull, line()));
      parent.add(m);
      return m;
    };
    const box = (w: number, h: number, d: number, color: number, x: number, y: number, parent?: THREE.Object3D) =>
      add(new THREE.BoxGeometry(w, h, d), new THREE.BoxGeometry(w + 0.07, h + 0.07, d + 0.07), color, x, y, parent);

    box(0.8, 0.26, 1.1, 0x2b3350, behind, 0.13, this.group);
    add(new THREE.CylinderGeometry(0.09, 0.09, BOARD.y, 14), new THREE.CylinderGeometry(0.125, 0.125, BOARD.y, 14), 0x4a5578, behind, BOARD.y / 2);
    const arm = behind - BOARD.x;
    box(arm, 0.12, 0.14, 0x4a5578, BOARD.x + arm / 2, BOARD.y);

    // the board: white, with the red square over the ring
    box(0.08, BOARD.h, BOARD.w, 0xf6f7fb, BOARD.x, BOARD.y);
    const face = canvasTex(512, 332, (c) => {
      c.fillStyle = '#f6f7fb'; c.fillRect(0, 0, 512, 332);
      c.strokeStyle = '#e0382c';
      c.lineWidth = 20; c.strokeRect(14, 14, 484, 304);
      c.lineWidth = 16; c.strokeRect(166, 128, 180, 136);
    });
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), new THREE.MeshBasicMaterial({ map: face }));
      f.position.set(BOARD.x + s * 0.046, BOARD.y, 0);
      f.rotation.y = (s * Math.PI) / 2;
      this.top.add(f);
    }

    // the ring and its net
    const ringX = RIM.x;
    for (const [tube, m] of [[0.032, toon(0xff5a1f)], [0.055, line()]] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(RIM.r, tube, 10, 32), m);
      ring.position.set(ringX, RIM.y, 0);
      ring.rotation.x = Math.PI / 2;
      this.top.add(ring);
    }
    const gap = BOARD.x - RIM.x - RIM.r;
    box(gap, 0.06, 0.2, 0xff5a1f, BOARD.x - gap / 2, RIM.y);
    const mesh = canvasTex(512, 128, (c) => {
      for (const [width, color] of [[13, '#0b0b12'], [7, '#ffffff']] as const) {
        c.lineWidth = width; c.strokeStyle = color;
        for (let i = -2; i < 14; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(i * 42.67, 0); c.lineTo(i * 42.67 + s * 85.33, 128); c.stroke(); }
      }
    });
    this.net = new THREE.Mesh(new THREE.CylinderGeometry(RIM.r, RIM.r * 0.62, NET_H, 24, 1, true).translate(0, -NET_H / 2, 0),
      new THREE.MeshBasicMaterial({ map: mesh, alphaTest: 0.4, side: THREE.DoubleSide }));
    this.net.position.set(ringX, RIM.y, 0);
    this.top.add(this.net);

    this.group.add(this.top);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** `dir`: from the opponent to the pole. `up`: metres above its place. `bend`: radians it leans over towards them. `swish`: 0..1, the ball going through the net. */
  place(at: THREE.Vector3, dir: THREE.Vector3, up: number, bend: number, swish: number) {
    this.group.visible = true;
    this.group.position.copy(at); this.group.position.y += up;
    this.group.rotation.y = Math.atan2(-dir.z, dir.x);
    this.top.rotation.z = bend;
    this.net.scale.set(1 + swish * 0.18, 1 + swish * 0.45, 1 + swish * 0.18);
  }
}
