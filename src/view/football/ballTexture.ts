import { canvasTex } from '../toon';

/** A football: white with black patches. */
export function ballTexture() {
  return canvasTex(256, 128, (c) => {
    c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#17181d';
    const patch = (x: number, y: number, r: number, wide: number) => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; c.lineTo(x + Math.cos(a) * r * wide, y + Math.sin(a) * r); } c.closePath(); c.fill(); };
    for (let i = 0; i < 5; i++) { patch(i * 51.2 + 12, 44, 13, 1.1); patch(i * 51.2 + 38, 84, 13, 1.1); }
    c.fillRect(0, 0, 256, 9); c.fillRect(0, 119, 256, 9); // the poles
  });
}
