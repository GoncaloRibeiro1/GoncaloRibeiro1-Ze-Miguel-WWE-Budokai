import type { EventBus } from '../core/EventBus';
import type { MatchEvent } from '../model/events';
import type { FighterModel } from '../model/FighterModel';

// ============================================================
//  All game sound. AudioView subscribes to model events and
//  plays the matching effect. The effects are tiny synthesised
//  sounds (no files needed); replace with real samples later.
// ============================================================

let ctx: AudioContext | null = null;
let master: GainNode;
let noiseBuf: AudioBuffer;

/** Browsers only allow audio after a user gesture: call on the first key/click. */
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

/** Filtered noise burst. `freqEnd`: sweep the filter to this frequency over `dur`. */
function noise(dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'lowpass', freqEnd?: number) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t); src.stop(t + dur);
}
function tone(f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur);
}

const sfx = {
  whoosh: () => noise(0.12, 1800, 0.8, 0.18, 'bandpass'),
  hitLight: () => { noise(0.09, 2400, 1, 0.7); tone(180, 60, 0.08, 0.5); },
  hitHeavy: () => { noise(0.22, 1200, 1, 1); tone(120, 35, 0.25, 0.9, 'triangle'); },
  block: () => { noise(0.06, 4200, 4, 0.5, 'bandpass'); tone(900, 600, 0.05, 0.15, 'square'); },
  land: () => { noise(0.25, 300, 1, 0.9); tone(70, 30, 0.3, 0.7); },
  rope: () => { tone(90, 50, 0.35, 0.5, 'sawtooth'); noise(0.2, 500, 2, 0.4); },
  jump: () => tone(260, 520, 0.1, 0.12, 'triangle'),
  dash: () => noise(0.18, 900, 0.6, 0.3, 'bandpass'),
  dashHoming: () => { noise(0.3, 1400, 1.2, 0.42, 'bandpass', 5200); tone(380, 900, 0.22, 0.05, 'sawtooth'); }, // "tsszz"
  takeoff: () => noise(0.35, 400, 0.9, 0.3, 'bandpass', 2600),
  quickRise: () => { noise(0.16, 700, 1, 0.35, 'bandpass', 2400); tone(200, 420, 0.1, 0.1, 'triangle'); }, // "fwip" up
  clash: () => { tone(1500, 900, 0.25, 0.22, 'square'); tone(2300, 1700, 0.2, 0.12, 'triangle'); noise(0.15, 4000, 1, 0.6, 'highpass'); },
  counter: () => tone(700, 1400, 0.12, 0.12, 'square'),
  reversal: () => { noise(0.3, 600, 1, 0.5, 'bandpass', 4000); tone(300, 1200, 0.2, 0.15, 'sawtooth'); },
  teleport: () => { tone(2200, 300, 0.09, 0.16, 'square'); noise(0.12, 5000, 2, 0.4, 'bandpass', 1200); }, // "zip"
  blast: () => { tone(900, 200, 0.35, 0.25, 'sawtooth'); noise(0.3, 3000, 1, 0.3, 'highpass'); },
  callSpecial: () => { noise(0.22, 700, 1, 0.45, 'bandpass', 4200); tone(240, 960, 0.2, 0.16, 'sawtooth'); },
  beamCharge: () => { tone(110, 880, 0.6, 0.22, 'sawtooth'); noise(0.6, 400, 2, 0.35, 'bandpass', 3500); },
  piupiu: () => { for (const at of [0, 0.13]) { tone(2300, 3900, 0.07, 0.16, 'sine', at); tone(3900, 2500, 0.05, 0.12, 'sine', at + 0.06); } }, // "piu-piu"
  arenaBlast: () => { noise(1.8, 1400, 0.7, 1, 'lowpass', 90); tone(95, 18, 1.6, 1, 'triangle'); for (const at of [0.15, 0.32, 0.5]) tone(130, 28, 0.4, 0.6, 'triangle', at); },
  falling: () => tone(1900, 260, 1.45, 0.14, 'sine'), // cartoon bomb whistle
  crash: () => { noise(0.9, 700, 0.8, 1, 'lowpass', 80); tone(85, 22, 0.8, 1, 'triangle'); noise(0.12, 2600, 2, 0.6, 'bandpass', 700); },
  snore: () => { noise(0.75, 260, 5, 0.7, 'bandpass', 620); tone(62, 88, 0.7, 0.16, 'sawtooth'); tone(900, 420, 0.5, 0.05, 'sine', 0.85); },
  fingerSnap: () => { noise(0.05, 2600, 5, 1, 'bandpass'); tone(1900, 1100, 0.035, 0.3, 'triangle'); },
  handRub: () => { noise(0.2, 1700, 1.5, 0.35, 'bandpass', 3200); noise(0.26, 3000, 1.5, 0.2, 'bandpass', 1500); },
  hatOn: () => { noise(0.1, 500, 1, 0.8); for (const at of [0.25, 0.37, 0.43, 0.49, 0.61]) tone(210, 150, 0.05, 0.3, 'triangle', at); }, // on it goes, and a little drum
  glassDown: () => { tone(1900, 1500, 0.07, 0.16, 'triangle'); noise(0.04, 1200, 2, 0.4, 'bandpass'); },
  pour: () => { noise(0.4, 900, 4, 0.4, 'bandpass', 2300); for (let i = 0; i < 5; i++) tone(320 + i * 70, 460 + i * 80, 0.06, 0.1, 'sine', i * 0.075); }, // the pitch rises as it fills
  clink: () => { for (const [f, at] of [[3100, 0], [4650, 0.01], [3900, 0.05]]) tone(f, f * 0.98, 0.7, 0.16, 'sine', at); },
  gulp: () => { tone(170, 330, 0.07, 0.35, 'sine'); tone(300, 140, 0.06, 0.2, 'sine', 0.06); },
  raceGo: () => { tone(2500, 2450, 0.35, 0.2, 'square'); tone(2650, 2600, 0.35, 0.12, 'square'); }, // the referee's whistle
  raceEnd: () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, f, 0.22, 0.16, 'square', i * 0.09); noise(0.8, 1500, 0.6, 0.35, 'bandpass'); },
  planePass: () => { for (const [f, g] of [[92, 0.3], [139, 0.16], [96, 0.25]]) tone(f, f * 0.78, 3.6, g, 'sawtooth'); noise(3.2, 500, 0.8, 0.6, 'bandpass', 1500); },
  missileThrow: () => { noise(0.14, 1500, 0.8, 0.35, 'bandpass', 3600); noise(0.7, 900, 0.9, 0.45, 'bandpass', 4200); tone(1700, 420, 0.8, 0.08, 'sine', 0.1); }, // fwip… fssshh
  gliderOpen: () => { noise(0.5, 600, 0.8, 0.35, 'bandpass', 2600); for (const at of [0.55, 0.6]) tone(160, 55, 0.2, 0.6, 'triangle', at); noise(2.6, 500, 0.7, 0.2, 'bandpass', 900); }, // falling, fwomp, wind
  hairSweep: () => { noise(0.9, 1200, 0.7, 0.3, 'bandpass', 4200); for (const [i, f] of [294, 349, 440, 415, 349].entries()) { tone(f, f * 1.01, 0.42, 0.09, 'sawtooth', i * 0.2); tone(f / 2, f / 2, 0.42, 0.12, 'triangle', i * 0.2); } for (const [i, f] of [1568, 1976, 2349, 3136].entries()) tone(f, f, 0.5, 0.08, 'sine', 1 + i * 0.07); }, // a smooth tune, and it shines
  season: (i: number) => { for (const [k, at] of [0, 0.25, 0.5, 0.75].entries()) tone(k % 2 ? 950 : 1250, 700, 0.05, 0.16, 'square', at); if (i) noise(1.5, 500 + i * 250, 1.2, 0.3, 'bandpass', 1300 + i * 500); else for (const at of [0.2, 0.32, 0.44, 0.9, 1.02, 1.14]) tone(4300, 4200, 0.07, 0.05, 'triangle', at); }, // a clock ticks: crickets, then wind
  dinner: () => { for (const [i, f] of [523, 659, 784, 659, 880, 784, 1047].entries()) { tone(f, f, 0.24, 0.14, 'triangle', i * 0.16); if (i % 2 === 0) tone(f / 4, f / 4, 0.22, 0.16, 'triangle', i * 0.16); } noise(1.6, 700, 0.8, 0.12, 'bandpass', 900); }, // a party tune, people talking
  strollIn: () => { for (const [f, at, d] of [[1175, 0, 0.3], [1319, 0.35, 0.2], [1568, 0.6, 0.45], [1319, 1.2, 0.2], [1175, 1.45, 0.25], [988, 1.75, 0.6]]) tone(f, f * 1.015, d, 0.12, 'sine', at); }, // whistling to himself
  dinnerGone: () => { noise(0.45, 900, 0.7, 0.6, 'bandpass', 250); tone(500, 90, 0.3, 0.3, 'triangle'); }, // puff
  ballDrop: () => tone(1500, 500, 0.38, 0.08, 'sine'),
  ballBounce: () => { noise(0.05, 420, 1, 0.7); tone(230, 85, 0.13, 0.6); tone(620, 520, 0.06, 0.07, 'triangle'); }, // "tump", with a ring to it
  hoopFall: () => tone(1700, 300, 0.45, 0.16, 'sine'),
  hoopLand: () => { noise(0.35, 420, 0.9, 1); tone(85, 28, 0.4, 0.9, 'triangle'); for (const [f, g] of [[410, 0.16], [655, 0.1], [1090, 0.06]]) tone(f, f * 0.97, 0.9, g, 'triangle'); }, // thud, and the pole humming
  dunkLeap: () => { noise(1.1, 500, 0.8, 0.45, 'bandpass', 3200); tone(180, 760, 1.1, 0.1, 'sawtooth'); },
  dunk: () => { noise(0.2, 1500, 1, 0.9); for (const [f, g] of [[523, 0.2], [840, 0.13], [1390, 0.08]]) tone(f, f * 0.96, 0.6, g, 'triangle'); noise(0.3, 3500, 1.2, 0.35, 'bandpass', 1400); noise(1.8, 1300, 0.5, 0.4, 'bandpass'); }, // the rim, the net, the crowd
  penaltyKick: () => { footballSfx.foot(); noise(0.35, 1100, 0.8, 1, 'lowpass', 120); tone(130, 32, 0.35, 1, 'triangle'); noise(0.4, 900, 0.9, 0.5, 'bandpass', 4200); }, // boom, fssshh
  penaltySave: () => { noise(0.12, 900, 1, 1); tone(160, 50, 0.15, 0.8, 'triangle'); noise(1.8, 2400, 3, 0.45, 'bandpass', 900); tone(210, 90, 1.7, 0.1, 'sawtooth'); }, // smack, and shoes scraping along the floor
  netRip: () => { for (let i = 0; i < 7; i++) tone(900 - i * 70, 300, 0.05, 0.16, 'sawtooth', i * 0.035); noise(0.35, 3800, 1.2, 0.8, 'bandpass', 1200); footballSfx.goal(); }, // rrrrip, and the crowd
  tableKnock: () => { noise(0.04, 1700, 3, 0.7, 'bandpass'); tone(540, 260, 0.05, 0.25, 'triangle'); }, // "tac"
  tableGoal: () => { noise(0.06, 900, 2, 0.9, 'bandpass'); tone(210, 70, 0.16, 0.7, 'triangle'); for (const at of [0.12, 0.2, 0.26]) tone(170, 120, 0.05, 0.3, 'triangle', at); for (const [i, f] of [523, 659, 784].entries()) tone(f, f, 0.2, 0.1, 'square', 0.3 + i * 0.09); }, // "toc", rolling inside, and someone is pleased
  sob: () => { for (const at of [0.25, 0.7, 1.05, 1.32]) { tone(520, 640, 0.09, 0.12, 'triangle', at); tone(600, 400, 0.16, 0.12, 'triangle', at + 0.1); } }, // "snif… snif"
  tantrum: () => { for (const [at, d] of [[0, 0.95], [1.05, 0.5], [1.62, 0.65]]) { tone(480, 1080, 0.12, 0.2, 'sawtooth', at); for (let k = 0; k < Math.floor((d - 0.12) / 0.07); k++) tone(k % 2 ? 1090 : 980, k % 2 ? 980 : 1090, 0.075, 0.2, 'sawtooth', at + 0.12 + k * 0.07); tone(1000, 560, 0.14, 0.18, 'sawtooth', at + d); } noise(2, 2300, 1.5, 0.22, 'bandpass', 1500); }, // "UAAAAH! uaah! UAAAH!"
  photoFocus: () => { for (const at of [0, 0.09]) tone(2100, 2100, 0.05, 0.12, 'square', at); noise(0.25, 1500, 4, 0.12, 'bandpass', 2300); }, // "bip-bip", the lens turning
  photoSnap: () => { noise(0.03, 3200, 2, 0.9, 'bandpass'); tone(1500, 500, 0.03, 0.3, 'square'); tone(900, 300, 0.05, 0.25, 'square', 0.08); noise(0.5, 5000, 2, 0.2, 'bandpass', 9000); }, // "cla-clic", and the flash
  photoCall: () => { for (const at of [0, 0.32, 1.05, 1.37]) tone(1100, 2300, 0.18, 0.14, 'sine', at); }, // "fiu, fiu… fiu, fiu"
  photoView: () => { tone(1175, 1175, 0.2, 0.1, 'triangle', 0.1); for (const [f, at] of [[330, 0.8], [247, 1.02]]) tone(f, f * 0.95, 0.24, 0.16, 'triangle', at); }, // there it is… oh no
  photoLast: () => { tone(420, 5600, 1.55, 0.13, 'sine'); tone(210, 2800, 1.55, 0.07, 'sawtooth'); noise(1.55, 700, 2, 0.3, 'bandpass', 6500); for (const at of [0, 0.4, 0.7, 0.92, 1.08, 1.2, 1.3, 1.38, 1.45]) tone(2600, 2600, 0.04, 0.12, 'square', at); }, // the flash charging, and beeping faster and faster
  photoBlast: () => { sfx.photoSnap(); sfx.arenaBlast(); noise(1.2, 7000, 1, 0.5, 'highpass'); },
  photoDaze: () => { for (let i = 0; i < 6; i++) { const at = i * 0.2; tone(2100 + (i % 3) * 420, 2700 + (i % 3) * 420, 0.09, 0.09, 'sine', at); tone(2900 - (i % 2) * 300, 2300, 0.07, 0.06, 'sine', at + 0.1); } }, // little birds
  danceBeat: (i: number) => { // our own little tune: a drum, a clap on every other beat, a bass and a hook
    tone(150, 42, 0.13, 0.55); if (i % 2) noise(0.09, 1900, 1.2, 0.4, 'bandpass'); noise(0.03, 8000, 1, 0.14, 'highpass');
    const bass = [110, 110, 131, 131, 98, 98, 82, 98][Math.floor(i / 2) % 8]; tone(bass, bass, 0.16, 0.22, 'sawtooth'); tone(bass * 2, bass * 2, 0.1, 0.1, 'square', 0.182);
    const [a, b] = [[659, 0], [784, 880], [659, 0], [587, 523], [587, 0], [659, 784], [523, 0], [494, 440]][i % 8]; tone(a, a, 0.14, 0.09, 'square'); if (b) tone(b, b, 0.12, 0.08, 'square', 0.182);
  },
  hipBump: () => { noise(0.14, 700, 1, 1); tone(190, 48, 0.24, 0.9, 'triangle'); tone(320, 900, 0.16, 0.16, 'sine', 0.04); tone(900, 260, 0.4, 0.12, 'sine', 0.2); }, // "boing", and off they go
  carIn: () => { tone(90, 210, 0.75, 0.3, 'sawtooth'); noise(0.75, 500, 0.8, 0.35, 'bandpass', 1500); for (const at of [0.12, 0.34]) for (const f of [415, 523]) tone(f, f, 0.16, 0.13, 'square', at); }, // beep beep
  carLand: () => { noise(0.3, 350, 1, 1); tone(75, 30, 0.3, 0.8, 'triangle'); noise(0.5, 2600, 6, 0.6, 'bandpass', 1700); tone(1250, 820, 0.48, 0.09, 'sawtooth'); }, // thud, screech
  carDoor: (open: boolean) => { if (open) { noise(0.05, 1800, 3, 0.4, 'bandpass'); tone(320, 220, 0.08, 0.15, 'triangle'); } else { noise(0.14, 380, 1, 1); tone(120, 55, 0.14, 0.7, 'triangle'); } },
  carRev: () => { for (const at of [0, 0.5]) { tone(70, 230, 0.26, 0.32, 'sawtooth', at); tone(230, 85, 0.22, 0.24, 'sawtooth', at + 0.26); tone(36, 115, 0.3, 0.3, 'square', at); } }, // vrum vrum
  carGo: () => { tone(80, 340, 0.8, 0.34, 'sawtooth'); tone(41, 170, 0.8, 0.2, 'square'); noise(0.5, 2200, 5, 0.55, 'bandpass', 3000); },
  carHit: () => { noise(0.3, 900, 0.8, 1, 'lowpass', 120); tone(110, 30, 0.35, 1, 'triangle'); noise(0.12, 3200, 2, 0.5, 'bandpass'); tone(330, 90, 1.1, 0.2, 'sawtooth', 0.1); for (const at of [0.75, 0.95]) for (const f of [415, 523]) tone(f, f, 0.12, 0.07, 'square', at); },
  swoon: () => { for (const at of [0, 0.42, 0.84]) { tone(72, 48, 0.12, 0.7, 'sine', at); tone(64, 42, 0.14, 0.5, 'sine', at + 0.15); } tone(1300, 330, 0.5, 0.12, 'sine', 1.35); }, // heartbeats, and over they go
  hiccup: () => { tone(260, 620, 0.09, 0.3, 'triangle'); tone(520, 300, 0.05, 0.12, 'sine', 0.09); },
  fieldWarn: () => { tone(70, 520, 1, 0.25, 'sawtooth'); noise(1, 300, 2, 0.35, 'bandpass', 3000); },
  fieldLit: () => { noise(0.9, 2200, 0.7, 0.9, 'lowpass', 200); tone(150, 40, 0.8, 0.7, 'sawtooth'); },
  fieldHum: () => { noise(0.07, 2500 + Math.random() * 3000, 3, 0.1, 'bandpass'); tone(95 + Math.random() * 12, 80, 0.2, 0.05, 'sawtooth'); },
  fieldHit: () => { noise(0.1, 4200, 2, 0.5, 'bandpass', 1500); tone(1100, 180, 0.1, 0.16, 'square'); },
  beamFire: () => { noise(0.9, 1600, 0.7, 0.9, 'lowpass', 300); tone(420, 70, 0.9, 0.35, 'sawtooth'); tone(75, 30, 0.8, 0.8); },
  powerUp: () => { tone(60, 420, 1.9, 0.3, 'sawtooth'); tone(90, 640, 1.9, 0.12, 'square'); noise(1.9, 250, 1.2, 0.5, 'bandpass', 3800); },
  crackle: () => { noise(0.05, 4500 + Math.random() * 3000, 3, 0.4, 'bandpass'); tone(1400 + Math.random() * 900, 300, 0.04, 0.09, 'square'); },
  transform: () => { for (let i = 0; i < 5; i++) tone(1000 - i * 90, 350, 0.05, 0.12, 'sawtooth', i * 0.03); noise(0.3, 3600, 1.2, 0.8, 'bandpass', 1000); noise(1.4, 1500, 0.7, 1, 'lowpass', 100); tone(110, 24, 1.3, 1, 'triangle'); for (const [i, f] of [392, 523, 659, 784].entries()) tone(f, f, 1.1, 0.09, 'sawtooth', 0.12 + i * 0.03); }, // rrrip, boom, and a chord
  clashPrompt: () => { tone(1320, 1320, 0.14, 0.2, 'square'); tone(1980, 1980, 0.14, 0.1, 'square'); },
  clashMiss: () => tone(170, 110, 0.18, 0.22, 'square'),
  clashHum: () => { noise(0.09, 1500 + Math.random() * 2500, 2, 0.3, 'bandpass'); tone(110 + Math.random() * 40, 90, 0.12, 0.14, 'sawtooth'); },
  explode: () => { noise(0.5, 800, 0.7, 1); tone(80, 25, 0.5, 0.8); },
  ko: () => { noise(0.8, 600, 0.7, 1); tone(60, 20, 1, 1, 'triangle'); },
  ringOut: () => { noise(0.4, 500, 0.8, 1); tone(75, 25, 0.5, 0.9, 'triangle'); for (const at of [0.12, 0.34]) tone(620, 600, 0.9, 0.2, 'triangle', at); noise(1.6, 1300, 0.5, 0.35, 'bandpass'); }, // thud, two strokes of a gong, the crowd
  chargeTick: () => tone(220 + Math.random() * 60, 440, 0.08, 0.05, 'sawtooth'),
};

