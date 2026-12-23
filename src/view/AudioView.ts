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
function tone(f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const t = ctx.currentTime;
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
  explode: () => { noise(0.5, 800, 0.7, 1); tone(80, 25, 0.5, 0.8); },
  ko: () => { noise(0.8, 600, 0.7, 1); tone(60, 20, 1, 1, 'triangle'); },
  chargeTick: () => tone(220 + Math.random() * 60, 440, 0.08, 0.05, 'sawtooth'),
};

/** Menu blips. Menus have no model events, so they call these directly. */
export const menuSfx = {
  open: () => { tone(330, 660, 0.12, 0.16, 'triangle'); noise(0.1, 3000, 1, 0.12, 'bandpass'); },
  move: () => tone(880, 860, 0.05, 0.12, 'square'),
  confirm: () => { tone(660, 1320, 0.12, 0.16, 'triangle'); tone(990, 1980, 0.1, 0.05, 'square'); },
  back: () => tone(600, 300, 0.1, 0.14, 'triangle'),
};

export class AudioView {
  private chargeTick: number[];

  constructor(events: EventBus<MatchEvent>, private fighters: FighterModel[]) {
    this.chargeTick = fighters.map(() => 0);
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
    events.on('land', (e) => { if (e.hard) sfx.land(); });
    events.on('jump', () => sfx.jump());
    events.on('jumpLand', () => sfx.jump());
    events.on('dash', (e) => (e.homing ? sfx.dashHoming() : sfx.dash()));
    events.on('takeoff', () => sfx.takeoff());
    events.on('quickRise', () => sfx.quickRise());
    events.on('swing', () => sfx.whoosh());
    events.on('blastSpawn', () => sfx.blast());
    events.on('blastHit', () => sfx.explode());
  }

  /** Crackle while a fighter charges ki. simDt = simulation time (pauses in hit-stop). */
  update(simDt: number) {
    this.fighters.forEach((f, i) => {
      if (f.state !== 'charge') return;
      this.chargeTick[i] -= simDt;
      if (this.chargeTick[i] <= 0) { sfx.chargeTick(); this.chargeTick[i] = 0.11; }
    });
  }
}
