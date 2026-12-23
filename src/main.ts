import * as THREE from 'three';
import { ROSTER } from './data/characters';
import { CPU_LEVELS, type CpuLevelId } from './data/cpu';
import { GameLoop } from './core/GameLoop';
import { SceneManager } from './core/SceneManager';
import { FightScene } from './scenes/FightScene';
import { PauseOverlay } from './scenes/PauseOverlay';
import { initAudio } from './view/AudioView';
import { KeyboardController } from './controller/KeyboardController';
import { GamepadController } from './controller/GamepadController';
import { CombinedController } from './controller/CombinedController';
import { MenuInput } from './controller/MenuInput';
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
  rematchPressed: () => keyboard.wasPressed('Enter') || keyboard.wasPressed('KeyR'),
  onPause: openPause,
});
scenes.switchTo(fight);

/** Pause menu over the fight; anyone can navigate it for now. */
function openPause(player: number) {
  const input = new MenuInput(new CombinedController(keyboard, gamepad), keyboard);
  scenes.openOverlay(new PauseOverlay(player, fight.match.fighters[player], input, {
    resume: () => scenes.closeOverlay(),
    restart: () => { scenes.closeOverlay(); fight.reset(); },
    mainMenu: () => { scenes.closeOverlay(); fight.reset(); showTitle(); },
  }));
}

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
    keyboard.read(0); // drop the key that got us here (Esc would open the pause menu)
    document.getElementById('start')!.classList.add('gone');
  }
};
/** Back to the start overlay (the main menu, for now). */
function showTitle() {
  started = false;
  fight.inputEnabled = false;
  document.getElementById('start')!.classList.remove('gone');
}
keyboard.onAnyKey = start;
gamepad.onAnyButton = start;
addEventListener('pointerdown', start);
addEventListener('keydown', (e) => { if (e.code === 'KeyH') document.getElementById('controls')!.classList.toggle('hidden'); });

new GameLoop((dt) => {
  if (!started) gamepad.read(dt); // nobody else polls the pad on the title: a button starts the fight
  scenes.update(dt);
  scenes.render(renderer);
}).start();

// dev builds only: tweak from the browser console, e.g. window.game.match.p2.hp = 5
if (import.meta.env.DEV) (window as unknown as { game: FightScene }).game = fight;