/** Menu blips. Menus have no model events, so they call these directly. */
export const menuSfx = {
  open: () => { tone(330, 660, 0.12, 0.16, 'triangle'); noise(0.1, 3000, 1, 0.12, 'bandpass'); },
  move: () => tone(880, 860, 0.05, 0.12, 'square'),
  confirm: () => { tone(660, 1320, 0.12, 0.16, 'triangle'); tone(990, 1980, 0.1, 0.05, 'square'); },
  back: () => tone(600, 300, 0.1, 0.14, 'triangle'),
  fanfare: () => { for (const [f, at] of [[523, 0], [523, 0.14], [523, 0.28], [784, 0.42], [659, 0.72], [784, 0.88], [1047, 1.04]]) { tone(f, f, 0.32, 0.16, 'square', at); tone(f / 2, f / 2, 0.32, 0.14, 'triangle', at); } noise(2.4, 1300, 0.5, 0.35, 'bandpass'); }, // tournament won
};

/** Cutscenes of the story: no match behind them either. */
export const storySfx = {
  failed: () => { [[392, 0], [370, 0.22], [349, 0.44]].forEach(([f, at]) => tone(f, f, 0.2, 0.16, 'square', at)); tone(330, 220, 0.9, 0.18, 'square', 0.66); tone(110, 55, 1, 0.4, 'triangle', 0.66); },
  talk: (pitch: number) => tone(pitch, pitch * 0.92, 0.045, 0.06, 'square'),
  tvHit: () => { noise(0.07, 1500, 1, 0.12); tone(150, 60, 0.07, 0.08); },
  tvKo: () => { noise(0.6, 600, 0.7, 0.3); tone(70, 25, 0.6, 0.3, 'triangle'); noise(1.6, 1300, 0.5, 0.16, 'bandpass'); }, // the crowd
};

