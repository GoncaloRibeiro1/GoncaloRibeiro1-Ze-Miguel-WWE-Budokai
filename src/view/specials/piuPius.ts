// ============================================================
//  The "piu-pius": good morning / good night pictures.
//  Every picture dropped in src/assets/piu-pius/ joins in by
//  itself. Loaded the first time Nandão enters a fight.
// ============================================================

const urls = Object.values(import.meta.glob<string>('../../assets/piu-pius/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }));
const loaded: HTMLImageElement[] = [];
let started = false;
let bag: HTMLImageElement[] = [];

export function loadPiuPius() {
  if (started) return;
  started = true;
  for (const url of urls) {
    const img = new Image();
    img.src = url;
    img.decode().then(() => loaded.push(img), () => console.warn(`piu-piu not loaded: ${url}`));
  }
}

/** A random picture; none repeats until all have been seen. */
export function nextPiuPiu(): HTMLImageElement | undefined {
  if (!bag.length) bag = [...loaded];
  return bag.splice(Math.floor(Math.random() * bag.length), 1)[0];
}
