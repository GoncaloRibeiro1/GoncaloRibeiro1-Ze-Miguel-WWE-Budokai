import * as THREE from 'three';
import { RING } from '../../data/config';
import type { ArenaDef } from '../../data/arenas';
import { GAME_TITLE } from '../../data/game';
import type { EventBus } from '../../core/EventBus';
import type { MatchEvent } from '../../model/events';
import { canvasTex, toon } from '../toon';
import type { ArenaView } from './ArenaView';
import { CraterMarks } from './CraterMarks';

// ============================================================
//  The wrestling arena: a real 3D ring (so depth and perspective are real),
//  ropes that wobble when someone is thrown into them, a crowd,
//  an entrance stage and spotlights.
// ============================================================

/** One side of ropes (3 ropes). Wobbles like a spring when hit. */
class RopeSide {
  meshes: THREE.Mesh[] = [];
  base: Float32Array[] = [];
  amp = 0; vel = 0; center = 0; // center: -1..1 along the side
  constructor(public normal: THREE.Vector3, public along: THREE.Vector3, parent: THREE.Object3D, private origin: THREE.Vector3, private half: number) {
    const len = half * 2 + 0.3;
    for (const [i, h] of RING.ropeHeights.entries()) {
      const g = new THREE.CylinderGeometry(0.035, 0.035, len, 8, 24, true);
      g.rotateZ(Math.PI / 2); // lie along X
      const m = new THREE.Mesh(g, toon(i === 1 ? 0xd42a3a : 0xf2f2f2));
      m.position.copy(origin).add(new THREE.Vector3(0, RING.matY + h, 0));
      m.rotation.y = Math.atan2(-along.z, along.x);
      parent.add(m);
      this.meshes.push(m);
      this.base.push(Float32Array.from(g.attributes.position.array));
    }
  }
  hit(alongPos: number, strength: number) {
    this.center = THREE.MathUtils.clamp(alongPos / this.half, -0.8, 0.8);
    this.vel += strength;
  }
  /** Out of the picture when a cutscene films from down here, through them. */
  see(eye: THREE.Vector3, filming: boolean) {
    const through = filming && eye.y < RING.matY + 2.2 && eye.dot(this.normal) > this.origin.dot(this.normal) - 1.2;
    for (const m of this.meshes) m.visible = !through;
  }
  update(dt: number) {
    // damped spring
    const k = 160, c = 9;
    this.vel += (-k * this.amp - c * this.vel) * dt;
    this.amp += this.vel * dt;
    const len = this.half * 2 + 0.3;
    for (const [i, m] of this.meshes.entries()) {
      const pos = m.geometry.attributes.position as THREE.BufferAttribute;
      const base = this.base[i];
      for (let v = 0; v < pos.count; v++) {
        const x = base[v * 3];
        const u = x / (len / 2); // -1..1
        // bump shape centred on the impact point, zero at the posts
        const ends = Math.max(0, 1 - u * u);
        const bump = Math.exp(-((u - this.center) ** 2) * 3) * ends;
        // local -Z after rotation points outward-ish; we push along local z
        pos.setZ(v, base[v * 3 + 2] + this.amp * bump * (1 - i * 0.12));
      }
      pos.needsUpdate = true;
    }
  }
}

export class RingArenaView implements ArenaView {
  group = new THREE.Group();
  ropes: RopeSide[] = [];
  crowd: THREE.Mesh[] = [];
  spot: THREE.Mesh[] = [];
  screenMat!: THREE.MeshBasicMaterial;
  t = 0;
  private marks: CraterMarks;

  constructor(scene: THREE.Scene, events: EventBus<MatchEvent>, def: ArenaDef) {
    scene.background = new THREE.Color(0x07080d);
    scene.fog = new THREE.Fog(0x07080d, 20, 48);
    this.marks = new CraterMarks(this.group, events, def.half + 0.28);
    events.on('arenaBlast', () => { for (const side of this.ropes) side.hit(0, 9); });
    events.on('missileHit', () => { for (const side of this.ropes) side.hit(0, 3.5); });
    events.on('rope', (e) => this.ropeImpact(e.fighter.pos.x, e.fighter.pos.z, Math.min(9, e.speed * 1.1)));
    scene.add(this.group);
    const H = def.half, MY = RING.matY;
    const title = `${GAME_TITLE.big} ${GAME_TITLE.small}`;

    // --- floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), toon(0x1a1c26));
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);
    const mats = new THREE.Mesh(new THREE.PlaneGeometry(H * 2 + 6, H * 2 + 6), toon(0x2b2f45));
    mats.rotation.x = -Math.PI / 2; mats.position.y = 0.01;
    this.group.add(mats);