/** Fetching something in the story. `signal`: 0..1, how near it is. */
export const errandSfx = {
  put: () => { noise(0.05, 3200, 3, 0.25, 'bandpass'); tone(1900, 1500, 0.07, 0.08, 'triangle'); tone(2500, 2300, 0.09, 0.05, 'sine', 0.05); }, // crockery on the table
  beep: (signal: number) => { const f = 1250 + signal * 750; tone(f, f, 0.05 + 0.02 * (1 - signal), 0.05 + signal * 0.17, 'square'); if (signal > 0.6) tone(f * 1.5, f * 1.5, 0.045, 0.09 * signal, 'sine'); },
  found: () => { for (const [i, f] of [784, 988, 1175, 1568].entries()) { tone(f, f, i === 3 ? 0.7 : 0.16, 0.17, 'square', i * 0.12); tone(f / 2, f / 2, i === 3 ? 0.7 : 0.16, 0.12, 'triangle', i * 0.12); } },
};

/** The way to school, by car. */
export const driveSfx = {
  door: (open: boolean, delay = 0) => { setTimeout(() => sfx.carDoor(open), delay * 1000); },
  start: () => { for (const at of [0, 0.13, 0.26, 0.39]) tone(95, 70, 0.1, 0.3, 'sawtooth', at); tone(60, 190, 0.35, 0.34, 'sawtooth', 0.52); tone(190, 62, 0.5, 0.24, 'sawtooth', 0.87); },
  gate: (dur: number) => { noise(dur, 320, 3, 0.4, 'bandpass', 420); tone(92, 96, dur, 0.07, 'sawtooth'); tone(170, 60, 0.12, 0.5, 'triangle', dur); }, // it rolls, and stops
  bump: (hard: number) => { noise(0.12 + hard * 0.2, 700, 1, 0.4 + hard * 0.6); tone(130, 40, 0.2, 0.3 + hard * 0.6, 'triangle'); if (hard > 0.5) noise(0.4, 3400, 3, 0.35, 'bandpass', 1800); },
  honk: (near: number) => { for (const at of [0, 0.22]) for (const f of [349, 440]) tone(f, f, 0.17, 0.12 * near, 'square', at); },
  screech: () => noise(0.16, 2500, 7, 0.22, 'bandpass', 2100),
  tick: () => tone(1250, 1150, 0.05, 0.16, 'square'),
  bell: () => { for (let i = 0; i < 26; i++) { tone(i % 2 ? 1180 : 1420, 1150, 0.07, 0.2, 'square', i * 0.06); tone(2650, 2500, 0.06, 0.07, 'triangle', i * 0.06); } }, // rrrrring
  arrived: () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, f, i === 3 ? 0.5 : 0.14, 0.2, 'square', i * 0.12); },
};

