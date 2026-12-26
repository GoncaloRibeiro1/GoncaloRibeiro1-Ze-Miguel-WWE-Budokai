import type { MenuInput } from '../controller/MenuInput';
import { CpuController } from '../controller/CpuController';
import { FootballCpu } from '../controller/FootballCpu';
import type { IController } from '../controller/IController';
import { NoKi } from '../controller/NoKi';
import type { SceneManager } from '../core/SceneManager';
import { ARENAS } from '../data/arenas';
import type { Lesson } from '../data/controls';
import { CPU_LEVELS } from '../data/cpu';
import { FOOTBALL_LEVELS } from '../data/football';
import { CAST, type CutsceneStep, type DriveStep, type ErrandStep, type FightStep, type FootballOpponent, type FootballStep, type Line, type Mission } from '../data/story';
import { advance, newStory, placeOf, replay, type Outcome, type StorySave } from '../model/StoryProgress';
import { SAVE_SLOTS, type ISaveRepository } from '../persistence/SaveRepository';
import { storySfx } from '../view/AudioView';
import { toast } from '../view/toast';
import { ChoiceOverlay } from './ChoiceOverlay';
import { CutsceneScene, DialogueOverlay } from './CutsceneScene';
import { DriveScene } from './DriveScene';
import { ErrandScene } from './ErrandScene';
import { FightScene } from './FightScene';
import { FootballScene } from './FootballScene';
import { LessonOverlay } from './LessonOverlay';
import { PauseOverlay } from './PauseOverlay';

// ============================================================
//  Runs the story: which step comes next, and saving after each
//  one. The missions are in data/story.ts.
// ============================================================

/** Supplied by main.ts, which knows the devices and the other screens. */
export interface StoryDeps {
  scenes: SceneManager;
  saves: ISaveRepository;
  menuInput: () => MenuInput;
  player: () => IController;
  /** Enter: it isn't part of what a controller says. */
  showFight(fight: FightScene): void;
  leave(): void;
}

/** One line about a save, for the menu. */
export const describe = (save: StorySave) => {
  const place = placeOf(save), when = new Date(save.savedAt).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return `${place ? `${place.number}. ${place.mission.title}` : 'Everything finished so far!'}\n${when}`;
};

export class StoryMode {
  private slot = 0;
  private save!: StorySave;

  constructor(private deps: StoryDeps) {}

  /** Go on in this slot, or start in it if it's empty. `mission`: play that one again from the start. */
  play(slot: number, mission?: string) {
    this.slot = slot;
    this.save = this.deps.saves.load(slot) ?? newStory(Date.now());
    if (mission) this.save = replay(this.save, mission, Date.now());
    this.store();
    this.playStep();
  }

  private store() { toast(this.deps.saves.save(this.slot, this.save) ? 'Game saved' : 'The game could not be saved!'); }

  private playStep() {
    const place = placeOf(this.save);
    if (!place) { this.deps.leave(); return; }
    const { step } = place;
    switch (step.kind) {
      case 'cutscene': this.playCutscene(step); break;
      case 'fight': this.playFight(step); this.teach(step.teaches); break;
      case 'errand': this.playErrand(step); break;
      case 'football': this.playFootball(step, step.opponents[0], step.intro[this.stickChoice(step)], step.teaches); break;
      case 'drive': this.playDrive(step, step.teaches); break;
    }
  }

  private finished(outcome?: Outcome) {
    const mission = placeOf(this.save)!.mission;
    this.save = advance(this.save, Date.now(), outcome);
    this.store();
    if (placeOf(this.save)?.mission === mission) this.playStep(); else this.missionComplete(mission);
  }

  private missionComplete(mission: Mission) {
    const { scenes, menuInput, leave } = this.deps;
    scenes.openOverlay(new ChoiceOverlay('MISSION COMPLETE!', [
      ...(placeOf(this.save) ? [{ label: 'Next Mission', run: () => this.playStep() }] : []),
      { label: 'Return to Main Menu', run: leave },
      { label: 'Play It Again', run: () => this.play(this.slot, mission.id) },
    ], menuInput()));
  }

  private playCutscene(step: CutsceneStep) {
    const { scenes, menuInput } = this.deps;
    scenes.switchTo(new CutsceneScene(step, menuInput(), () => this.finished(), () => this.pause({ label: 'Skip Scene', run: () => this.finished() })));
  }

  /** `own`: what this kind of scene adds. */
  private pause(...own: { label: string; run: () => void }[]) {
    const { scenes, menuInput, leave } = this.deps;
    scenes.openOverlay(new ChoiceOverlay('PAUSE', [
      { label: 'Continue', run: () => scenes.closeOverlay() },
      ...own,
      { label: 'Save Game', run: () => this.chooseSlot(() => this.pause(...own)) },
      { label: 'Return to Main Menu', run: leave },
    ], menuInput()));
  }

  /** Lines over the scene that has just been set up; it starts once they're said. */
  private talk(lines: readonly Line[], then: () => void) {
    const { scenes, menuInput } = this.deps;
    scenes.openOverlay(new DialogueOverlay(lines, menuInput(), then));
  }

  /** Then the scene that has just been set up starts. Nothing to teach: straight away. */
  private teach(lesson?: Lesson) {
    const { scenes, menuInput, player } = this.deps, start = () => scenes.closeOverlay();
    if (lesson) scenes.openOverlay(new LessonOverlay(lesson, menuInput(), player(), start)); else start();
  }

