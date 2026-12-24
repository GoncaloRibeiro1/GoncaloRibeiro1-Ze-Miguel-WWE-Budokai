import type { ArenaId } from './arenas';
import { resolveVersion, ROSTER, type CharacterDef } from './characters';
import type { CpuLevelId } from './cpu';
import type { FurnitureKind } from './floorPlan';
import type { FootballLevelId } from './football';

// ============================================================
//  Story mode, as data: missions made of steps, played in order.
//  The game saves after every step (model/StoryProgress.ts), and
//  saves remember steps by `id`: don't rename those lightly.
//  A new mission = an entry in MISSIONS. A new kind of set for a
//  cutscene = a class in view/story/index.ts.
// ============================================================

export type CastId = 'ze' | 'joao' | 'pedro';

const kid = (id: string): CharacterDef => {
  const who = ROSTER.find((c) => c.id === id)!;
  return resolveVersion(who, who.versions!.findIndex((v) => v.id === 'kid'));
};
export const CAST: Record<CastId, CharacterDef> = { ze: kid('zemiguel'), joao: kid('joao'), pedro: kid('pedro') };

/** What the camera shows: the sofa from behind with the TV, the TV alone, or one of them up close. */
export type ShotId = 'sofa' | 'tv' | CastId;

export interface Line {
  /** null = the narrator. */
  who: CastId | null;
  text: string;
  /** Who they turn to while saying it (otherwise they keep looking at the TV). */
  to?: CastId;
  angry?: boolean;
  shot?: ShotId; // stays until another line changes it
  /** Something has to happen on the set before the next line. A cue goes without text. */
  cue?: 'tvKo';
}

export type StageId = 'sofa';

export interface CutsceneStep { kind: 'cutscene'; id: string; stage: StageId; lines: readonly Line[] }

export interface FightStep {
  kind: 'fight';
  id: string;
  /** The player is the first one. */
  fighters: readonly [CastId, CastId];
  arena: ArenaId;
  level: CpuLevelId;
  /** Where each one starts (x, z). */
  start: readonly [readonly [number, number], readonly [number, number]];
  /** A scuffle, not a contest: it's over once a punch lands, and nobody is declared the winner. No ki, no flying. */
  firstPunch?: boolean;
  /** The other one starts it: they go straight for the player. */
  attacked?: boolean;
  /** Shown big for a moment, before it starts. */
  intro?: string;
  /** Standing around, watching. */
  bystanders?: readonly Standing[];
  /** What they say afterwards. The story goes on either way. */
  won: readonly Line[];
  lost: readonly Line[];
}

/** `sits`: on the edge of the sofa, looking at the television (+z), instead of watching. */
interface Standing { who: CastId; x: number; z: number; sits?: boolean }

/** Walk through a building to fetch something, with the radar; then decide what to do with it. */
export interface ErrandStep {
  kind: 'errand';
  id: string;
  who: CastId;
  arena: ArenaId;
  start: readonly [number, number];
  fetch: FurnitureKind;
  objective: string; // on the scroll
  action: string;    // next to the button, once it's in reach
  found: string;     // shown big when they have it
  bystanders: readonly Standing[];
  intro: readonly Line[];
  /** What is chosen is saved under this step's id. */
  choice: { title: string; options: readonly { id: string; label: string }[] };
}

/** Someone to play Futebol de Cave against, and what changes with them. */
export interface FootballOpponent {
  who: CastId;
  level: FootballLevelId;
  bystanders: readonly Standing[];
  /** On the "mission failed" screen, after losing to somebody else. */
  call: string;
  /** Said when they're called. */
  called: readonly Line[];
  won: readonly Line[];
  lost: readonly Line[];
}