/** The engine's hum. Whoever drives calls `run` every frame: when they stop (a pause), so does the hum. */
export class EngineSound {
  private parts: { osc: OscillatorNode; ratio: number }[] = [];
  private gain?: GainNode;

  /** `speed`: 0..1. `gas`: how far down the pedal is. */
  run(speed: number, gas: number) {
    if (!ctx) return;
    if (!this.gain) {
      this.gain = ctx.createGain(); this.gain.gain.value = 0;
      const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 420;
      low.connect(this.gain).connect(master);
      this.parts = ([['sawtooth', 1], ['square', 0.5]] as const).map(([type, ratio]) => { const osc = ctx!.createOscillator(); osc.type = type; osc.connect(low); osc.start(); return { osc, ratio }; });
    }
    const t = ctx.currentTime, gears = speed * 4, revs = speed > 0.02 ? 0.35 + (gears % 1) * 0.5 + gears * 0.06 : gas * 0.4;
    for (const { osc, ratio } of this.parts) osc.frequency.setTargetAtTime((52 + revs * 95) * ratio, t, 0.06);
    const g = this.gain.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.09 + gas * 0.09, t, 0.05);
    g.setTargetAtTime(0, t + 0.15, 0.06);
  }

  stop() { for (const { osc } of this.parts) osc.stop(); this.gain?.disconnect(); this.parts = []; this.gain = undefined; }
}