  private playErrand(step: ErrandStep) {
    const { scenes, menuInput, player } = this.deps;
    scenes.switchTo(new ErrandScene(step, player(), {
      found: () => {
        const { choice } = step;
        if (!choice) { this.finished(); return; }
        scenes.openOverlay(new ChoiceOverlay(choice.title, choice.options.map(({ id, label }) => ({ label, run: () => this.finished({ chosen: id }) })), menuInput(), true));
      },
      pause: () => this.pause(),
    }));
    this.talk(step.intro, () => this.teach(step.teaches));
  }

  private playDrive(step: DriveStep, lesson?: Lesson) {
    const { scenes, player } = this.deps;
    scenes.switchTo(new DriveScene(step, player(), {
      arrived: (clean) => this.talk(clean ? step.clean : step.bumped, () => this.finished()),
      late: () => this.talk(step.late, () => {
        const { menuInput, leave } = this.deps;
        scenes.openOverlay(new ChoiceOverlay('MISSION FAILED', [
          { label: 'Tentar outra vez', run: () => this.playDrive(step) },
          { label: 'Return to Main Menu', run: leave },
        ], menuInput(), true, 'failed'));
        storySfx.failed();
      }),
      pause: () => this.pause({ label: 'Restart Drive', run: () => this.playDrive(step) }),
    }));
    this.teach(lesson);
  }

  private stickChoice(step: FootballStep) { return this.save.chosen?.[step.stick] === 'give' ? 'give' : 'keep'; }

  /** `lines`: said before it starts; none when it's just being played again. */
  private playFootball(step: FootballStep, rival = step.opponents[0], lines?: readonly Line[], lesson?: Lesson) {
    const { scenes, player } = this.deps, choice = this.stickChoice(step);
    scenes.switchTo(new FootballScene({
      players: [CAST[step.player], CAST[rival.who]],
      tools: choice === 'keep' ? ['stick', 'feet'] : ['feet', 'stick'],
      p1: player(), p2: (match) => new FootballCpu(match, 1, FOOTBALL_LEVELS[rival.level]),
      bystanders: rival.bystanders.map(({ who, ...where }) => ({ def: CAST[who], ...where })),
      onFinished: (winner) => {
        if (winner === 0) this.talk(rival.won, () => this.finished({ won: true, chosen: rival.who }));
        else this.talk(rival.lost, () => this.footballLost(step, rival));
      },
      onPause: () => this.pause({ label: 'Restart Match', run: () => this.playFootball(step, rival) }),
    }));
    if (lines) this.talk(lines, () => this.teach(lesson));
  }

  /** The story doesn't go on until it's won: the same one again, or somebody else. */
  private footballLost(step: FootballStep, rival: FootballOpponent) {
    const { scenes, menuInput } = this.deps;
    scenes.openOverlay(new ChoiceOverlay('MISSION FAILED', [
      { label: 'Desforra', run: () => this.playFootball(step, rival) },
      ...step.opponents.filter((o) => o !== rival).map((o) => ({ label: o.call, run: () => this.playFootball(step, o, o.called) })),
    ], menuInput(), true, 'failed'));
    storySfx.failed();
  }

  private playFight(step: FightStep) {
    const { scenes, menuInput, leave, player, showFight } = this.deps;
    const [me, them] = step.fighters.map((who) => CAST[who]), plain = !!step.firstPunch;
    const fight: FightScene = new FightScene({
      fighters: plain ? [{ ...me, canFly: false }, { ...them, canFly: false }] : [me, them],
      arena: ARENAS.find((a) => a.id === step.arena)!,
      p1: () => (plain ? new NoKi(player()) : player()),
      p2: (f, opp) => { const cpu = new CpuController(f, opp, CPU_LEVELS[step.level]); if (step.attacked) cpu.rush(); return plain ? new NoKi(cpu) : cpu; },
      rules: { firstPunch: step.firstPunch, start: step.start },
      intro: step.intro,
      bystanders: step.bystanders?.map(({ who, x, z }) => ({ def: CAST[who], x, z })),
      onFinished: (winner) => scenes.openOverlay(new DialogueOverlay(winner === 0 ? step.won : step.lost, menuInput(), () => this.finished({ won: winner === 0 }))),
      onPause: () => pause(),
    });
    const pause = () => scenes.openOverlay(new PauseOverlay(0, fight.match.fighters[0], menuInput(), {
      resume: () => scenes.closeOverlay(),
      others: [
        { label: 'Restart Battle', run: () => this.playFight(step) },
        { label: 'Save Game', run: () => this.chooseSlot(pause) },
        { label: 'Return to Main Menu', run: leave },
      ],
    }));
    showFight(fight);
  }

  /** Keep a copy in another slot, and go on in that one. `back`: to the pause menu. */
  private chooseSlot(back: () => void) {
    const { scenes, saves, menuInput } = this.deps;
    const write = (slot: number) => { this.slot = slot; this.save = { ...this.save, savedAt: Date.now() }; this.store(); back(); };
    scenes.openOverlay(new ChoiceOverlay('SAVE GAME', [
      { label: 'Back', run: back },
      ...Array.from({ length: SAVE_SLOTS }, (_, slot) => {
        const other = slot !== this.slot && saves.load(slot);
        return {
          label: `Slot ${slot + 1}${slot === this.slot ? ' (this one)' : other ? '' : ' (empty)'}`,
          run: () => {
            if (!other) { write(slot); return; }
            scenes.openOverlay(new ChoiceOverlay(`OVERWRITE SLOT ${slot + 1}?`, [
              { label: 'No', run: () => this.chooseSlot(back) },
              { label: 'Yes', run: () => write(slot) },
            ], menuInput()));
          },
        };
      }),
    ], menuInput()));
  }
}
