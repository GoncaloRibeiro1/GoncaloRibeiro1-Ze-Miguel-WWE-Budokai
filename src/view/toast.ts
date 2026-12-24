const SHOW_MS = 2200;
let timer = 0;

/** A small notice in the corner ("Game saved"), over whatever is on screen. */
export function toast(text: string) {
  const el = document.getElementById('toast')!;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove('show'), SHOW_MS);
}
