import { ROSTER } from '../data/characters';

// ============================================================
//  Head pictures (public/faces/, named in a character's look.face).
//  All loaded before the first screen, because portraits are drawn
//  only once. A missing file is no problem: the rig draws its own
//  head instead.
// ============================================================

const images = new Map<string, HTMLImageElement | HTMLCanvasElement>();

/** Resolves when every picture has loaded or failed; never rejects. */
export async function preloadFaces() {
  const looks = ROSTER.flatMap((c) => [c.look, ...(c.versions ?? []).map((v) => v.look)]);
  const files = new Set(looks.flatMap((l) => [l?.face?.side, l?.face?.front, l?.face?.asleep, l?.face?.back]).filter((f) => f !== undefined));
  await Promise.all([...files].map(async (file) => {
    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}faces/${file}`;
    try { await img.decode(); images.set(file, img); } catch { console.warn(`face picture not loaded: ${file}`); }
  }));
}

export const faceImage = (file?: string) => (file ? images.get(file) : undefined);

/** The picture `file` with something drawn over it, kept under the name `as` (use that name in a look). */
export function dressFace(file: string, as: string, draw: (ctx: CanvasRenderingContext2D) => void) {
  const img = images.get(file);
  if (!img || images.has(as)) return;
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d')!;
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  draw(ctx);
  images.set(as, cv);
}
