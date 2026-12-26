import type { ArenaId } from './arenas';
import { resolveVersion, ROSTER, type CharacterDef } from './characters';
import type { Lesson } from './controls';
import type { CpuLevelId } from './cpu';
import type { FurnitureKind } from './floorPlan';
import type { FootballLevelId } from './football';
import { DRIVEWAY } from './garden';
import { FOR_SCHOOL, type Outfit, type SetId, type TableItem } from './storySets';

// ============================================================
//  Story mode, as data: missions made of steps, played in order.
//  The game saves after every step (model/StoryProgress.ts), and
//  saves remember steps by `id`: don't rename those lightly.
//  A new mission = an entry in MISSIONS. A new room for a cutscene =
//  an entry in data/storySets.ts; a new kind of set = a class in
//  view/story/index.ts.
// ============================================================

export type CastId = 'ze' | 'joao' | 'pedro' | 'natalia' | 'zeaugusto';

const adult = (id: string): CharacterDef => ROSTER.find((c) => c.id === id)!;
const kid = (id: string): CharacterDef => {
  const who = ROSTER.find((c) => c.id === id)!;
  return resolveVersion(who, who.versions!.findIndex((v) => v.id === 'kid'));
};
export const CAST: Record<CastId, CharacterDef> = { ze: kid('zemiguel'), joao: kid('joao'), pedro: kid('pedro'), natalia: adult('natalia'), zeaugusto: adult('zeaugusto') };

/** What the camera shows, or one of them up close. Which ones there are depends on the set. black: nothing, the picture fades out. */
export type ShotId = 'sofa' | 'tv' | 'wide' | 'stairs' | 'door' | 'trousers' | 'gate' | 'black' | CastId;

/** Someone walks from spot to spot (x, z) in a cutscene. `after`: seconds they wait first. `gone`: out of the picture at the end. */
export interface Walk { who: CastId; to: readonly (readonly [number, number])[]; after?: number; gone?: boolean }

export interface Line {
  /** null = the narrator. */
  who: CastId | null;
  text: string;
  /** Who they turn to while saying it (otherwise they keep looking at the TV). */
  to?: CastId;
  angry?: boolean;
  shot?: ShotId; // stays until another line changes it
  /** Something has to happen on the set before the next line. A cue goes without text. */
  cue?: 'tvKo' | 'act';
  /** Starts with the line. With the cue 'act', the next line waits until they are there. */
  walk?: readonly Walk[];
  /** The same, for the car (sets with one). */
  car?: CarAct;
}

/** door: the passenger's opens. passenger / driver: gets in, and shuts it. start: the engine. gate: the garden's gate opens. */
export type CarAct = 'door' | 'passenger' | 'driver' | 'start' | 'gate';

export type StageId = 'sofa' | SetId;

export interface CutsceneStep { kind: 'cutscene'; id: string; stage: StageId; lines: readonly Line[] }

