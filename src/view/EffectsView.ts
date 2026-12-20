import * as THREE from 'three';

// ============================================================
//  Visual effects: hit sparks, shockwave rings, dust and the
//  shared textures (aura, shadow, glow). Additive sprites.
//  Ki blast sprites are in KiBlastView.ts.
// ============================================================

function tex(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const TEX = {
  glow: tex(128, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }),
  star: tex(128, (c, s) => {
    c.translate(s / 2, s / 2);
    const N = 10;
    c.beginPath();
    for (let i = 0; i < N * 2; i++) {
      const r = i % 2 === 0 ? s * 0.48 * (0.7 + Math.random() * 0.3) : s * 0.12;
      const a = (i / (N * 2)) * Math.PI * 2;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    const g = c.createRadialGradient(0, 0, 0, 0, 0, s / 2);
    g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fill();
  }),
  ring: tex(128, (c, s) => {
    c.beginPath(); c.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
    c.lineWidth = s * 0.06; c.strokeStyle = '#fff'; c.stroke();
  }),
  dust: tex(64, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(230,225,215,0.9)'); g.addColorStop(1, 'rgba(230,225,215,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }),
  aura: tex(128, (c, s) => {
    // flame-ish vertical aura
    const g = c.createRadialGradient(s / 2, s * 0.6, s * 0.05, s / 2, s * 0.55, s * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      const x = s * (0.2 + Math.random() * 0.6);
      c.moveTo(x - 6, s * 0.75); c.quadraticCurveTo(x + 4, s * 0.3, x + (Math.random() - 0.5) * 20, s * 0.02);
      c.quadraticCurveTo(x + 8, s * 0.35, x + 6, s * 0.75);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill();
    }
  }),
  shadow: tex(64, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.7, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }),
};

interface Particle {
  sprite: THREE.Sprite; life: number; max: number;
  s0: number; s1: number; vel: THREE.Vector3; spin: number; fade: number;
}

export class EffectsView {
  parts: Particle[] = [];
  constructor(private scene: THREE.Scene) {}

  add(map: THREE.Texture, pos: THREE.Vector3, color: THREE.ColorRepresentation, s0: number, s1: number,
    life: number, additive = true, vel = new THREE.Vector3(), spin = 0) {
    const m = new THREE.SpriteMaterial({
      map, color, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const s = new THREE.Sprite(m);
    s.position.copy(pos);
    s.scale.setScalar(s0);
    s.material.rotation = Math.random() * Math.PI;
    s.renderOrder = 10;
    this.scene.add(s);
    this.parts.push({ sprite: s, life, max: life, s0, s1, vel, spin, fade: 1 });
  }

  spark(pos: THREE.Vector3, color: THREE.ColorRepresentation, size: number) {
    this.add(TEX.star, pos, color, size * 0.6, size * 1.6, 0.18, true, new THREE.Vector3(), 4);
    this.add(TEX.glow, pos, color, size * 1.2, size * 2.2, 0.16);
    this.add(TEX.star, pos, 0xffffff, size * 0.3, size * 0.9, 0.12);
  }
  shock(pos: THREE.Vector3, color: THREE.ColorRepresentation, size: number) {
    this.add(TEX.ring, pos, color, size * 0.3, size * 3, 0.3);
  }
  dust(pos: THREE.Vector3, n = 6, spread = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * 1.8 * spread, 0.4 + Math.random() * 0.6, Math.sin(a) * 1.8 * spread);
      const p = pos.clone(); p.y += 0.15;
      this.add(TEX.dust, p, 0xffffff, 0.35, 1.2 * spread, 0.45 + Math.random() * 0.2, false, v);
    }
  }

  update(dt: number) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      const k = 1 - p.life / p.max;
      p.sprite.scale.setScalar(p.s0 + (p.s1 - p.s0) * (1 - (1 - k) * (1 - k)));
      p.sprite.material.opacity = Math.max(0, 1 - k * k);
      p.sprite.material.rotation += p.spin * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.exp(-4 * dt));
      if (p.life <= 0) {
        this.scene.remove(p.sprite);
        p.sprite.material.dispose();
        this.parts.splice(i, 1);
      }
    }
  }
}
