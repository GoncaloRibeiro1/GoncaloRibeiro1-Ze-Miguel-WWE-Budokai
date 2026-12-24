import { ROSTER } from '../data/characters';

// ============================================================
//  Head pictures (public/faces/, named in a character's look.face).
//  All loaded before the first screen, because portraits are drawn
//  only once. A missing file is no problem: the rig draws its own
//  head instead.
// ============================================================

const images = new Map<string, HTMLImageElement>();

/** Resolves when every picture has loaded or failed; never rejects. */
export async function preloadFaces() {
  const looks = ROSTER.flatMap((c) => [c.look, ...(c.versions ?? []).map((v) => v.look)]);
  const files = new Set(looks.flatMap((l) => [l?.face?.side, l?.face?.front]).filter((f) => f !== undefined));
  await Promise.all([...files].map(async (file) => {
    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}faces/${file}`;
    try { await img.decode(); images.set(file, img); } catch { console.warn(`face picture not loaded: ${file}`); }
  }));
}

export const faceImage = (file?: string) => (file ? images.get(file) : undefined);
