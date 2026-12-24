import * as THREE from 'three';
import { RING } from '../data/config';

const SIZE = 5.2, PX = 1024; // the drawing: metres, pixels

/** A hole smashed in the mat, cracks running out of it and a few raised pieces. Nothing is drawn past ±edge. Stays until removed. */
export function createCrater(at: THREE.Vector3, edge: number, toon: (color: number) => THREE.Material): THREE.Group {
  const cv = document.createElement('canvas');
  cv.width = cv.height = PX;
  const c = cv.getContext('2d')!, m = PX / SIZE;
  c.translate(PX / 2, PX / 2);
  c.beginPath(); c.rect((-edge - at.x) * m, (-edge - at.z) * m, edge * 2 * m, edge * 2 * m); c.clip();
  c.lineCap = c.lineJoin = 'round';

  const crack = (x: number, y: number, angle: number, length: number, width: number) => {
    const steps = Math.ceil(length / 26);
    for (let i = 0; i < steps; i++) {
      angle += (Math.random() - 0.5) * 0.9;
      const nx = x + Math.cos(angle) * 26, ny = y + Math.sin(angle) * 26, w = width * (1 - i / steps) + 1.2;
      c.lineWidth = w; c.strokeStyle = 'rgba(255,255,255,0.55)'; // a lit edge gives it depth
      c.beginPath(); c.moveTo(x + 2.5, y + 2.5); c.lineTo(nx + 2.5, ny + 2.5); c.stroke();
      c.strokeStyle = '#1a1721';
      c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
      if (width > 5 && Math.random() < 0.3) crack(nx, ny, angle + (Math.random() < 0.5 ? -0.9 : 0.9), length * 0.4, width * 0.5);
      x = nx; y = ny;
    }
  };
  const arms = 13;
  for (let i = 0; i < arms; i++) {
    const a = ((i + Math.random() * 0.6) / arms) * Math.PI * 2;
    crack(Math.cos(a) * 0.5 * m, Math.sin(a) * 0.5 * m, a, (0.9 + Math.random() * 0.9) * m, 11);
  }
  c.beginPath();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, r = (0.6 + Math.random() * 0.2) * m;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 0.8 * m);
  g.addColorStop(0, '#08070b'); g.addColorStop(0.75, '#1a1721'); g.addColorStop(1, '#4a4038');
  c.fillStyle = g; c.fill(); c.lineWidth = 5; c.strokeStyle = '#0b0b12'; c.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const group = new THREE.Group();
  group.position.set(at.x, RING.matY, at.z);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  decal.rotation.x = -Math.PI / 2; decal.position.y = 0.007;
  group.add(decal);

  for (let i = 0; i < 9; i++) {
    const a = ((i + Math.random() * 0.5) / 9) * Math.PI * 2, r = 0.8 + Math.random() * 0.15;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.max(Math.abs(at.x + x), Math.abs(at.z + z)) > edge - 0.28) continue;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.24 + Math.random() * 0.16, 0.05, 0.26), toon(0xd6dbe8));
    slab.position.set(x, 0.06, z);
    slab.rotation.set(0, -a, 0); slab.rotateZ(-0.35 - Math.random() * 0.3); // the inner edge pushed up
    group.add(slab);
  }
  return group;
}

export function disposeCrater(group: THREE.Group) {
  group.removeFromParent();
  group.traverse((o) => {
    const { geometry, material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    geometry?.dispose();
    if (o !== group && o.renderOrder === 0 && material?.transparent) material.map?.dispose(); // not the shared toon gradient
    material?.dispose();
  });
}
