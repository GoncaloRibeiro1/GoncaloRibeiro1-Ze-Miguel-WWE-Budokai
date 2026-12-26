import * as THREE from 'three';
import { alternateColours, resolveVersion, ROSTER } from './data/characters';
import { ARENAS, type ArenaDef } from './data/arenas';
import { CPU_LEVELS, type CpuLevelId } from './data/cpu';
import { AdaptiveResolution } from './core/AdaptiveResolution';
import { GameLoop } from './core/GameLoop';
import { SceneManager } from './core/SceneManager';
import { FightScene, type ControllerFactory, type FightSetup } from './scenes/FightScene';
import { SelectScene } from './scenes/SelectScene';
import { firstPick, pickedDef, type Pick } from './scenes/wheelPick';
import { ArenaSelectScene } from './scenes/ArenaSelectScene';
import { MAX_ENTRANTS, TitleScene } from './scenes/TitleScene';
import { EntrantSelectScene, type Entrant } from './scenes/EntrantSelectScene';
import { BracketScene } from './scenes/BracketScene';
import { VersusScene } from './scenes/VersusScene';
import { ChoiceOverlay } from './scenes/ChoiceOverlay';
import { Tournament } from './model/Tournament';
import { PauseOverlay } from './scenes/PauseOverlay';
import { SidesOverlay, type SideDevice } from './scenes/SidesOverlay';
import { preloadFaces } from './view/faces';
import { loadPiuPius } from './view/specials/piuPius';
import { initAudio } from './view/AudioView';
import type { IController } from './controller/IController';
import { KeyboardController } from './controller/KeyboardController';
import { GamepadController } from './controller/GamepadController';
import { CombinedController } from './controller/CombinedController';
import { MenuInput } from './controller/MenuInput';
import { CpuController } from './controller/CpuController';
import { describe, StoryMode } from './scenes/StoryMode';
import { LocalStorageSaveRepository, SAVE_SLOTS } from './persistence/SaveRepository';
import { TrophyCabinet } from './persistence/TrophyCabinet';
import { MISSIONS } from './data/story';
import { placeOf } from './model/StoryProgress';

// ============================================================
//  Composition root: the only place concrete classes are chosen.
//  Creates the renderer and input devices, picks who fights whom
//  with which controller, and starts the loop.
// ============================================================

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const pixelRatio = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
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
const saves = new LocalStorageSaveRepository();
const trophies = new TrophyCabinet();
/** Tournaments won with whoever is in this place of ROSTER; 0 for "?". */
const winsAt = (slot: number) => (ROSTER[slot] ? trophies.of(ROSTER[slot]) : 0);
const story = new StoryMode({ scenes, saves, menuInput, player: () => anyDevice, showFight, leave: () => showTitle(true) });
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
  const demo: FightScene = new FightScene({
    fighters: lastFighters, arena: lastArena, silent: true,
    p1: (me, opp) => new CpuController(me, opp, CPU_LEVELS.hard),
    p2: (me, opp) => new CpuController(me, opp, CPU_LEVELS.hard),
    onFinished: () => demo.reset(),
  });
  title = new TitleScene(demo, menuInput(), {
    storySlots: () => Array.from({ length: SAVE_SLOTS }, (_, i) => {
      const save = saves.load(i);
      return save && { hint: describe(save), savedAt: save.savedAt, canContinue: placeOf(save) !== null, done: MISSIONS.filter((m) => save.done.includes(m.id)) };
    }),
    playStory: (slot, mission) => { title = null; story.play(slot, mission); },
    eraseStory: (slot) => saves.erase(slot),
    startVsCpu: (level) => {
      lastLevel = level;
      showSelect({
        p1: () => anyDevice, p2: (me, opp) => new CpuController(me, opp, CPU_LEVELS[level]),
        inputs: () => [menuInput()], p2Tag: 'CPU', back: () => showTitle(true),
      });
    },
    chooseSides,
    startTournament,
  }, lastLevel, skipPress, pickedDef(firstPick(0))!);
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
    wins: winsAt,
    fight: (fighters, picks) => {
      lastPicks = picks;
      lastFighters = fighters;
      showArenas(mode, fighters);
    },
    back: mode.back,
  }));
}

/** Where to fight. 2 players have to agree on it. */
function showArenas(mode: Mode, fighters: FightSetup['fighters']) {
  scenes.switchTo(new ArenaSelectScene(mode.inputs(), lastArena, {
    fight: (arena) => { lastArena = arena; startFight(mode, fighters, arena); },
    back: () => showSelect(mode),
  }));
}