export const footballSfx = {
  whistle: () => { tone(2500, 2450, 0.3, 0.18, 'square'); tone(2650, 2600, 0.3, 0.1, 'square'); },
  foot: () => { noise(0.07, 700, 1, 0.8); tone(150, 60, 0.1, 0.6); },
  swing: () => noise(0.14, 1500, 0.9, 0.22, 'bandpass', 3200),
  stick: () => { noise(0.05, 2600, 3, 0.9, 'bandpass'); tone(620, 260, 0.07, 0.4, 'triangle'); tone(130, 55, 0.1, 0.5); }, // "clac"
  charging: (power: number) => tone(260 + power * 620, 300 + power * 680, 0.07, 0.05 + power * 0.06, 'triangle'),
  charged: () => { tone(1400, 1400, 0.1, 0.13, 'square'); tone(2100, 2100, 0.16, 0.08, 'square', 0.05); },
  hard: (power: number) => { noise(0.22, 900, 0.9, 0.7 * power, 'lowpass', 160); tone(110, 35, 0.22, 0.7 * power, 'triangle'); },
  bounce: (speed: number) => { const k = Math.min(1, speed / 8); noise(0.06, 500, 1, 0.25 + 0.5 * k); tone(190, 80, 0.09, 0.15 + 0.35 * k); },
  slide: () => noise(0.45, 2600, 0.8, 0.5, 'bandpass', 700),
  tackled: () => { noise(0.16, 1100, 1, 0.9); tone(140, 45, 0.18, 0.8, 'triangle'); noise(0.2, 300, 1, 0.9); tone(700, 180, 0.4, 0.1, 'sine', 0.05); }, // and down they go
  post: () => { tone(980, 930, 0.35, 0.22, 'triangle'); tone(1730, 1690, 0.25, 0.1); noise(0.05, 1500, 2, 0.5, 'bandpass'); },
  goal: () => { for (const [f, at] of [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]]) tone(f, f, 0.3, 0.16, 'square', at); noise(1.8, 1300, 0.5, 0.45, 'bandpass'); },
};