export interface FightStep {
  kind: 'fight';
  id: string;
  /** The buttons it's played with, shown big before it starts. Only for something new. */
  teaches?: Lesson;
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

/** `sits`: on the edge of the sofa, looking at the television (+z), instead of watching.
 *  `calm`: arms down, not ready for a fight. */
interface Standing { who: CastId; x: number; z: number; sits?: boolean; calm?: boolean }

/** Walk through a building to fetch something, with the radar; then take it somewhere, or decide what to do with it. */
export interface ErrandStep {
  kind: 'errand';
  id: string;
  /** The buttons it's played with, shown big before it starts. Only for something new. */
  teaches?: Lesson;
  who: CastId;
  wears?: Outfit;
  arena: ArenaId;
  start: readonly [number, number];
  /** Towards where (default: +x). */
  facing?: readonly [number, number];
  fetch: FurnitureKind;
  /** Where they have to go for it, when it isn't its middle. It stays where it is. */
  spot?: readonly [number, number];
  objective: string; // on the scroll
  action: string;    // next to the button, once it's in reach
  found: string;     // shown big when they have it
  /** It's something they open, not something they pick up. */
  opens?: boolean;
  bystanders: readonly Standing[];
  intro: readonly Line[];
  /** It has to be taken to another piece of furniture: this is what it looks like on the way, and on the dining table. */
  deliver?: { item: TableItem; to: FurnitureKind; objective: string; action: string; done: string };
  /** The others, carrying things to the table meanwhile. */
  helpers?: readonly HelperDef[];
  /** What is chosen is saved under this step's id. */
  choice?: { title: string; options: readonly { id: string; label: string }[] };
}

/** Fetches one thing after the other (from and to: where they stand for it), then waits at `rest`. */
export interface HelperDef {
  who: CastId;
  start: readonly [number, number];
  trips: readonly { item: TableItem; from: readonly [number, number]; to: readonly [number, number] }[];
  rest: readonly [number, number];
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
  /** The buttons it's played with, shown big before it starts. Only for something new. */
  teaches?: Lesson;
  player: CastId;
  /** The first one is who you start against. */
  opponents: readonly FootballOpponent[];
  /** The errand where it was decided who plays with the stick: 'keep' = the player, 'give' = the other one. */
  stick: string;
  intro: Readonly<Record<'keep' | 'give', readonly Line[]>>;
}

/** Drive through the town (data/town.ts) from the garden to the school, before its bell rings (BELL in data/drive.ts). Late: they do it again. */
export interface DriveStep {
  kind: 'drive';
  id: string;
  teaches?: Lesson;
  driver: CastId;
  passenger: CastId;
  objective: string; // on the scroll
  done: string;      // shown big on arrival
  tooLate: string;   // …or when the bell rings
  /** Said at the school: without having hit anything hard, or after a bump or two. */
  clean: readonly Line[];
  bumped: readonly Line[];
  /** Said when the bell rings first. */
  late: readonly Line[];
}

export type StoryStep = CutsceneStep | FightStep | ErrandStep | FootballStep | DriveStep;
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
        teaches: {
          title: 'COMO LUTAR',
          buttons: [
            { control: 'move', does: 'Mover' },
            { control: 'punch', does: 'Soco', note: 'Um que acerte acaba a luta' },
            { control: 'kick', does: 'Pontapé', note: 'Magoa, mas não acaba a luta' },
            { control: 'block', does: 'Defender', note: 'Segura o botão' },
            { control: 'dash', does: 'Investida', note: 'Para o lado ou para trás, desvia' },
            { control: 'jump', does: 'Saltar' },
          ],
        },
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
        teaches: {
          title: 'USA O RADAR',
          buttons: [
            { control: 'move', does: 'Andar' },
            { control: 'punch', does: 'Pegar', note: 'Quando estiveres ao pé do stick' },
          ],
          tip: 'A luz laranja no radar é o que procuras. Quanto mais perto, mais depressa apita!',
        },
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
        teaches: {
          title: 'FUTEBOL DE CAVE',
          buttons: [
            { control: 'move', does: 'Mover e apontar' },
            { control: 'kick', does: 'Chutar', note: 'Segura para chutar com mais força' },
            { control: 'punch', does: 'Carrinho', note: 'Quando alguém tiver 2 golos, se não estiveres a ganhar' },
          ],
        },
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
  {
    id: 'calcas-castanhas', title: 'As calças castanhas',
    steps: [
      {
        kind: 'cutscene', id: 'chamada-para-jantar', stage: 'stairs',
        lines: [
          { who: null, text: 'O jogo acabou. E das escadas já vem um cheirinho bom…', shot: 'wide' },
          { who: 'natalia', text: 'Meninos! O jantar está quase pronto!', shot: 'stairs', walk: [{ who: 'natalia', to: [[1, -1.45]] }] },
          { who: 'joao', text: 'Só mais um jogo, mãe!', to: 'natalia', shot: 'wide' },
          { who: 'natalia', text: 'Nem mais um! Já para cima, que ainda falta pôr a mesa.', to: 'joao', angry: true, shot: 'stairs' },
          { who: 'ze', text: 'E o que é o jantar?', to: 'natalia', shot: 'ze' },
          { who: 'natalia', text: 'Sobes e já vês!', to: 'ze', shot: 'stairs' },
          { who: 'pedro', text: 'O último a chegar lava a loiça!', to: 'ze', shot: 'wide' },
          { who: null, text: '', cue: 'act', walk: [
            { who: 'natalia', to: [[1, -4.15]], gone: true },
            { who: 'pedro', to: [[0.6, -0.9], [1, -1.7], [1, -4.15]], after: 0.5, gone: true },
            { who: 'joao', to: [[1, -0.6], [1, -4.15]], after: 1.1, gone: true },
            { who: 'ze', to: [[0.8, -0.6], [1, -1.7], [1, -4.15]], after: 1.5, gone: true },
          ] },
        ],
      },
      {
        kind: 'errand', id: 'por-a-mesa', who: 'ze', arena: 'house', start: [4.3, 1.5], facing: [0, 1], fetch: 'hobCounter',
        teaches: {
          title: 'PÔR A MESA',
          buttons: [
            { control: 'move', does: 'Andar' },
            { control: 'punch', does: 'Pegar e pousar', note: 'O mesmo botão para as duas coisas' },
          ],
          tip: 'Primeiro o radar leva-te aos pratos. Depois, à mesa!',
        },
        objective: 'Vai buscar os pratos ao armário!', action: 'Tirar os pratos', found: 'Apanhaste os PRATOS!',
        deliver: { item: 'plates', to: 'diningTable', objective: 'Leva os pratos para a mesa!', action: 'Pôr os pratos', done: 'MESA POSTA!' },
        bystanders: [{ who: 'natalia', x: 5.13, z: 4.05, calm: true }],
        helpers: [
          { who: 'joao', start: [2.5, 1.5], rest: [1.15, 7.6],
            trips: [{ item: 'glasses', from: [2.65, 3.2], to: [0.95, 4.5] }, { item: 'jug', from: [2.65, 3.2], to: [0.95, 5.8] }] },
          { who: 'pedro', start: [3.4, 1.4], rest: [0.4, 8.2],
            trips: [{ item: 'cutlery', from: [2.65, 4], to: [0.95, 5.8] }, { item: 'bread', from: [2.65, 4], to: [0.95, 4.5] }] },
        ],
        intro: [
          { who: 'natalia', text: 'Toca a pôr a mesa! João, os copos. Pedro, os talheres.' },
          { who: 'natalia', text: 'Zé, tu levas os pratos. Estão no armário, por cima do fogão.' },
          { who: 'ze', text: 'Porque é que o mais pesado é sempre para mim?' },
          { who: 'joao', text: 'Leva o radar, não te vás perder na cozinha!' },
        ],
      },
      {
        kind: 'cutscene', id: 'jantar', stage: 'dinner',
        lines: [
          { who: null, text: 'Todos à mesa. Durante uns minutos, só se ouvem os garfos.', shot: 'wide' },
          { who: 'zeaugusto', text: 'Então, como é que correu essa tarde?' },
          { who: 'joao', text: 'Ganhei ao Zé na PS2!', to: 'zeaugusto' },
          { who: 'ze', text: 'E no Futebol de Cave, quem é que ganhou? Hã?', to: 'joao' },
          { who: 'natalia', text: 'Zé, já te deixei a roupa de amanhã em cima da cadeira.', to: 'ze', shot: 'natalia' },
          { who: 'ze', text: 'Que roupa?', to: 'natalia', shot: 'ze' },
          { who: 'natalia', text: 'As calças castanhas. Ficam-te tão bem!', to: 'ze', shot: 'natalia' },
          { who: 'ze', text: 'AS CASTANHAS?! Nem pensar! Eu não vou de calças castanhas para a escola!', to: 'natalia', angry: true, shot: 'ze' },
          { who: 'pedro', text: 'AHAHAH! Calças castanhas!', to: 'ze', shot: 'wide' },
          { who: 'natalia', text: 'São novas, são quentinhas e vais com elas.', to: 'ze', shot: 'natalia' },
          { who: 'ze', text: 'Vai-se rir a escola toda! Eu quero levar as azuis!', to: 'natalia', angry: true, shot: 'ze' },
          { who: 'zeaugusto', text: 'As azuis estão para lavar. Ouve a tua mãe.', to: 'ze', shot: 'zeaugusto' },
          { who: 'ze', text: 'Mas, ó pai…', to: 'zeaugusto', shot: 'ze' },
          { who: 'zeaugusto', text: 'Não há mas nem meio mas! Amanhã levas as calças castanhas e acabou a conversa!', to: 'ze', angry: true, shot: 'zeaugusto' },
          { who: 'natalia', text: 'E agora come, que isso arrefece.', to: 'ze', shot: 'wide' },
          { who: 'ze', text: 'Isto não fica assim…', angry: true, shot: 'ze' },
        ],
      },
      {
        kind: 'cutscene', id: 'a-porta-de-casa', stage: 'frontDoor',
        lines: [
          { who: null, text: 'No dia seguinte, às oito da manhã…', shot: 'black' },
          { who: 'ze', text: 'Não acredito nisto…', angry: true, shot: 'trousers' },
          { who: 'ze', text: 'Castanhas. CASTANHAS!', angry: true, shot: 'ze' },
          { who: 'natalia', text: 'Estás tão bonito! Vá, despacha-te, que ainda chegas tarde à escola.', to: 'ze', shot: 'wide' },
          { who: 'zeaugusto', text: 'Vês? Não custou nada.', to: 'ze' },
          { who: 'ze', text: 'O primeiro que se rir leva com o meu especial!', angry: true, shot: 'door', walk: [{ who: 'ze', to: [[0.1, -10.3]] }] },
        ],
      },
      {
        kind: 'errand', id: 'sair-de-casa', who: 'ze', wears: FOR_SCHOOL, arena: 'garden', start: [6.6, -9.3], facing: [-1, 0],
        fetch: 'estateCar', spot: DRIVEWAY.passengerDoor,
        objective: 'Entra no carro!', action: 'Entrar no carro', found: 'PARA A ESCOLA!', opens: true,
        bystanders: [],
        intro: [
          { who: 'zeaugusto', text: 'Zé, vai andando para o carro, que hoje levo-te eu à escola!' },
          { who: 'ze', text: 'De carro? Boa… assim ninguém me vê com isto vestido.' },
        ],
      },
      {
        kind: 'cutscene', id: 'a-caminho-da-escola', stage: 'car',
        lines: [
          { who: 'ze', text: 'Vou à frente!', shot: 'wide', car: 'door' },
          { who: null, text: '', cue: 'act', walk: [{ who: 'ze', to: [[-1.25, -7.1]], gone: true }] },
          { who: null, text: '', cue: 'act', car: 'passenger' },
          { who: 'natalia', text: 'Boa escola, filho! E não sujes as calças!', shot: 'natalia' },
          { who: 'zeaugusto', text: 'Já cá vou, já cá vou! Onde é que eu pus as chaves?', shot: 'wide', walk: [{ who: 'zeaugusto', to: [[1.4, -9.8], [-2.6, -9.9], [-4, -9.4], [-4, -7.2]], gone: true }] },
          { who: null, text: '', cue: 'act' },
          { who: null, text: '', cue: 'act', car: 'driver' },
          { who: 'ze', text: 'Ó pai, deixas-me antes da escola? Eu faço o resto a pé…', shot: 'zeaugusto' },
          { who: 'zeaugusto', text: 'Nem penses! Vou deixar-te mesmo à porta, para toda a gente ver essas calças!' },
          { who: null, text: '', cue: 'act', shot: 'gate', car: 'start' },
          { who: null, text: '', cue: 'act', car: 'gate' },
        ],
      },
      {
        kind: 'drive', id: 'ate-a-escola', driver: 'zeaugusto', passenger: 'ze',
        teaches: {
          title: 'AO VOLANTE',
          buttons: [
            { control: 'gas', does: 'Acelerar' },
            { control: 'brake', does: 'Travar', note: 'Parado, faz marcha atrás' },
            { control: 'steer', does: 'Virar' },
            { control: 'drift', does: 'Drift', note: 'Mantém carregado enquanto viras' },
          ],
          tip: 'Segue as setas azuis e chega à escola antes do toque!',
        },
        objective: 'Chega à escola antes do toque!', done: 'CHEGÁMOS!', tooLate: 'JÁ TOCOU!',
        clean: [
          { who: 'zeaugusto', text: 'Cá estamos! E nem um risco no carro.' },
          { who: 'ze', text: 'Está tanta gente à porta… Isto vai ser um dia muito, muito comprido.' },
          CONTINUES,
        ],
        late: [
          { who: 'ze', text: 'Já tocou… Que pena! Então podemos voltar para casa?' },
          { who: 'zeaugusto', text: 'Nem penses! Vamos lá outra vez, e agora sem engonhar!' },
        ],
        bumped: [
          { who: 'ze', text: 'Ó pai… acho que ficou um bocado do carro lá atrás.' },
          { who: 'zeaugusto', text: 'Nem uma palavra à tua mãe! Vá, toca a sair, que está quase a tocar.', angry: true },
          { who: 'ze', text: 'Está tanta gente à porta… Isto vai ser um dia muito, muito comprido.' },
          CONTINUES,
        ],
      },
    ],
  },
];
