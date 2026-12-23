import * as THREE from 'three';
import { ROSTER } from './data/characters';
import { CPU_LEVELS, type CpuLevelId } from './data/cpu';
import { GameLoop } from './core/GameLoop';
import { SceneManager } from './core/SceneManager';
import { FightScene } from './scenes/FightScene';
import { initAudio } from './view/AudioView';
import { KeyboardController } from './controller/KeyboardController';
import { GamepadController } from './controller/GamepadController';
import { CombinedController } from './controller/CombinedController';
import { CpuController } from './controller/CpuController';

// ============================================================
//  Composition root: the only place concrete classes are chosen.
//  Creates the renderer and input devices, picks who fights whom
//  with which controller, and starts the loop.
// ============================================================

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('game')!.appendChild(renderer.domElement);

// input devices live for the whole session; scenes get controllers built from them
const keyboard = new KeyboardController();
const gamepad = new GamepadController();

// CPU difficulty: ?cpu=easy|normal|hard in the URL, until a select screen offers it
const wanted = new URLSearchParams(location.search).get('cpu') ?? '';
const cpuLevel = CPU_LEVELS[Object.hasOwn(CPU_LEVELS, wanted) ? (wanted as CpuLevelId) : 'normal'];

const scenes = new SceneManager();
const fight = new FightScene({
  fighters: [ROSTER[0], ROSTER[1]],
  // P1 answers to keyboard OR pad until a select screen assigns one device per player
  p1: () => new CombinedController(keyboard, gamepad),
  p2: (me, opp) => new CpuController(me, opp, cpuLevel),
  rematchPressed: () => keyboard.wasPressed('KeyR'),
});
scenes.switchTo(fight);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  scenes.resize(innerWidth, innerHeight);
});

// start overlay (until a real TitleScene exists): first key/click/button starts the fight
let started = false;
const start = () => {
  initAudio();
  if (!started) {
    started = true;
    fight.inputEnabled = true;
    document.getElementById('start')!.classList.add('gone');
  }
};
keyboard.onAnyKey = start;
gamepad.onAnyButton = start;
addEventListener('pointerdown', start);
addEventListener('keydown', (e) => { if (e.code === 'KeyH') document.getElementById('controls')!.classList.toggle('hidden'); });

new GameLoop((dt) => {
  scenes.update(dt);
  scenes.render(renderer);
}).start();

// dev builds only: tweak from the browser console, e.g. window.game.match.p2.hp = 5
if (import.meta.env.DEV) (window as unknown as { game: FightScene }).game = fight;
