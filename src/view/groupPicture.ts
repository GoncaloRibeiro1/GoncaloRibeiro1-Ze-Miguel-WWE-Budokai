import { ROSTER } from '../data/characters';
import { drawFighter, POSES, type Pose } from './rig';

// ============================================================
//  The picture on the right of the main menu.
//  The family drawing is public/menu/family.webp (full-quality
//  original: art/family.png, not part of the site). It is
//  used by itself; if it is missing, our own fighters pose there.
// ============================================================

const PICTURE = `${import.meta.env.BASE_URL}menu/family.webp`;

export function groupPicture(): HTMLElement {
  const box = document.createElement('div');
  box.className = 'group';
  const img = new Image();
  img.alt = '';
  img.onerror = () => img.replaceWith(placeholder());
  img.src = PICTURE;
  box.append(img);
  return box;
}

/** Who stands where: x / y of the feet and size, in a 1000 × 1000 picture. Back row first. */
const CAST: { who: number; pose: Pose; x: number; y: number; size: number; facing: number }[] = [
  { who: 1, pose: POSES.victory, x: 690, y: 960, size: 1000, facing: -1 },
  { who: 0, pose: POSES.idle, x: 330, y: 995, size: 900, facing: 1 },
];

function placeholder() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1000;
  const c = cv.getContext('2d')!;
  for (const m of CAST) {
    const one = document.createElement('canvas'); // drawFighter clears its canvas, so one each
    one.width = one.height = m.size;
    const o = one.getContext('2d')!;
    o.scale(m.size / 256, m.size / 256);
    drawFighter(o, m.pose, ROSTER[m.who].look, 1);
    c.save();
    c.translate(m.x, m.y - m.size * 0.96);
    c.scale(m.facing, 1); // mirrored here: drawFighter's own flip assumes a 256 px canvas
    c.drawImage(one, -m.size / 2, 0);
    c.restore();
  }
  return cv;
}
