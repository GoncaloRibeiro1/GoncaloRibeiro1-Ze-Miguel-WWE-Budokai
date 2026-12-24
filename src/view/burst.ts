/** The explosion behind "VS": spikes of uneven length, in three layers. */
const spikes = (scale: number) => Array.from({ length: 36 }, (_, i) => {
  const r = (i % 2 ? 52 : 84 + ((i * 37) % 5) * 4) * scale, a = (i / 36) * Math.PI * 2;
  return `${(Math.cos(a) * r * 1.35).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
}).join(' ');
export const BURST = `<svg viewBox="-140 -105 280 210" aria-hidden="true">
  <polygon points="${spikes(1)}" fill="#f0701a" stroke="#8a2c06" stroke-width="3"/>
  <polygon points="${spikes(0.84)}" fill="#ffc02e"/><polygon points="${spikes(0.62)}" fill="#fff6b8"/></svg>`;
