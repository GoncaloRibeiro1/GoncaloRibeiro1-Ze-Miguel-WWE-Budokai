import * as THREE from 'three';
import { ROSTER } from './data/characters';
import { CPU_LEVELS, type CpuLevelId } from './data/cpu';
import { GameLoop } from './core/GameLoop';
import { SceneManager } from './core/SceneManager';
import { FightScene, type ControllerFactory, type FightSetup } from './scenes/FightScene';
import { TitleScene } from './scenes/TitleScene';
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
const pads = [new GamepadController(0), new GamepadController(1)];
const anyDevice = new CombinedController(keyboard, ...pads);
const menuInput = () => new MenuInput(anyDevice, keyboard); // anyone can navigate menus

const scenes = new SceneManager();
const fighters: FightSetup['fighters'] = [ROSTER[0], ROSTER[1]]; // until character select
let title: TitleScene | null = null;
let lastLevel: CpuLevelId = 'normal';

function showTitle(skipPress: boolean) {
  // attract mode: two CPUs fight behind the menu, over and over
  const demo = new FightScene({
    fighters, silent: true,
    p1: (me, opp) => new CpuController(me, opp, CPU_LEVELS.hard),
    p2: (me, opp) => new CpuController(me, opp, CPU_LEVELS.hard),
    rematchPressed: () => true,
  });
  title = new TitleScene(demo, menuInput(), {
    startVsCpu: (level) => {
      lastLevel = level;
      startFight(() => anyDevice, (me, opp) => new CpuController(me, opp, CPU_LEVELS[level]));
    },
    startVersus: () => {
      // two pads: one each (P1 may also use the keyboard). One pad: it goes to P2.
      const two = GamepadController.connected().length >= 2;
      startFight(() => (two ? new CombinedController(keyboard, pads[0]) : keyboard), () => pads[two ? 1 : 0]);
    },
    versusDevices: () => {
      const n = GamepadController.connected().length;
      return n >= 2 ? ['Controller 1', 'Controller 2'] : n === 1 ? ['Keyboard', 'Controller'] : null;
    },
  }, lastLevel, skipPress, ROSTER[0]);
  scenes.switchTo(title);
}

function startFight(p1: ControllerFactory, p2: ControllerFactory) {
  title = null;
  const fight: FightScene = new FightScene({
    fighters, p1, p2,
    rematchPressed: () => keyboard.wasPressed('Enter') || keyboard.wasPressed('KeyR'),
    onPause: (player) => scenes.openOverlay(new PauseOverlay(player, fight.match.fighters[player], menuInput(), {
      resume: () => scenes.closeOverlay(),
      restart: () => { scenes.closeOverlay(); fight.reset(); },
      mainMenu: () => showTitle(true),
    })),
  });
  scenes.switchTo(fight);
  // dev builds only: tweak from the browser console, e.g. window.game.match.p2.hp = 5
  if (import.meta.env.DEV) (window as unknown as { game: FightScene }).game = fight;
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  scenes.resize(innerWidth, innerHeight);
});

// browsers only allow sound after a key press or click, so every one of them tries
const anyInput = () => { initAudio(); title?.wake(); };
keyboard.onAnyKey = anyInput;
for (const p of pads) p.onAnyButton = anyInput;
addEventListener('pointerdown', anyInput);
addEventListener('keydown', (e) => { if (e.code === 'KeyH') document.getElementById('controls')!.classList.toggle('hidden'); });

showTitle(false);
new GameLoop((dt) => {
  scenes.update(dt);
  scenes.render(renderer);
}).start();
