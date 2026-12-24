import * as THREE from 'three';
import { RING } from '../../data/config';
import type { ArenaDef } from '../../data/arenas';
import type { EventBus } from '../../core/EventBus';
import type { MatchEvent } from '../../model/events';
import { canvasTex, toon } from '../toon';
import type { ArenaView } from './ArenaView';
import { CraterMarks } from './CraterMarks';
import { CROWD_ROWS, crowdTexture, demonTexture, emblemTexture, grassTexture, pathTexture, signTexture, skyTexture, thatchTexture, tilesTexture } from './tournamentArt';

// ============================================================
//  The martial arts tournament, by day: a tiled platform with no
//  ropes, grass all round it, the temple at the back (-Z) and
//  stands full of people on the other three sides.
//  Everything painted is in tournamentArt.ts.
// ============================================================

const WALL = 20;         // the low wall round the grass (the camera stays inside it: ArenaDef.cameraRadius)
const STAND_DEPTH = 10;  // the stands, from the wall back…
const STAND_TOP = 8;     // …and how high they get
const TIERS = 11;
const PERSON = 1.25;     // how much of each person shows, metres
const CROWD_WIDTH = 25;  // metres one copy of the crowd picture covers
const CHEER_TIME = 3;    // seconds the crowd jumps higher after a ring out or a KO

const CREAM = 0xf3dfc4, BRICK = 0xb8402e, GREEN = 0x3f8f3a;

export class TournamentArenaView implements ArenaView {
  private group = new THREE.Group();
  private marks: CraterMarks;
  private crowd: THREE.Mesh[] = [];
  private t = 0;
  private cheerT = 0;

