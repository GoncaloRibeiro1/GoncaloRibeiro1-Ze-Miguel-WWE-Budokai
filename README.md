# ze-miguel-wwe-budokai (game title: Zé Miguel WWE Budokai 3)

2.5D fighting game: a real 3D wrestling ring (Three.js) with 2D cartoon fighters
that always face the camera. The camera stays side-on to the fighters like
Dragon Ball Z Budokai 3, so side-stepping swings it around the ring.

## Run
```
npm install
npm run dev          # http://localhost:5173
npm run build        # static site in dist/ (itch.io, GitHub Pages, Netlify)
npm run build:single # one self-contained dist/index.html
```

## Where things are
The code is split into **model** (the simulation: rules only, no drawing/sound/camera),
**view** (draws and plays the model) and **data** (pure tuning tables).

| File | What it does |
|---|---|
| `src/data/config.ts` | **All the feel tuning**: speeds, camera, hit-stop, shake, ki |
| `src/data/attacks.ts` | Attack timings, damage, reach (`ATTACKS`) |
| `src/data/characters.ts` | Roster: colours, hair, size, aura. Add family here |
| `src/model/Match.ts` | One fight: both fighters, ki blasts, push-apart, KO |
| `src/model/FighterModel.ts` | Fighter state machine, physics, hits, rope rebounds |
| `src/model/events.ts` | Events the model emits (hit, rope, land, blast…) |
| `src/view/FighterView.ts` | Draws a fighter: pose blending, billboard, shadow, aura |
| `src/view/rig.ts` | 2D skeleton drawing + all poses (`POSES`) |
| `src/view/attackPoses.ts` | Which poses each attack uses |
| `src/view/FightCamera.ts` | Budokai camera (perpendicular to the fighters, zoom, shake, punch-in) |
| `src/view/ArenaView.ts` | Ring, ropes, crowd, stage, lights |
| `src/view/EffectsView.ts` | Sparks, dust, shared textures |
| `src/view/KiBlastView.ts` | Ki blast sprites + trail |
| `src/view/HudView.ts` | HP/ki bars, portraits, KO banner, screen flash |
| `src/view/ImpactView.ts` | How each moment feels: freeze-frame, slow-mo, shake, sparks, flash |
| `src/view/AudioView.ts` | All sounds (synthesised) |
| `src/core/EventBus.ts` | Typed events: the model publishes, views subscribe |
| `src/controller/IController.ts` | `Intent` (what a fighter wants) + the controller interface |
| `src/controller/KeyboardController.ts` | Keyboard → `Intent` |
| `src/controller/GamepadController.ts` | PlayStation/Xbox controller → `Intent` |
| `src/controller/CombinedController.ts` | Lets one player use keyboard or pad |
| `src/controller/CpuController.ts` | CPU opponent |
| `src/scenes/FightScene.ts` | One fight: match, views, controllers, fixed-step loop |
| `src/core/SceneManager.ts`, `Scene.ts`, `GameLoop.ts` | Scene switching and the frame loop |
| `src/main.ts` | Composition root: picks fighters and controllers, starts the loop |

Tip: in dev (`npm run dev`), type `game.match.p2.hp = 5` in the browser console to test the KO.

## Controls
Move WASD/arrows · Punch J (×3 combo) · Kick K · Ki blast L · Jump Space ·
Dash Shift · Block I (hold) · Charge O (hold).
Controller: □ punch, △ kick, ○ ki, ✕ jump, R1 dash, L1 block, R2 charge.
In the game: main menu → Controls, or the pause menu's move list.
