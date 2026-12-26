import { BUTTONS, type Control, type DriveControl, type FightControl } from '../data/controls';
import type { DeviceKind } from './deviceIcons';

// ============================================================
//  The controller and the keyboard drawn big, to explain the
//  buttons: with what each one does written on them (Controls), or
//  with only some of them lit (story lessons). SVG, styles: .device-art
//  in style.css.
// ============================================================

/** One colour per action, the same on both devices. */
export const COLOURS: Record<Control, string> = {
  move: '#ffe14a', punch: '#ff8ad0', kick: '#5ff0b0', ki: '#ff7b7b', jump: '#8fb8ff',
  dash: '#ffb45e', block: '#7fe3ff', charge: '#cfa8ff', descend: '#c3cee0', transform: '#b6ff5c', pause: '#ffffff',
  gas: '#5ff0b0', brake: '#ff7b7b', steer: '#ffe14a', drift: '#ffb45e',
};

/** What a button does, and a detail about it. */
export type Labels = Partial<Record<FightControl, readonly [name: string, note?: string]>>;

export function drawDevice(kind: DeviceKind, labels: Labels): string { return kind === 'pad' ? pad(labels, null) : keyboard(labels, null); }
export function drawLit(kind: DeviceKind, lit: readonly Control[]): string { return kind === 'pad' ? pad({}, lit) : keyboard({}, lit); }

/** The pedals and the wheel, on the controller. */
const ON_PAD: Record<DriveControl, FightControl> = { gas: 'charge', brake: 'transform', steer: 'move', drift: 'dash' };

/** `lit` null = everything in its colour. `drives`: what this button does when driving, if that is what is being explained. */
const group = (control: FightControl, lit: readonly Control[] | null, inside: string, drives?: DriveControl) => {
  const shown = !lit || lit.includes(control) ? control : drives && lit.includes(drives) ? drives : null;
  return shown ? `<g class="${lit ? 'lit' : ''}" style="--c:${COLOURS[shown]}">${inside}</g>` : `<g class="dim">${inside}</g>`;
};
const onPad = (control: FightControl) => (Object.keys(ON_PAD) as DriveControl[]).find((d) => ON_PAD[d] === control);

// ---------------- controller ----------------

/** From the button (first point) to its label. */
const LEADS: Record<FightControl, { line: string; x: number; y: number; side: 'start' | 'end' | 'middle' }> = {
  transform: { line: 'M346 62 L320 40 H290', x: 282, y: 40, side: 'end' },
  descend: { line: 'M545 236 V270 L532 283 H528', x: 500, y: 290, side: 'middle' },
  block: { line: 'M340 92 H290', x: 282, y: 92, side: 'end' },
  move: { line: 'M352 166 H290 M427 220 L380 220 L326 166', x: 282, y: 166, side: 'end' },
  charge: { line: 'M654 62 L680 40 H710', x: 718, y: 40, side: 'start' },
  dash: { line: 'M660 92 H710', x: 718, y: 88, side: 'start' },
  kick: { line: 'M623 136 H710', x: 718, y: 136, side: 'start' },
  ki: { line: 'M653 166 L671 184 H710', x: 718, y: 184, side: 'start' },
  jump: { line: 'M617 208 L641 232 H710', x: 718, y: 232, side: 'start' },
  punch: { line: 'M586 179 V266 L600 280 H710', x: 718, y: 280, side: 'start' },
  pause: { line: 'M556 116 V60 L540 44', x: 500, y: 34, side: 'middle' },
};

function pad(labels: Labels, lit: readonly Control[] | null) {
  const shoulder = (control: FightControl, x: number, y: number, h: number, on = lit) =>
    group(control, on, `<rect class="cap" x="${x}" y="${y}" width="82" height="${h}" rx="9"/><text class="small" x="${x + 41}" y="${y + 13}">${BUTTONS.pad[control]}</text>`, onPad(control));
  const face = (control: FightControl, x: number, y: number, shape: string) =>
    group(control, lit, `<circle class="cap" cx="${x}" cy="${y}" r="15"/><path class="shape" transform="translate(${x} ${y})" d="${shape}"/>`);
  const stick = (x: number) => `<circle class="cap" cx="${x}" cy="214" r="28"/><circle class="top" cx="${x}" cy="214" r="18"/>`;
  const leads = (Object.entries(labels) as [FightControl, NonNullable<Labels[FightControl]>][]).map(([control, [name, note]]) => {
    const { line, x, y, side } = LEADS[control];
    return `<g style="--c:${COLOURS[control]}"><path class="lead under" d="${line}"/><path class="lead" d="${line}"/>
      <text class="label" x="${x}" y="${note ? y - 7 : y}" text-anchor="${side}">${name}</text>${note ? `<text class="note" x="${x}" y="${y + 14}" text-anchor="${side}">${note}</text>` : ''}</g>`;
  }).join('');
  return `<svg class="device-art pad" viewBox="${lit ? '280 36 440 296' : '0 14 1000 318'}" aria-hidden="true">
    ${shoulder('transform', 344, 50, 40, lit || labels.transform ? lit : [])}${shoulder('charge', 574, 50, 40)}${shoulder('block', 338, 80, 40)}${shoulder('dash', 580, 80, 40)}
    <path class="body" d="M386 103 C417 93 443 98 458 111 H542 C557 98 583 93 614 103 C666 119 698 202 705 270 C711 317 661 327 638 291 L604 246 H396 L362 291 C339 327 289 317 295 270 C302 202 334 119 386 103 Z"/>
    <rect class="touch" x="462" y="116" width="76" height="52" rx="7"/>
    <rect class="touch" x="440" y="116" width="9" height="20" rx="4"/>
    ${group('pause', lit, '<rect class="cap" x="551" y="116" width="10" height="20" rx="5"/>')}
    ${group('move', lit, `<path class="cap" d="M381 126 h22 v29 h29 v22 h-29 v29 h-22 v-29 h-29 v-22 h29 Z"/>${stick(455)}`, onPad('move'))}
    ${group('descend', lit, `${stick(545)}<text class="small" x="545" y="214">${BUTTONS.pad.descend}</text>`)}
    ${face('kick', 608, 136, 'M0 -8 L8 6 H-8 Z')}${face('ki', 638, 166, 'M7 0 A7 7 0 1 1 -7 0 A7 7 0 1 1 7 0')}
    ${face('jump', 608, 196, 'M-6 -6 L6 6 M6 -6 L-6 6')}${face('punch', 578, 166, 'M-6 -6 H6 V6 H-6 Z')}
    ${leads}</svg>`;
}

