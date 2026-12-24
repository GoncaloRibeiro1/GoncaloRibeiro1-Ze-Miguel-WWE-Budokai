// Drawings of the things a player can hold: side choice (SidesView) and tournaments.

export type DeviceKind = 'keyboard' | 'pad';
export const DEVICE_NAMES: Record<DeviceKind, string> = { keyboard: 'Keyboard', pad: 'Controller' };

/** One row of `n` keys. */
const keys = (n: number, x: number, y: number) => Array.from({ length: n }, (_, i) =>
  `<rect x="${x + i * 15}" y="${y}" width="12" height="12" rx="2.5"/>`).join('');

/** Both fill with currentColor, which is the colour of the side they are on. */
export const DEVICE_ICONS: Record<DeviceKind, string> = {
  keyboard: `<svg viewBox="0 0 180 100" aria-hidden="true">
    <rect x="6" y="14" width="168" height="74" rx="10" fill="currentColor" stroke="#0c0f1e" stroke-width="5"/>
    <g fill="#fff" stroke="#0c0f1e" stroke-width="1.5">${keys(10, 16, 23)}${keys(9, 23, 38)}${keys(10, 16, 53)}
      <rect x="16" y="68" width="24" height="12" rx="2.5"/><rect x="45" y="68" width="88" height="12" rx="2.5"/><rect x="138" y="68" width="25" height="12" rx="2.5"/></g></svg>`,
  pad: `<svg viewBox="0 0 180 100" aria-hidden="true">
    <path d="M46 12 C58 8 68 10 74 15 H106 C112 10 122 8 134 12 C154 18 166 50 169 76 C171 94 152 98 143 84 L130 65 H50 L37 84 C28 98 9 94 11 76 C14 50 26 18 46 12 Z"
      fill="currentColor" stroke="#0c0f1e" stroke-width="5" stroke-linejoin="round"/>
    <path d="M44 23 h9 v8 h8 v9 h-8 v8 h-9 v-8 h-8 v-9 h8 Z" fill="#fff" stroke="#0c0f1e" stroke-width="2"/>
    <g fill="#fff" stroke="#0c0f1e" stroke-width="2"><circle cx="131" cy="25" r="5.5"/><circle cx="131" cy="46" r="5.5"/><circle cx="120.5" cy="35.5" r="5.5"/><circle cx="141.5" cy="35.5" r="5.5"/>
      <rect x="77" y="24" width="26" height="15" rx="3"/></g>
    <g fill="#23284a" stroke="#0c0f1e" stroke-width="2"><circle cx="71" cy="55" r="10"/><circle cx="109" cy="55" r="10"/></g></svg>`,
};
