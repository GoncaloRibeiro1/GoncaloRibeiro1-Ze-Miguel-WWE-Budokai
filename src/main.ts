import * as THREE from 'three';
import { ROSTER } from './data/characters';
import { ARENAS, type ArenaDef } from './data/arenas';
import { CPU_LEVELS, type CpuLevelId } from './data/cpu';
import { GameLoop } from './core/GameLoop';
import { SceneManager } from './core/SceneManager';
import { FightScene, type ControllerFactory, type FightSetup } from './scenes/FightScene';
import { firstPick, pickedDef, SelectScene, type Pick } from './scenes/SelectScene';
import { ArenaSelectScene } from './scenes/ArenaSelectScene';
import { TitleScene } from './scenes/TitleScene';
import { PauseOverlay } from './scenes/PauseOverlay';
import { SidesOverlay, type SideDevice } from './scenes/SidesOverlay';
import { preloadFaces } from './view/faces';
import { initAudio } from './view/AudioView';
import type { IController } from './controller/IController';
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

/** With 2 players each one has a device of their own. */
interface PlayerDevice extends SideDevice { controller: IController }
const playerDevices = (): PlayerDevice[] => [
  { kind: 'keyboard', controller: keyboard, input: new MenuInput(keyboard, keyboard), connected: () => true },
  ...pads.map((pad): PlayerDevice => ({ kind: 'pad', controller: pad, input: new MenuInput(pad), connected: () => pad.isConnected })),
];

const scenes = new SceneManager();
let title: TitleScene | null = null;
// remembered between screens
let lastLevel: CpuLevelId = 'normal';
let lastPicks: [Pick, Pick] = [firstPick(0), firstPick(1)];
let lastFighters: FightSetup['fighters'] = [pickedDef(lastPicks[0])!, pickedDef(lastPicks[1])!]; // the demo fight shows them
let lastArena: ArenaDef = ARENAS[0];

/** 1 player or 2: who drives each fighter, and who picks them. */
interface Mode {
  p1: ControllerFactory;
  p2: ControllerFactory;
  /** Menu input per human. Only one: they also pick the opponent. */
  inputs: () => MenuInput[];
  p2Tag: string;
  /** Leaving character select. */
  back: () => void;
}

function showTitle(skipPress: boolean) {
  // attract mode: two CPUs fight behind the menu, over and over
  const demo = new FightScene({
    fighters: lastFighters, arena: lastArena, silent: true,
    p1: (me, opp) => new CpuController(me, opp, CPU_LEVELS.hard),
    p2: (me, opp) => new CpuController(me, opp, CPU_LEVELS.hard),
    rematchPressed: () => true,
  });
  title = new TitleScene(demo, menuInput(), {
    startVsCpu: (level) => {
      lastLevel = level;
      showSelect({
        p1: () => anyDevice, p2: (me, opp) => new CpuController(me, opp, CPU_LEVELS[level]),
        inputs: () => [menuInput()], p2Tag: 'CPU', back: () => showTitle(true),
      });
    },
    chooseSides,
  }, lastLevel, skipPress, ROSTER[0]);
  scenes.switchTo(title);
}

/** 2 players: over the main menu, each device picks 1P or 2P. */
function chooseSides() {
  scenes.openOverlay(new SidesOverlay(playerDevices(), {
    start: (d1, d2) => showSelect({
      p1: () => d1.controller, p2: () => d2.controller, inputs: () => [d1.input, d2.input], p2Tag: '2P',
      back: () => { showTitle(true); chooseSides(); },
    }),
    back: () => scenes.closeOverlay(),
  }));
}

function showSelect(mode: Mode) {
  title = null;
  scenes.switchTo(new SelectScene(mode.inputs(), mode.p2Tag, lastPicks, {
    fight: (fighters, picks) => {
      lastPicks = picks;
      lastFighters = fighters;
      showArenas(mode, fighters);
    },
    back: mode.back,
  }));
}

/** Where to fight. With 2 players either of them can choose. */
function showArenas(mode: Mode, fighters: FightSetup['fighters']) {
  scenes.switchTo(new ArenaSelectScene(mode.inputs(), lastArena, {
    fight: (arena) => { lastArena = arena; startFight(mode, fighters, arena); },
    back: () => showSelect(mode),
  }));
}

function startFight(mode: Mode, fighters: FightSetup['fighters'], arena: ArenaDef) {
  const fight: FightScene = new FightScene({
    fighters, arena, p1: mode.p1, p2: mode.p2,
    rematchPressed: () => keyboard.wasPressed('Enter') || keyboard.wasPressed('KeyR'),
    onPause: (player) => scenes.openOverlay(new PauseOverlay(player, fight.match.fighters[player], menuInput(), {
      resume: () => scenes.closeOverlay(),
      restart: () => { scenes.closeOverlay(); fight.reset(); },
      characterSelect: () => showSelect(mode),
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

await preloadFaces();
showTitle(false);
new GameLoop((dt) => {
  scenes.update(dt);
  keyboard.forgetPresses();
  scenes.render(renderer);
}).start();
