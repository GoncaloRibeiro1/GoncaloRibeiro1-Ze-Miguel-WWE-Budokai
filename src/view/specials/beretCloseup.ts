import type { Look } from '../../data/characters';
import { drawBeretFront } from './beret';
import { drawFrontBody, flatHand, HEAD, mix, NECK, palm, type Ctx, type P } from './frontBody';

// ============================================================
//  Maurício's cutscene: out of the jacket comes the beret, on it
//  goes, and a salute. Only the moves; the body is frontBody.ts.
// ============================================================

const VIEW = { x: -22, y: -8, size: 244 };        // the viewBox of mauricio-front.svg
const K = HEAD / VIEW.size;
const BRIM = NECK - HEAD + (60 - VIEW.y) * K;     // the beret's lower edge when it's on
const HELD = 272, HIGH = -42;                     // how far below / above that he holds it

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };

/** `t` seconds into the cutscene; the beret is on at `hatTime`. */
export function drawBeretScene(ctx: Ctx, L: Look, t: number, hatTime: number) {
  const k = t / hatTime;                          // the way up, however long it takes
  const reach = ease(k / 0.18), out = k > 0.22, grab = ease((k - 0.2) / 0.16);
  const up = ease((k - 0.42) / 0.32), on = clamp((k - 0.84) / 0.16) ** 2;
  const after = t - hatTime;
  const tug = after > 0 ? Math.sin(clamp(after / 0.35) * Math.PI) : 0; // pulled down straight
  const salute = ease((after - 0.4) / 0.16);
  const dy = HELD + (HIGH - HELD) * up + (0 - HIGH) * on * (up >= 1 ? 1 : 0) + tug * 4;

  const HANG: P = [126, -214], POCKET: P = [-26, -330];
  const hand = (side: number): P => {
    const brim: P = [84 - up * 8, BRIM + dy + 8];
    let at: P = side < 0 ? mix(HANG, POCKET, reach) : HANG;
    at = mix(at, brim, grab);
    const free = ease((after - 0.35) / 0.2);
    return mix(at, side < 0 ? [82, BRIM + 26] : HANG, side < 0 ? salute : free);
  };
  const hat = () => {
    if (!out) return;
    ctx.save();
    ctx.translate(-HEAD / 2, NECK - HEAD + dy); ctx.scale(K, K); ctx.translate(-VIEW.x, -VIEW.y);
    ctx.translate(100, 60); ctx.rotate((1 - on) * 0.07 - tug * 0.07); ctx.translate(-100, -60);
    const pop = 0.5 + 0.5 * ease((k - 0.22) / 0.1); // unfolds out of the jacket
    ctx.translate(100, 40); ctx.scale(pop, pop); ctx.translate(-100, -40);
    drawBeretFront(ctx);
    ctx.restore();
  };
  // held low, it is in front of the arms and chest; from the head up, behind the raised forearms
  const low = up < 0.35;
  const arms = drawFrontBody(ctx, L, { hands: [hand(-1), hand(1)], nod: (1 - up) * grab * 9, bend: tug * 8 }, low ? undefined : hat);
  if (low) hat();
  for (const { side, ha } of arms) {
    if (side < 0 && salute > 0.5) flatHand(ctx, L.skin, ha, side, -0.75);
    else {
      const holding = side < 0 ? Math.max(reach * 0.4, grab) : grab * (1 - ease((after - 0.35) / 0.2));
      palm(ctx, L.skin, ha, side, 1, holding);
    }
  }
}
