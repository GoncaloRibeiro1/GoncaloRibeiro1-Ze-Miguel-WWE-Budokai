import type { Look } from '../data/characters';
import { faceImage } from './faces';
import { RIG_GROUND, RIG_SIZE } from './rig';
import { OUTLINE, shade, v, type V } from './rigMath';

// ============================================================
//  Someone walking away from the camera: the clothed body seen
//  from behind, on the same square canvas as view/rig.ts and just
//  as tall. Needs a head picture from behind (look.face.back).
// ============================================================

const HIP = 84, SHOULDER = 142, FACE_H = 58; // above the floor; the head as high as the rig's

/** `stride`: -1..1, which leg is in front (0 = standing). `prop`: something in the right hand, drawn on top.
 *  `carrying`: both hands are in front of them, busy with something. */
export function drawFromBehind(c: CanvasRenderingContext2D, L: Look, stride: number, prop?: (c: CanvasRenderingContext2D, hand: V) => void, carrying = false) {
  const o = L.outfit, b = L.bulk, coat = o?.jacket ?? L.top, wide = 13 + 11 * b, waist = 9 + 10 * b, s = c.canvas.width / RIG_SIZE, k = s * (L.height ?? 1);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.width);
  c.setTransform(k, 0, 0, k, 128 * s, RIG_GROUND * s);
  c.lineJoin = c.lineCap = 'round';
  const line = (w: number, color: string, ...p: V[]) => {
    for (const [width, col] of [[w + 5, OUTLINE], [w, color]] as const) { c.lineWidth = width; c.strokeStyle = col; c.beginPath(); for (const q of p) c.lineTo(q.x, q.y); c.stroke(); }
  };
  const bob = Math.abs(stride) * 2.5;
  c.translate(0, bob);

  for (const side of [-1, 1]) { // the leg that's behind shows the sole of its shoe
    const back = Math.max(0, -stride * side), x = side * waist * 0.52, foot = v(x * 1.08, -10 - back * 22 - bob);
    c.fillStyle = shade(L.boots, back > 0.3 ? 0.7 : 1); c.strokeStyle = OUTLINE; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(foot.x, foot.y + 4, 9 * b, 6 + back * 7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    line(15 * b, shade(L.pants, side * stride < -0.1 ? 0.84 : 1), v(x, -HIP), v(x * 1.06, -HIP * 0.52 - back * 6), v(foot.x, foot.y - 5));
  }
  const hands = [-1, 1].map((side) => {
    const swing = stride * side, sh = v(side * wide * 0.92, -SHOULDER + 9), el = v(side * (wide + 5), -SHOULDER + 38), ha = carrying ? v(side * wide * 0.6, -SHOULDER + 44) : v(side * (wide + 3 - Math.abs(swing) * 5), -SHOULDER + 66 - Math.abs(swing) * 9);
    c.beginPath(); c.arc(ha.x, ha.y + 2, 6.5, 0, Math.PI * 2); c.fillStyle = L.skin; c.fill(); c.strokeStyle = OUTLINE; c.lineWidth = 2.5; c.stroke();
    line(12.5 * Math.min(1.15, b), coat, sh, el, ha);
    return ha;
  });

  const y = -SHOULDER, torso = new Path2D();
  torso.moveTo(-9, y - 5); torso.quadraticCurveTo(-wide * 0.95, y - 1, -wide, y + 13);
  torso.quadraticCurveTo(-wide * 0.92, y + 36, -waist, -HIP + 7); torso.lineTo(waist, -HIP + 7);
  torso.quadraticCurveTo(wide * 0.92, y + 36, wide, y + 13); torso.quadraticCurveTo(wide * 0.95, y - 1, 9, y - 5); torso.closePath();
  c.lineWidth = 5; c.strokeStyle = OUTLINE; c.stroke(torso); c.fillStyle = coat; c.fill(torso);
  c.save(); c.clip(torso);
  c.lineWidth = 2; c.strokeStyle = shade(coat, 0.72);
  c.beginPath(); // sleeves, and the seam down the back
  for (const side of [-1, 1]) { c.moveTo(side * wide * 0.72, y + 10); c.quadraticCurveTo(side * wide * 0.8, y + 32, side * wide * 0.7, y + 50); }
  c.moveTo(0, y + 8); c.lineTo(0, -HIP + 8); c.stroke();
  c.lineWidth = 8; c.strokeStyle = o?.jacketTrim ?? o?.trim ?? shade(coat, 0.8);
  c.beginPath(); c.moveTo(-waist - 4, -HIP + 7); c.lineTo(waist + 4, -HIP + 7); c.stroke();
  c.restore();

  const img = faceImage(L.face?.back);
  if (img) { const h = FACE_H * (L.face!.size ?? 1), w = (h * img.width) / img.height; c.drawImage(img, -w / 2, y + 7 - h, w, h); }
  prop?.(c, hands[1]);
  c.setTransform(1, 0, 0, 1, 0, 0);
}