function startFight(mode: Mode, fighters: FightSetup['fighters'], arena: ArenaDef) {
  const leave = [
    { label: 'Return to Character Select', run: () => showSelect(mode) },
    { label: 'Return to Main Menu', run: () => showTitle(true) },
  ];
  const again = () => { scenes.closeOverlay(); fight.reset(); };
  const fight: FightScene = new FightScene({
    fighters, arena, p1: mode.p1, p2: mode.p2,
    // the winner goes on celebrating behind the menu
    onFinished: () => scenes.openOverlay(new ChoiceOverlay('BATTLE OVER', [{ label: 'Play Again', run: again }, ...leave],
      menuInput(), true, 'after', (dt) => fight.update(dt))),
    onPause: (player) => scenes.openOverlay(new PauseOverlay(player, fight.match.fighters[player], menuInput(), {
      resume: () => scenes.closeOverlay(),
      others: [{ label: 'Restart Battle', run: again }, ...leave],
    })),
  });
  showFight(fight);
}

function showFight(fight: FightScene) {
  scenes.switchTo(fight);
  // dev builds only: tweak from the browser console, e.g. window.game.match.p2.hp = 5
  if (import.meta.env.DEV) (window as unknown as { game: FightScene }).game = fight;
}

// ---------------- tournament ----------------

/** Everyone picks a character, then the draw. `cpuLevel` null = no CPUs. `full`: its winner gets a trophy. */
function startTournament(players: number, cpuLevel: CpuLevelId | null, full: boolean) {
  title = null;
  if (cpuLevel) lastLevel = cpuLevel;
  scenes.switchTo(new EntrantSelectScene(menuInput(), players, () => pads.some((p) => p.isConnected), {
    wins: winsAt,
    done: (entrants, slots) => showBracket(cpuLevel ? [...entrants, ...cpuEntrants(MAX_ENTRANTS - players, slots)] : entrants, cpuLevel ?? 'normal', full),
    back: () => showTitle(true),
  }));
}

/** `n` different characters, none of them in `taken` (places in ROSTER). */
function cpuEntrants(n: number, taken: number[]): Entrant[] {
  const free = ROSTER.filter((_, i) => !taken.includes(i));
  return Array.from({ length: n }, () => {
    const [who] = free.splice(Math.floor(Math.random() * free.length), 1);
    return { tag: 'CPU', def: resolveVersion(who, Math.floor(Math.random() * (who.versions?.length ?? 1))), device: null };
  });
}

/** The bracket, and from it to every fight and back. */
function showBracket(entrants: Entrant[], level: CpuLevelId, full: boolean) {
  const toBracket = () => scenes.switchTo(bracket);
  const bracket = new BracketScene(menuInput(), new Tournament(entrants, Math.random), {
    fight: ({ pair }) => scenes.switchTo(new VersusScene(pair, playerDevices(), {
      start: (devices) => startTournamentFight(pair, devices, level, (winner) => { bracket.finished(winner); toBracket(); }, toBracket),
      back: toBracket,
    })),
    won: ({ def, device }) => {
      if (!full || !device) return null; // only Full counts, and only if a player wins it
      trophies.add(def.id);
      return winsAt(ROSTER.findIndex((r) => def.id === r.id || def.id.startsWith(`${r.id}-`)));
    },
    leave: () => scenes.openOverlay(new ChoiceOverlay('LEAVE TOURNAMENT?', [
      { label: 'Keep Playing', run: () => scenes.closeOverlay() },
      { label: 'Return to Main Menu', run: () => showTitle(true) },
    ], menuInput())),
    done: () => showTitle(true),
  });
  toBracket();
}

function startTournamentFight([a, b]: [Entrant, Entrant], devices: (PlayerDevice | null)[], level: CpuLevelId,
  onFinished: (winner: 0 | 1) => void, toBracket: () => void) {
  const driver = (device: PlayerDevice | null): ControllerFactory =>
    (me, opp) => device?.controller ?? new CpuController(me, opp, CPU_LEVELS[level]);
  const fight: FightScene = new FightScene({
    fighters: [a.def, a.def.id === b.def.id ? alternateColours(b.def) : b.def],
    arena: ARENAS.find((arena) => arena.id === 'tournament')!,
    p1: driver(devices[0]), p2: driver(devices[1]),
    onFinished, // back to the bracket by itself
    onPause: (player) => scenes.openOverlay(new PauseOverlay(player, fight.match.fighters[player], menuInput(), {
      resume: () => scenes.closeOverlay(),
      others: [{ label: 'Back to the Bracket', run: toBracket }], // the fight starts over from there
    })),
  });
  showFight(fight);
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

if (import.meta.env.DEV) (window as unknown as { scenes: SceneManager }).scenes = scenes; // the story's scenes, from the console

await preloadFaces();
loadPiuPius(); // no need to wait for them
showTitle(false);
const resolution = new AdaptiveResolution((scale) => renderer.setPixelRatio(pixelRatio * scale));
new GameLoop((dt) => {
  resolution.frame(dt);
  scenes.update(dt);
  keyboard.forgetPresses();
  scenes.render(renderer);
}).start();
