// Small shared pieces of the paper-doll rig: vectors, the solved skeleton, colours, outline.

export type V = { x: number; y: number };
export const v = (x: number, y: number): V => ({ x, y });
export const add = (a: V, b: V): V => v(a.x + b.x, a.y + b.y);
export const mul = (a: V, s: number): V => v(a.x * s, a.y * s);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpV = (a: V, b: V, t: number) => v(lerp(a.x, b.x, t), lerp(a.y, b.y, t));

/** Where every joint is on the canvas, for one pose. */
export interface Joints {
  hip: V; chest: V; shoulder: V; head: V; headAngle: number;
  elbowF: V; handF: V; elbowB: V; handB: V;
  kneeF: V; footF: V; kneeB: V; footB: V;
}

/** Lighter (f > 1) or darker (f < 1). */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

export const OUTLINE = '#0b0b12';
export const OUTLINE_W = 5;