/** Futebol de Cave. It has to be won to go on: after losing you play again, or call one of the other opponents. */
export interface FootballStep {
  kind: 'football';
  id: string;
  player: CastId;
  /** The first one is who you start against. */
  opponents: readonly FootballOpponent[];
  /** The errand where it was decided who plays with the stick: 'keep' = the player, 'give' = the other one. */
  stick: string;
  intro: Readonly<Record<'keep' | 'give', readonly Line[]>>;
}

export type StoryStep = CutsceneStep | FightStep | ErrandStep | FootballStep;
export interface Mission { id: string; title: string; steps: readonly StoryStep[] }

const NEXT: Line = { who: null, text: 'Continua… no Futebol de Cave!' };
const CONTINUES: Line = { who: null, text: 'Continua…' };

export const MISSIONS: readonly Mission[] = [
  {
    id: 'cave', title: 'Tarde de WWE na cave',
    steps: [
      {
        kind: 'cutscene', id: 'wwe-no-sofa', stage: 'sofa',
        lines: [
          { who: null, text: 'Cave. Uma tarde qualquer, com a PS2 ligada desde o almoço.', shot: 'sofa' },
          { who: 'ze', text: 'Prepara-te, João! Vais levar com o meu especial!' },
          { who: 'joao', text: 'Especial? Tu só sabes carregar nos botões todos ao mesmo tempo.' },
          { who: 'pedro', text: 'Quem perder passa-me o comando!', to: 'joao' },
          { who: 'ze', text: 'Espera, espera… o meu comando não está a dar!', shot: 'ze' },
          { who: 'joao', text: 'Já foste!', shot: 'tv' },
          { who: null, text: '', cue: 'tvKo' },
          { who: 'joao', text: 'GANHEI! Quem é o maior? Quem é?', to: 'ze', shot: 'sofa' },
          { who: 'pedro', text: 'Ó Zé… isso foi uma tareia.', to: 'ze' },
          { who: 'ze', text: 'Não valeu! Isto é só um jogo. Na vida real não me ganhas a nada!', to: 'joao', shot: 'ze' },
          { who: 'ze', text: 'Desafio-te para um jogo de… FUTEBOL DE CAVE!', to: 'joao' },
          { who: 'joao', text: 'O quê?! Perdes e agora queres mudar de jogo?', to: 'ze', angry: true, shot: 'joao' },
          { who: 'ze', text: 'Estás é com medo de perder!', to: 'joao', shot: 'sofa' },
          { who: 'joao', text: 'Medo?! Já te mostro o medo! TOMA!', to: 'ze', angry: true, shot: 'joao' },
        ],
      },
      {
        kind: 'fight', id: 'primeiro-soco', fighters: ['ze', 'joao'], arena: 'basement', level: 'easy', firstPunch: true,
        start: [[-6, 0.45], [-3.5, 0.45]], // between the sofa and the TV
        attacked: true, intro: 'DEFENDE-TE!',
        bystanders: [{ who: 'pedro', x: -4.75, z: -1.85 }],
        won: [
          { who: 'joao', text: 'AU! Isso doeu!', angry: true },
          { who: 'ze', text: 'Tu é que começaste!' },
          { who: 'pedro', text: 'Parem com isso! Se é para resolver, é no Futebol de Cave.' },
          { who: 'joao', text: 'Está bem… Vai buscar a bola. Vais perder outra vez!' },
          NEXT,
        ],
        lost: [
          { who: 'ze', text: 'AU! Estás maluco?!', angry: true },
          { who: 'joao', text: 'Tu é que pediste!' },
          { who: 'pedro', text: 'Parem com isso! Se é para resolver, é no Futebol de Cave.' },
          { who: 'ze', text: 'Era o que eu estava a dizer! Vai buscar a bola!' },
          NEXT,
        ],
      },
    ],
  },
  {
    id: 'futebol-de-cave', title: 'Futebol de Cave',
    steps: [
      {
        kind: 'errand', id: 'buscar-o-stick', who: 'ze', arena: 'basement', start: [-4.5, 0.4], fetch: 'hockeyStick',
        objective: 'Encontra o stick!', action: 'Pegar no stick', found: 'Apanhaste o STICK DE HÓQUEI!',
        bystanders: [{ who: 'joao', x: -3, z: -1.35 }, { who: 'pedro', x: -4.75, z: -1.85 }],
        intro: [
          { who: 'joao', text: 'Já tenho a bola. Falta o stick de hóquei!' },
          { who: 'ze', text: 'Está pendurado na parede, ao fundo, depois da mesa de snooker. Eu vou lá!' },
          { who: 'pedro', text: 'Leva o radar! Quanto mais perto, mais depressa apita.' },
        ],
        choice: { title: 'QUEM JOGA COM O STICK?', options: [{ id: 'keep', label: 'Eu fico com o stick' }, { id: 'give', label: 'Dou o stick ao João' }] },
      },
      {
        kind: 'football', id: 'jogo', player: 'ze', stick: 'buscar-o-stick',
        intro: {
          keep: [
            { who: 'ze', text: 'O stick é meu! Tu jogas com os pés.' },
            { who: 'joao', text: 'Nem com isso me ganhas!' },
            { who: 'pedro', text: 'Zé, a tua baliza é a mesa de madeira. João, a tua é a de vidro. Quem marcar 3 golos ganha!' },
            { who: 'pedro', text: 'E bola que passe para o lado do sofá é fora!' },
          ],
          give: [
            { who: 'ze', text: 'Toma lá o stick. Eu ganho-te só com os pés!' },
            { who: 'joao', text: 'Vais-te arrepender disso!' },
            { who: 'pedro', text: 'Zé, a tua baliza é a mesa de madeira. João, a tua é a de vidro. Quem marcar 3 golos ganha!' },
            { who: 'pedro', text: 'E bola que passe para o lado do sofá é fora!' },
          ],
        },
        opponents: [
          {
            who: 'joao', level: 'normal', bystanders: [{ who: 'pedro', x: -3.05, z: 0.9 }],
            call: 'Chamar João',
            called: [
              { who: 'ze', text: 'João! Larga o comando e anda cá outra vez!' },
              { who: 'joao', text: 'Ainda não chegou? Está bem, vamos lá!' },
            ],
            won: [
              { who: 'ze', text: 'GOLO! GANHEI! Eu não te dizia?!' },
              { who: 'joao', text: 'Tiveste sorte… Quero a desforra!', angry: true },
              { who: 'pedro', text: 'Agora quem ganhar joga comigo!' },
              CONTINUES,
            ],
            lost: [
              { who: 'joao', text: 'GANHEI OUTRA VEZ! Na PS2 e no Futebol de Cave!' },
              { who: 'ze', text: 'Não valeu! A bola bateu na mesa!', angry: true },
              { who: 'pedro', text: 'Ó Zé… hoje não é o teu dia.' },
            ],
          },
          {
            who: 'pedro', level: 'easy', bystanders: [{ who: 'joao', x: -4.1, z: -0.74, sits: true }],
            call: 'Chamar Pedro',
            called: [
              { who: 'ze', text: 'Pedro, anda cá jogar tu!' },
              { who: 'joao', text: 'Boa sorte! Eu fico aqui no sofá a descansar.' },
              { who: 'pedro', text: 'Eu? Está bem… mas não chutes com muita força!' },
            ],
            won: [
              { who: 'ze', text: 'GOLO! GANHEI! Quem é o maior?' },
              { who: 'pedro', text: 'Oh… eu nem sei jogar a isto.' },
              { who: 'joao', text: 'Ao Pedro também eu ganhava… e sentado!' },
              CONTINUES,
            ],
            lost: [
              { who: 'pedro', text: 'GANHEI?! Eu ganhei!' },
              { who: 'joao', text: 'AHAHAH! Perdeste com o Pedro!' },
              { who: 'ze', text: 'Escorreguei! Isto não conta!', angry: true },
            ],
          },
        ],
      },
    ],
  },
];