  constructor(scene: THREE.Scene, events: EventBus<MatchEvent>, def: ArenaDef) {
    scene.background = new THREE.Color(0x8fd0f5);
    scene.fog = new THREE.Fog(0xbfe4f7, 45, 130);
    scene.add(this.group);
    this.marks = new CraterMarks(this.group, events, def.half);
    events.on('ringOut', () => { this.cheerT = CHEER_TIME; });
    events.on('hit', (e) => { if (e.kind === 'ko') this.cheerT = CHEER_TIME; });

    this.sky();
    this.ground(def.half);
    this.platform(def.half);
    this.stands();
    this.temple();
    this.garden();

    scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb58a, 1.35));
    const sun = new THREE.DirectionalLight(0xfff2d8, 1.7);
    sun.position.set(7, 14, 8);
    scene.add(sun);
  }

  reset() { this.marks.reset(); this.cheerT = 0; }

  update(dt: number) {
    this.t += dt;
    this.cheerT = Math.max(0, this.cheerT - dt);
    const wild = this.cheerT > 0;
    this.crowd.forEach((c, i) => { c.position.y = Math.abs(Math.sin(this.t * (wild ? 11 : 6) + i)) * (wild ? 0.28 : 0.06); });
  }

  // ---------------- building blocks ----------------

  private add(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }

  private box(w: number, h: number, d: number, color: number, x: number, y: number, z: number) {
    return this.add(new THREE.BoxGeometry(w, h, d), toon(color), x, y, z);
  }

  /** Flat on the ground. */
  private floor(w: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
    const mesh = this.add(new THREE.PlaneGeometry(w, d), m, x, y, z);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  /** A thatched roof: four slopes up to a ridge. (x, y, z) = middle of its bottom. */
  private roof(w: number, d: number, h: number, ridge: number, x: number, y: number, z: number) {
    const W = w / 2, D = d / 2, R = ridge / 2;
    const a = [-W, 0, D], b = [W, 0, D], c = [W, 0, -D], e = [-W, 0, -D], l = [-R, h, 0], r = [R, h, 0];
    const pos: number[] = [], uv: number[] = [];
    const tri = (...ps: [number[], number, number][]) => { for (const [p, u, v] of ps) { pos.push(...p); uv.push(u, v); } };
    const slope = (p: number[], q: number[], s: number[], t: number[], n: number) => {
      tri([p, 0, 0], [q, n, 0], [s, n * 0.8, 1]); tri([p, 0, 0], [s, n * 0.8, 1], [t, n * 0.2, 1]);
    };
    slope(a, b, r, l, w / 5); slope(c, e, l, r, w / 5);
    tri([b, 0, 0], [c, d / 5, 0], [r, d / 10, 1]); tri([e, 0, 0], [a, d / 5, 0], [l, d / 10, 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.add(g, toon(0xffffff, { map: thatchTexture() }), x, y, z);
    this.box(w, 0.22, d, 0x6d4a22, x, y - 0.1, z); // the thick edge of the thatch
    this.add(new THREE.CylinderGeometry(0.2, 0.2, ridge + 0.5, 8).rotateZ(Math.PI / 2), toon(0x8a6430), x, y + h, z);
  }

  // ---------------- the place ----------------

  private sky() {
    const dome = this.add(new THREE.SphereGeometry(120, 32, 16), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -1;
  }

  private ground(H: number) {
    const grass = grassTexture();
    grass.repeat.set(26, 26);
    this.floor(160, 160, toon(0xffffff, { map: grass }), 0, 0, 0);
    // stone path from the temple door to the steps
    const path = pathTexture(), length = WALL - H - 1.2;
    path.repeat.set(1, length / 3);
    this.floor(3, length, toon(0xffffff, { map: path }), 0, 0.012, -(H + 1.2 + length / 2));
    for (let i = 0; i < 4; i++) this.box(2.6, 0.2 * (4 - i), 0.3, 0xb9bcc4, 0, 0.1 * (4 - i), -(H + 0.15 + i * 0.3));
    for (const s of [-1, 1]) this.box(0.3, 0.95, 1.3, 0x9ea3ae, s * 1.45, 0.475, -(H + 0.65));
  }

  private platform(H: number) {
    const side = toon(0x2f62b8), top = toon(0xffffff, { map: tilesTexture() });
    this.add(new THREE.BoxGeometry(H * 2, RING.matY, H * 2), [side, side, top, side, side, side], 0, RING.matY / 2, 0);
    for (const s of [-1, 1]) { // the red rim just under the edge, and a stone foot
      this.box(H * 2 + 0.08, 0.12, 0.04, 0xc93a2c, 0, RING.matY - 0.058, s * (H + 0.02));
      this.box(0.04, 0.12, H * 2 + 0.08, 0xc93a2c, s * (H + 0.02), RING.matY - 0.058, 0);
      this.box(H * 2 + 0.3, 0.16, 0.15, 0xb9bcc4, 0, 0.08, s * (H + 0.075));
      this.box(0.15, 0.16, H * 2 + 0.3, 0xb9bcc4, s * (H + 0.075), 0.08, 0);
    }
  }

  /** Crowds on +Z, +X and -X, behind a low red wall. */
  private stands() {
    const people = crowdTexture(), back = WALL + STAND_DEPTH, frame = toon(CREAM), panel = toon(BRICK);
    for (const turn of [0, 1, -1]) {
      const side = new THREE.Group();
      side.rotation.y = turn * Math.PI / 2;
      this.group.add(side);
      const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
        const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); side.add(mesh); return mesh;
      };
      // steps, each with a row of people standing on it. Wider towards the back, so the corners meet
      const pos: number[] = [], uv: number[] = [], index: number[] = [];
      for (let k = 0; k < TIERS; k++) {
        const z = WALL + 0.5 + (k * STAND_DEPTH) / TIERS, y = 0.75 + (k * (STAND_TOP - 0.75)) / TIERS, n = k * 4;
        const row = (k * 3 + turn + CROWD_ROWS) % CROWD_ROWS, u = z / CROWD_WIDTH, shift = k * 0.37;
        pos.push(-z, y, z, z, y, z, z, y + PERSON, z, -z, y + PERSON, z);
        uv.push(shift - u, row / CROWD_ROWS, shift + u, row / CROWD_ROWS, shift + u, (row + 1) / CROWD_ROWS, shift - u, (row + 1) / CROWD_ROWS);
        index.push(n, n + 2, n + 1, n, n + 3, n + 2);
      }
      const rows = new THREE.BufferGeometry();
      rows.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      rows.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      rows.setIndex(index);
      const crowd = new THREE.Mesh(rows, new THREE.MeshBasicMaterial({ map: people, alphaTest: 0.5, side: THREE.DoubleSide }));
      side.add(crowd);
      this.crowd.push(crowd);
      const behind = new THREE.BufferGeometry(); // what shows between them
      behind.setAttribute('position', new THREE.Float32BufferAttribute([-WALL, 0.3, WALL + 0.6, WALL, 0.3, WALL + 0.6, back, STAND_TOP, back + 0.2, -back, STAND_TOP, back + 0.2], 3));
      behind.setIndex([0, 2, 1, 0, 3, 2]);
      put(behind, new THREE.MeshBasicMaterial({ color: 0x4b3b4a, side: THREE.DoubleSide }), 0, 0, 0);
      // wall in front of them
      put(new THREE.BoxGeometry(WALL * 2, 1.3, 0.3), panel, 0, 0.65, WALL);
      put(new THREE.BoxGeometry(WALL * 2, 0.16, 0.44), frame, 0, 1.34, WALL);
      put(new THREE.BoxGeometry(WALL * 2, 0.16, 0.4), frame, 0, 0.08, WALL);
      for (let i = 0; i <= 16; i++) put(new THREE.BoxGeometry(0.2, 1.3, 0.4), frame, -WALL + (i * WALL) / 8, 0.65, WALL);
      // and one behind, with a green top
      put(new THREE.BoxGeometry(back * 2, 2, 0.5), frame, 0, STAND_TOP + 0.4, back);
      put(new THREE.BoxGeometry(back * 2 + 0.4, 0.4, 0.9), toon(GREEN), 0, STAND_TOP + 1.5, back);
    }
    // the open ends of the side stands, next to the temple
    for (const s of [-1, 1]) {
      const end = new THREE.Shape([new THREE.Vector2(WALL, 0), new THREE.Vector2(back, 0), new THREE.Vector2(back, STAND_TOP + 1.4), new THREE.Vector2(WALL, 1.3)]);
      const wall = this.add(new THREE.ShapeGeometry(end), toon(CREAM, { side: THREE.DoubleSide }), 0, 0, -WALL);
      wall.scale.x = s;
    }
  }

  private temple() {
    const Z = -WALL - 6.5, white = 0xf4efe6, blue = 0x4a62a8;
    // main hall
    this.box(24, 4.4, 7, white, 0, 2.2, Z);
    this.box(24.1, 0.35, 7.1, blue, 0, 4.1, Z);
    this.box(24.1, 0.5, 7.1, 0x8a7fb8, 0, 0.25, Z);
    for (const x of [-10, -7.4, -4.8, 4.8, 7.4, 10]) {
      this.box(1.9, 1.1, 0.1, blue, x, 2.6, Z + 3.53);
      this.box(1.6, 0.8, 0.12, 0x27305e, x, 2.6, Z + 3.55);
    }
    this.roof(28, 10.5, 4.2, 17, 0, 4.7, Z);
    // the tower on top
    this.box(6.5, 3.6, 4.5, white, 0, 8.6, Z - 0.6);
    this.box(6.6, 0.3, 4.6, blue, 0, 10, Z - 0.6);
    this.roof(10, 7.5, 2.8, 3.5, 0, 10.4, Z - 0.6);
    // porch, door and the big sign
    this.box(5.6, 4.6, 1.4, CREAM, 0, 2.3, Z + 3.9);
    this.add(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshBasicMaterial({ map: emblemTexture(), transparent: true, alphaTest: 0.4 }), 0, 1.8, Z + 4.62);
    const sign = this.add(new THREE.BoxGeometry(10.4, 2, 0.35), [toon(BRICK), toon(BRICK), toon(BRICK), toon(BRICK), new THREE.MeshBasicMaterial({ map: signTexture() }), toon(BRICK)], 0, 5.7, Z + 5);
    sign.rotation.x = 0.1;
    const demon = new THREE.MeshBasicMaterial({ map: demonTexture(), transparent: true, alphaTest: 0.4 }); // all three share it
    this.add(new THREE.PlaneGeometry(4, 2.9), demon, 0, 8.8, Z + 1.72); // on the tower

    // the wall between the grass and the temple, with its broken gate and two stone demons
    for (const s of [-1, 1]) {
      this.box(WALL - 3, 1.9, 0.5, BRICK, s * (WALL + 3) / 2, 0.95, -WALL);
      this.box(WALL - 3, 0.28, 0.75, CREAM, s * (WALL + 3) / 2, 2.02, -WALL);
      for (let x = 7.5; x < WALL; x += 3) this.box(0.45, 2.1, 0.7, CREAM, s * x, 1.05, -WALL);
      for (const [i, h] of [4.4, 3.5, 2.7].entries()) {
        this.box(0.68, h, 1, i === 1 ? BRICK : CREAM, s * (2.4 + i * 0.7), h / 2, -WALL);
        this.box(0.8, 0.22, 1.08, CREAM, s * (2.4 + i * 0.7), h * 0.62, -WALL);
      }
      this.add(new THREE.PlaneGeometry(3.6, 2.6), demon, s * 6.1, 1.35, -WALL + 0.56);
    }
  }

  /** Trees, bushes, parasols and the long feathers behind the temple. */
  private garden() {
    const leaf = [toon(0x2f7a35), toon(0x3f9440), toon(0x57a94a)], ball = new THREE.IcosahedronGeometry(1, 1);
    const bush = (x: number, z: number, r: number, i: number) => {
      const b = this.add(ball, leaf[i % 3], x, r * 0.55, z);
      b.scale.set(r * 1.25, r, r); b.rotation.y = i * 1.7;
    };
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) bush(s * (4.6 + i * 1.45), -WALL - 2.6 - (i % 2) * 0.5, 1.5 + ((i * 7) % 5) * 0.18, i);

    const trunk = toon(0x9a7442), frond = toon(0x3c8f3c, { side: THREE.DoubleSide });
    const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.quadraticCurveTo(1.6, 1, 3.2, -0.9); blade.quadraticCurveTo(1.4, 0.2, 0, -0.25);
    const bladeG = new THREE.ShapeGeometry(blade);
    for (const [x, z, h] of [[-17, -25.5, 9], [16.5, -24.5, 10], [-21, -29.5, 11], [21.5, -30.5, 9.5]]) {
      const t = this.add(new THREE.CylinderGeometry(0.2, 0.34, h, 7), trunk, x, h / 2, z);
      t.rotation.z = (x > 0 ? -1 : 1) * 0.04;
      for (let i = 0; i < 9; i++) this.add(bladeG, frond, x, h, z).rotation.y = (i / 9) * Math.PI * 2;
    }

    // feathers: long curved ribbons, pink and yellow
    for (const s of [-1, 1]) for (const [i, color] of [0xe0527a, 0xf2c94a].entries()) {
      const f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(0.6, 7, 5.6, 11.5); f.quadraticCurveTo(2.6, 6.5, 1.3, 0);
      const m = this.add(new THREE.ShapeGeometry(f), toon(color, { side: THREE.DoubleSide }), s * (12.5 + i * 1.7), 3, -WALL - 2.4 - i * 0.4);
      m.scale.x = s;
    }

    // parasols in the corners, over the officials
    const cloth = [toon(0x2f6fc0), toon(0xf4f1ea), toon(0xc93a2c)];
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -0.94], [1, -0.94]].map(([a, b]) => [a * (WALL - 1.7), b * (WALL - 1.7)])) {
      this.add(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 6), toon(0xd8d2c4), x, 1.35, z);
      for (let i = 0; i < 12; i++) this.add(new THREE.ConeGeometry(1.5, 0.8, 3, 1, true, (i / 12) * Math.PI * 2, Math.PI / 6), cloth[i % 3], x, 2.8, z);
    }
  }
}