export class AudioView {
  private chargeTick: number[];
  private humTick = 0;
  private hicTick: number[];

  constructor(events: EventBus<MatchEvent>, private fighters: FighterModel[]) {
    this.chargeTick = fighters.map(() => 0);
    this.hicTick = fighters.map(() => 0);
    events.on('hit', (e) => {
      switch (e.kind) {
        case 'block': sfx.block(); break;
        case 'light': sfx.hitLight(); break;
        case 'heavy': case 'launch': sfx.hitHeavy(); break;
        case 'ko': sfx.ko(); break;
      }
      if (e.counter) sfx.counter();
    });
    events.on('clash', () => sfx.clash());
    events.on('reversal', () => sfx.reversal());
    events.on('teleport', () => sfx.teleport());
    events.on('rope', () => sfx.rope());
    events.on('wall', () => sfx.land());
    events.on('firstPunch', () => sfx.ko());
    events.on('ringOut', () => sfx.ringOut());
    events.on('land', (e) => { if (e.hard) sfx.land(); });
    events.on('jump', () => sfx.jump());
    events.on('jumpLand', () => sfx.jump());
    events.on('dash', (e) => (e.homing ? sfx.dashHoming() : sfx.dash()));
    events.on('takeoff', () => sfx.takeoff());
    events.on('quickRise', () => sfx.quickRise());
    events.on('swing', () => sfx.whoosh());
    events.on('specialStart', () => sfx.callSpecial());
    events.on('specialClash', () => sfx.clash());
    events.on('specialRound', (e) => (e.clash.winner ? sfx.beamFire() : sfx.hitHeavy()));
    events.on('specialClashDraw', () => sfx.explode());
    events.on('transformStart', () => sfx.powerUp());
    events.on('transform', () => sfx.transform());
    events.on('beamCharge', () => sfx.beamCharge());
    events.on('beamFire', () => sfx.beamFire());
    events.on('piupiu', () => sfx.piupiu());
    events.on('chairFall', () => sfx.falling());
    events.on('crater', () => sfx.crash());
    events.on('snore', () => sfx.snore());
    events.on('fingerSnap', () => sfx.fingerSnap());
    events.on('handRub', () => sfx.handRub());
    events.on('hatOn', () => sfx.hatOn());
    events.on('glassDown', () => sfx.glassDown());
    events.on('pour', () => sfx.pour());
    events.on('clink', () => sfx.clink());
    events.on('gulp', () => sfx.gulp());
    events.on('raceGo', () => sfx.raceGo());
    events.on('raceEnd', () => sfx.raceEnd());
    events.on('planePass', () => sfx.planePass());
    events.on('missileThrow', () => sfx.missileThrow());
    events.on('missileHit', () => sfx.explode());
    events.on('gliderOpen', () => sfx.gliderOpen());
    events.on('hairSweep', () => sfx.hairSweep());
    events.on('swoon', () => sfx.swoon());
    events.on('season', (e) => sfx.season(e.index));
    events.on('dinner', () => sfx.dinner());
    events.on('strollIn', () => sfx.strollIn());
    events.on('dinnerGone', () => sfx.dinnerGone());
    events.on('ballDrop', () => sfx.ballDrop());
    events.on('ballBounce', () => sfx.ballBounce());
    events.on('hoopFall', () => sfx.hoopFall());
    events.on('hoopLand', () => sfx.hoopLand());
    events.on('dunkLeap', () => sfx.dunkLeap());
    events.on('dunk', () => sfx.dunk());
    events.on('penaltyWhistle', () => footballSfx.whistle());
    events.on('penaltyKick', () => sfx.penaltyKick());
    events.on('penaltySave', () => sfx.penaltySave());
    events.on('netRip', () => sfx.netRip());
    events.on('tableKnock', () => sfx.tableKnock());
    events.on('tableGoal', () => sfx.tableGoal());
    events.on('sob', () => sfx.sob());
    events.on('tantrum', () => sfx.tantrum());
    events.on('friendsGone', () => sfx.dinnerGone()); // the same puff
    events.on('photoFocus', () => sfx.photoFocus());
    events.on('photoSnap', () => sfx.photoSnap());
    events.on('photoCall', () => sfx.photoCall());
    events.on('photoView', () => sfx.photoView());
    events.on('photoLast', () => sfx.photoLast());
    events.on('photoBlast', () => sfx.photoBlast());
    events.on('photoDaze', () => sfx.photoDaze());
    events.on('phoneDown', () => sfx.glassDown());
    events.on('danceCount', () => sfx.clashPrompt());
    events.on('danceBeat', (e) => sfx.danceBeat(e.index));
    events.on('hipBump', () => sfx.hipBump());
    events.on('carIn', () => sfx.carIn());
    events.on('carLand', () => sfx.carLand());
    events.on('carDoor', (e) => sfx.carDoor(e.open));
    events.on('carRev', () => sfx.carRev());
    events.on('carGo', () => sfx.carGo());
    events.on('carHit', () => sfx.carHit());
    events.on('fieldWarn', () => sfx.fieldWarn());
    events.on('fieldLit', () => sfx.fieldLit());
    events.on('fieldHit', () => sfx.fieldHit());
    events.on('arenaBlast', () => sfx.arenaBlast());
    events.on('blastSpawn', () => sfx.blast());
    events.on('blastHit', () => sfx.explode());
    events.on('blastClash', () => sfx.clash());
    events.on('clashPrompt', () => sfx.clashPrompt());
    events.on('clashMiss', () => sfx.clashMiss());
    events.on('clashWon', () => sfx.beamFire());
    events.on('clashDraw', () => sfx.explode());
  }

  /** Crackle while a fighter charges ki or the ring burns. simDt = simulation time (pauses in hit-stop). */
  update(simDt: number) {
    this.humTick -= simDt;
    if (this.fighters[0].race) { // everything else stands still
      if (this.humTick <= 0) { sfx.clashHum(); this.humTick = 0.07; }
      return;
    }
    if (this.fighters[0].field?.burning && this.humTick <= 0) { sfx.fieldHum(); this.humTick = 0.13; }
    this.fighters.forEach((f, i) => {
      if (f.drunk && !f.cutscene && !f.opponent.cutscene) {
        this.hicTick[i] -= simDt;
        if (this.hicTick[i] <= 0) { sfx.hiccup(); this.hicTick[i] = 2 + Math.random() * 2.5; }
      }
      if (f.state !== 'charge' && !f.transforming) return;
      this.chargeTick[i] -= simDt;
      if (this.chargeTick[i] <= 0) { if (f.transforming) sfx.crackle(); else sfx.chargeTick(); this.chargeTick[i] = 0.11; }
    });
  }
}