    // --- ring apron (the skirt)
    const skirt = canvasTex(1024, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#1c2a7a'); g.addColorStop(1, '#0b1033');
      c.fillStyle = g; c.fillRect(0, 0, 1024, 128);
      c.font = 'italic 900 64px "Arial Black", Impact, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 8; c.strokeStyle = '#000'; c.strokeText(title, 512, 66, 960);
      c.fillStyle = '#ffd23a'; c.fillText(title, 512, 66, 960);
    });
    const apronSide = new THREE.MeshBasicMaterial({ map: skirt });
    const apronTop = toon(0xdfe3ee);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(H * 2 + 0.6, MY, H * 2 + 0.6),
      [apronSide, apronSide, apronTop, apronTop, apronSide, apronSide]);
    apron.position.y = MY / 2;
    this.group.add(apron);

    // --- mat with centre logo
    const matTex = canvasTex(1024, 1024, (c) => {
      c.fillStyle = '#c9cfdc'; c.fillRect(0, 0, 1024, 1024);
      // subtle canvas texture
      for (let i = 0; i < 3000; i++) {
        c.fillStyle = `rgba(0,0,30,${Math.random() * 0.04})`;
        c.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
      }
      c.translate(512, 512);
      c.beginPath(); c.arc(0, 0, 260, 0, Math.PI * 2);
      c.fillStyle = 'rgba(40,60,170,0.18)'; c.fill();
      c.lineWidth = 14; c.strokeStyle = 'rgba(40,60,170,0.35)'; c.stroke();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(30,40,120,0.45)';
      const line = (text: string, size: number, y: number, max: number) => {
        c.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`;
        c.fillText(text, 0, y, max);
      };
      line(GAME_TITLE.big, 104, -45, 470);
      line(GAME_TITLE.small, 60, 60, 420);
    });
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(H * 2 + 0.6, H * 2 + 0.6), toon(0xffffff, { map: matTex }));
    mat.rotation.x = -Math.PI / 2; mat.position.y = MY + 0.002;
    this.group.add(mat);

    // --- posts + turnbuckles
    const postMat = toon(0x9aa0b4);
    const corners: [number, number, number][] = [[-1, -1, 0xd42a3a], [1, 1, 0x2a5bd4], [1, -1, 0xeeeeee], [-1, 1, 0xeeeeee]];
    for (const [sx, sz, col] of corners) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.65, 10), postMat);
      post.position.set(sx * (H + 0.05), MY + 0.8, sz * (H + 0.05));
      this.group.add(post);
      for (const h of RING.ropeHeights) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.26), toon(col));
        pad.position.set(sx * (H - 0.05), MY + h, sz * (H - 0.05));
        pad.rotation.y = Math.PI / 4;
        this.group.add(pad);
      }
    }

    // --- ropes (4 sides). normal = outward direction
    const sides: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
      [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -H)],
      [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, H)],
      [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-H, 0, 0)],
      [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(H, 0, 0)],
    ];
    for (const [n, a, o] of sides) this.ropes.push(new RopeSide(n, a, this.group, o, H));

    // --- steel steps at two corners
    for (const [sx, sz] of [[-1, -1], [1, 1]]) {
      for (let i = 0; i < 3; i++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32 * (i + 1), 0.45), toon(0x5d6375));
        st.position.set(sx * (H + 1.2 + (2 - i) * 0.45), 0.16 * (i + 1), sz * (H + 0.9));
        st.rotation.y = 0;
        this.group.add(st);
      }
    }

    // --- barricade
    const barMat = toon(0x22263a);
    const B = H + 4;
    for (const [x, z, w, d] of [[0, -B, B * 2, 0.3], [0, B, B * 2, 0.3], [-B, 0, 0.3, B * 2], [B, 0, 0.3, B * 2]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), barMat);
      bar.position.set(x, 0.55, z);
      this.group.add(bar);
    }

    // --- crowd (tiered stands with a painted crowd texture)
    const crowdTex = canvasTex(1024, 256, (c) => {
      c.fillStyle = '#0d0f1a'; c.fillRect(0, 0, 1024, 256);
      const cols = ['#c8484a', '#e5c04a', '#4a7ad8', '#e8e8e8', '#4ac07a', '#d87a3a', '#9a5ad8', '#2a2a2a', '#f08ab0'];
      for (let row = 0; row < 6; row++) {
        for (let i = 0; i < 46; i++) {
          const x = i * 22.5 + (row % 2) * 11 + Math.random() * 6;
          const y = 26 + row * 40 + Math.random() * 6;
          c.fillStyle = cols[(Math.random() * cols.length) | 0];
          c.beginPath(); c.ellipse(x, y + 20, 10, 14, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = ['#f1c39a', '#c98a5e', '#8a5a3a', '#e0b090'][(Math.random() * 4) | 0];
          c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
          if (Math.random() < 0.12) { c.fillStyle = '#fff'; c.fillRect(x - 10, y - 30, 20, 13); } // signs
        }
      }
    });
    crowdTex.wrapS = THREE.RepeatWrapping;
    const R = 15;
    for (let s = 0; s < 4; s++) {
      if (s === 0) continue; // entrance side has the stage
      const tex = crowdTex.clone(); tex.needsUpdate = true; tex.repeat.set(3, 1);
      const stand = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.2, 9), new THREE.MeshBasicMaterial({ map: tex, color: 0x8890b0 }));
      const ang = (s * Math.PI) / 2;
      stand.position.set(Math.sin(ang) * R, 4.2, -Math.cos(ang) * R);
      stand.rotation.y = -ang;
      stand.rotateX(-0.55);
      stand.position.y += 0;
      stand.translateZ(0);
      this.group.add(stand);
      this.crowd.push(stand);
    }

    // --- entrance stage + big screen (on the -Z side)
    const stage = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 4), toon(0x14172a));
    stage.position.set(0, 0.6, -R - 1);
    this.group.add(stage);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, R - H - 2), toon(0x2b2f45));
    ramp.position.set(0, 0.5, -(H + 1 + (R - H - 2) / 2));
    this.group.add(ramp);
    const screenTex = canvasTex(1024, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 1024, 512);
      g.addColorStop(0, '#2a1a8a'); g.addColorStop(0.5, '#ff4a1a'); g.addColorStop(1, '#ffd23a');
      c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
      c.font = 'italic 900 120px "Arial Black", Impact, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 14; c.strokeStyle = '#000';
      c.strokeText('FIGHT!', 512, 256); c.fillStyle = '#fff'; c.fillText('FIGHT!', 512, 256);
    });
    this.screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), this.screenMat);
    screen.position.set(0, 5.5, -R - 2.6);
    this.group.add(screen);
    // light truss
    const truss = new THREE.Mesh(new THREE.BoxGeometry(H * 2 + 2, 0.25, H * 2 + 2), toon(0x2a2e40));
    truss.position.y = 9;
    this.group.add(truss);

    // --- visible spotlight cones (additive)
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xbfd4ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide,
    });
    for (const [x, z] of [[-3, -3], [3, 3], [3, -3], [-3, 3]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 8, 24, 1, true), coneMat);
      cone.position.set(x * 0.6, 5, z * 0.6);
      this.group.add(cone);
      this.spot.push(cone);
    }

    // --- lights
    scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x20182a, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(3, 12, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x6f86ff, 0.8);
    rim.position.set(-6, 6, -8);
    scene.add(rim);
  }

  /** New round, new mat. */
  reset() { this.marks.reset(); }

  /** a fighter hit the ropes: side index 0..3, position along that side */
  private ropeImpact(x: number, z: number, strength: number) {
    const idx = Math.abs(z) > Math.abs(x) ? (z < 0 ? 0 : 1) : (x < 0 ? 2 : 3);
    const side = this.ropes[idx];
    const alongPos = idx < 2 ? x : z;
    // push outward: local +z of rope mesh maps to ... sign chosen per side
    const sign = idx === 0 ? -1 : idx === 1 ? 1 : idx === 2 ? 1 : -1;
    side.hit(alongPos, strength * sign);
  }

  update(dt: number, eye: THREE.Vector3, _subjects: readonly THREE.Vector3[], focus?: THREE.Vector3) {
    this.t += dt;
    for (const r of this.ropes) { r.update(dt); r.see(eye, !!focus); }
    // crowd bounce
    this.crowd.forEach((c, i) => { c.position.y = 4.2 + Math.abs(Math.sin(this.t * 7 + i)) * 0.06; });
    // spotlight shimmer
    this.spot.forEach((s, i) => {
      (s.material as THREE.MeshBasicMaterial).opacity = 0.04 + Math.sin(this.t * 1.3 + i) * 0.012;
    });
  }
}
