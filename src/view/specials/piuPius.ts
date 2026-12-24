// ============================================================
//  The "piu-pius": good morning / good night pictures.
//  Every picture dropped in src/assets/piu-pius/ joins in by
//  itself. Loaded in the background when the game opens, so they
//  are there even if the server stops later; whatever failed is
//  tried again each time Nandão enters a fight.
// ============================================================

const urls = Object.values(import.meta.glob<string>('../../assets/piu-pius/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }));
const loaded: HTMLImageElement[] = [];
const asked = new Set<string>(); // loaded, or on their way
let bag: HTMLImageElement[] = [];

export function loadPiuPius() {
  for (const url of urls) {
    if (asked.has(url)) continue;
    asked.add(url);
    const img = new Image();
    img.src = url;
    img.decode().then(() => loaded.push(img), () => { asked.delete(url); console.warn(`piu-piu not loaded: ${url}`); });
  }
}

/** A random picture; none repeats until all have been seen. */
export function nextPiuPiu(): HTMLImageElement | undefined {
  if (!bag.length) bag = [...loaded];
  return bag.splice(Math.floor(Math.random() * bag.length), 1)[0];
}