// ---------------- keyboard ----------------

const KEY = 62, PITCH = 66; // key size, and from one key to the next

interface Key { text: string; x: number; y: number; w?: number; control?: FightControl; drives?: DriveControl }
const PEDALS: Record<string, DriveControl> = { W: 'gas', S: 'brake', A: 'steer', D: 'steer' };
const row = (text: string, x: number, y: number, controls: Record<string, FightControl>): Key[] =>
  [...text].map((ch, i) => ({ text: ch, x: x + i * PITCH, y, control: controls[ch], drives: PEDALS[ch] }));
const KEYS: readonly Key[] = [
  { text: 'Esc', x: 14, y: 14, w: 84, control: 'pause' },
  ...row('QWERTYUIOP', 102, 14, { W: 'move', U: 'transform', I: 'block', O: 'charge' }),
  ...row('ASDFGHJKL', 118, 14 + PITCH, { A: 'move', S: 'move', D: 'move', J: 'punch', K: 'kick', L: 'ki' }),
  { text: 'Shift', x: 14, y: 14 + PITCH * 2, w: 130, control: 'dash' },
  ...row('ZXCVBNM', 148, 14 + PITCH * 2, { C: 'descend' }),
  { text: 'Shift', x: 610, y: 14 + PITCH * 2, w: 148, control: 'dash' },
  { text: 'Space', x: 214, y: 14 + PITCH * 3, w: 326, control: 'jump', drives: 'drift' },
  { text: '↑', x: 852, y: 14 + PITCH * 2, control: 'move' },
  ...['←', '↓', '→'].map((text, i): Key => ({ text, x: 786 + i * PITCH, y: 14 + PITCH * 3, control: 'move' })),
];

function keyboard(labels: Labels, lit: readonly Control[] | null) {
  const keys = KEYS.map(({ text, x, y, w = KEY, control, drives }) => {
    const label = control && labels[control], mid = x + w / 2;
    const cap = `<rect class="edge" x="${x}" y="${y + 4}" width="${w}" height="${KEY - 4}" rx="9"/><rect class="cap" x="${x}" y="${y}" width="${w}" height="${KEY - 6}" rx="9"/>`;
    if (!control || (!lit && !label)) return `<g class="dim">${cap}<text class="key" x="${mid}" y="${y + 28}">${text}</text></g>`;
    // the wide keys have room for the detail too
    const does = label ? `<text class="does" x="${mid}" y="${y + 43}">${label[0]}${label[1] && w > 300 ? ` (${label[1]})` : ''}</text>` : '';
    return group(control, lit, `${cap}<text class="key" x="${mid}" y="${y + (label ? 20 : 28)}">${text}</text>${does}`, drives);
  }).join('');
  return `<svg class="device-art keyboard" viewBox="0 0 998 288" aria-hidden="true"><rect class="body" x="3" y="3" width="992" height="282" rx="16"/>${keys}</svg>`;
}

/** One button on its own, big. */
export function buttonCap(kind: DeviceKind, control: Control): string {
  const text = BUTTONS[kind][control], style = `style="--c:${COLOURS[control]}"`;
  if (control === 'move') {
    return kind === 'pad' ? `<span class="button stick" ${style}><i>▲</i><i>◀</i><b>${text}</b><i>▶</i><i>▼</i></span>`
      : `<span class="button wasd" ${style}>${[...text].map((ch) => `<b>${ch}</b>`).join('')}</span>`;
  }
  if (control === 'steer') {
    return kind === 'pad' ? `<span class="button stick" ${style}><i></i><i>◀</i><b>${text}</b><i>▶</i><i></i></span>` : `<span class="button pair" ${style}>${[...text].map((ch) => `<b>${ch}</b>`).join('')}</span>`;
  }
  return `<span class="button ${kind}${text.length > 1 ? ' word' : ''}" ${style}>${text}</span>`;
}
