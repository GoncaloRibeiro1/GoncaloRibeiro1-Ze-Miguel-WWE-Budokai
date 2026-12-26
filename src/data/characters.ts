import { TRANSFORM } from './config';
import type { SpecialId } from './specials';

// ============================================================
//  Roster. Add family members here: copy an entry, change the
//  colours / hair / bulk. `face` replaces the drawn head with pictures.
//  Someone with several versions (Kid / Teen / Adult) is ONE entry
//  with a `versions` list: each one only says what it changes.
// ============================================================

/** Head pictures in public/faces/: head, hair and neck on a transparent background, neck touching the bottom edge. */
export interface Face {
  side: string;             // facing RIGHT (mirrored when needed): the fighter's head
  asleep?: string;          // `side` with the eyes closed, for a special that needs it
  front?: string;           // wheel and health bar; without it they use `side`
  back?: string;            // from behind, for the story's cutscenes
  size?: number;            // 1 = normal; bigger if the hair takes up a lot of the picture
  drop?: number;            // long hair: part of the side picture that hangs below the neck (0.15 = the bottom 15%)
}

/** Ring gear. A look with gear gets the detailed, muscular body (view/muscleBody.ts) in short trunks. */
export interface Gear {
  kneePads: string;
  trim: string;             // edges of the trunks and knee pads
  laces: string;
  elbowPad?: string;        // on the near arm
  emblem?: string;          // tiger mark on the trunks, in this colour
}

/** Everyday clothes. A look with an outfit gets the detailed clothed body (view/clothedBody.ts): `top` jumper or shirt, `pants` trousers, `boots` shoes. */
export interface Outfit {
  sleeves: 'long' | 'short' | 'none'; // none = a sports vest
  puff?: boolean;           // short sleeves only: balloon sleeves down to the elbow
  trim: string;             // cuffs, hem and the second colour of the print
  print?: 'stripes' | 'hoops' | 'diamonds' | 'dashes' | 'lace' | 'nordic' | 'snow' | 'ruffle' | 'aefeup' | 'boca' | 'porto' | 'firs' | 'f1' | 'basket' | 'amarante' | 'amarante-home' | 'race' | 'merry-script' | 'barca' | 'hivis' | 'drape' | 'halfzip' | 'leixoes' | 'shirt' | 'dobok' | 'heart' | 'robe' | 'trees' | 'merry' | 'ninja' | 'pirate'; // drawn by view/prints.ts
  jacket?: string;          // worn open over the top
  jacketTrim?: string;
  shorts?: boolean;         // the trousers end above the knee, with white socks
  number?: { text: string; color: string }; // on the near leg of the shorts
  wristband?: string;       // tennis wristband on the near arm (short sleeves only)
  skirt?: string;           // long skirt in this colour, over the legs
  skirtHem?: string;        // coloured band near the bottom of the skirt
  sash?: string;            // martial arts belt in this colour, knotted at the front
  barefoot?: boolean;       // `boots` is then the skin colour
  flag?: { color: string; marks: string }; // the 44 flag tied around the waist, open at the front
  under?: string;           // a t-shirt under the jumper: seen at the neck and just below the hem
  belly?: number;           // 0 = flat, 8 = a proud one, 20 = very round
  scarf?: { color: string; marks: string }; // football scarf, both ends hanging down the chest
  tie?: { color: string; marks: string; pattern: 'stripes' | 'dots' };
  costume?: Costume;
}

/** Fancy dress: extra pieces over the everyday clothes (view/costumePieces.ts). */
export interface Costume {
  armband?: boolean;        // cloth in the sash's colour, tied round the near arm
  sword?: string;           // katana tucked into the belt, with this grip
  forearms?: string;        // with a jacket: its sleeves stop at the elbow, these ones carry on
  hook?: boolean;           // pirate's hook instead of the near hand
  skulls?: boolean;         // skulls and crossbones all over the trousers
  waistcoat?: string;       // buttoned under the jacket
  tails?: boolean;          // the jacket is a tailcoat
  cane?: string;            // walking stick in the far hand
}

/** An animal standing on two legs: fur, paws and a tail (view/furBody.ts). The coat colour is the look's `skin`. */
export interface Fur {
  light: string;            // chest and highlights
  paws: string;
  bandana?: string;         // player 2 gets one when both pick the same animal
}

/** Look (colours / style): this is where characters differ visually. Drawn by view/rig.ts. */
export interface Look {
  skin: string;
  top: string;              // gi / shirt colour (use skin colour + shirtless for bare chest)
  shirtless?: boolean;
  legs: 'pants' | 'trunks';
  pants: string;
  belt: string;
  boots: string;
  wrist: string;
  hair: 'spiky' | 'bald' | 'long' | 'mohawk' | 'short';
  hairColor: string;
  mask?: string;            // luchador mask colour
  maskTrim?: string;
  gear?: Gear;
  outfit?: Outfit;
  fur?: Fur;
  face?: Face;              // pictures instead of the drawn head (hair and mask are then ignored)
  bulk: number;             // 1 = normal, 1.25 = big wrestler
  height?: number;          // drawn size, 1 = normal (max), 0.8 = kid. Looks only: hitboxes don't change
}

/**
 * How a character differs from the standard fighter: multipliers on the base
 * numbers in config.ts (1 = standard, the default). Retuning config.ts moves
 * everyone, and each character keeps its relative identity.
 */
export interface StatMods {
  speed?: number;      // walk, fly and both dashes
  power?: number;      // damage dealt
  toughness?: number;  // max hp
  jump?: number;       // jump HEIGHT (1.2 = 20% higher)
  ki?: number;         // ki charge rate
}

export interface CharacterDef {
  id: string;
  name: string;
  aura: number;        // ki aura / blast colour (hex)
  special: SpecialId;  // special attack (data/specials.ts)
  canFly: boolean;     // ascend / descend buttons work (Budokai-style flight)
  stats?: StatMods;    // leave out for a standard fighter
  juice?: boolean;     // a child (or the dog): Leo's special serves juice instead of vodka and beer
  form?: CharacterDef; // who they turn into in the middle of a fight, with a full ki bar
  look: Look;
}

/** One version of a character. Anything left out is the same as in the main entry. */
export interface CharacterVersion {
  id: string;
  label: string;       // shown between the ◀ ▶ arrows
  main?: boolean;      // the one highlighted first (otherwise the first in the list)
  name?: string;
  aura?: number;
  special?: SpecialId;
  canFly?: boolean;
  stats?: StatMods;    // added over the main entry's stats
  juice?: boolean;
  look?: Partial<Look>;
  becomes?: string;    // id of the version they can transform into during a fight
}

/** A slot on the character select wheel. */
export interface RosterEntry extends CharacterDef { versions?: CharacterVersion[] }

/** The fighter you get for version `i` of a character (or the character itself, if it has no versions). */
export function resolveVersion(entry: RosterEntry, i: number): CharacterDef {
  const { versions, ...base } = entry;
  const v = versions?.[i];
  if (!v) return base;
  return {
    id: `${base.id}-${v.id}`,
    name: v.name ?? base.name,
    aura: v.aura ?? base.aura,
    special: v.special ?? base.special,
    canFly: v.canFly ?? base.canFly,
    stats: { ...base.stats, ...v.stats },
    juice: v.juice ?? base.juice,
    look: { ...base.look, ...v.look },
    form: v.becomes ? stronger(resolveVersion(entry, versions!.findIndex((o) => o.id === v.becomes))) : undefined,
  };
}

/** What a transformation adds to whoever they turn into. */
const stronger = (def: CharacterDef): CharacterDef =>
  ({ ...def, stats: { ...def.stats, power: (def.stats?.power ?? 1) * TRANSFORM.power, speed: (def.stats?.speed ?? 1) * TRANSFORM.speed } });

export const mainVersion = (entry: RosterEntry) => Math.max(0, entry.versions?.findIndex((v) => v.main) ?? 0);

/** Same fighter on both sides: player 2 gets other clothes, so you can tell them apart. */
export function alternateColours(def: CharacterDef): CharacterDef {
  const l = def.look;
  return {
    ...def,
    id: `${def.id}-alt`,
    form: def.form && alternateColours(def.form),
    look: {
      ...l,
      top: l.shirtless ? l.top : l.outfit?.skirt || l.outfit?.shorts || l.outfit?.print === 'shirt' ? recolour(l.top) : swapChannels(l.top),
      pants: swapChannels(l.pants), belt: swapChannels(l.belt), boots: l.outfit?.barefoot ? l.boots : swapChannels(l.boots), wrist: swapChannels(l.wrist),
      gear: l.gear && { ...l.gear, kneePads: swapChannels(l.gear.kneePads), trim: swapChannels(l.gear.trim) },
      outfit: l.outfit && { ...l.outfit, trim: isDark(l.top) ? recolour(l.outfit.trim) : swapChannels(l.outfit.trim), skirt: l.outfit.skirt && PINK, sash: l.outfit.sash && '#2458c8', flag: l.outfit.flag && { ...l.outfit.flag, color: swapChannels(l.outfit.flag.color) }, wristband: l.outfit.wristband && swapChannels(l.outfit.wristband), jacket: l.outfit.jacket && recolour(l.outfit.jacket),
        tie: l.outfit.tie && { ...l.outfit.tie, color: swapChannels(l.outfit.tie.color) },
        costume: l.outfit.costume && { ...l.outfit.costume, waistcoat: l.outfit.costume.waistcoat && '#8a2340' } },
      fur: l.fur && { ...l.fur, bandana: '#3d7be0' },
      mask: l.mask && swapChannels(l.mask), maskTrim: l.maskTrim && swapChannels(l.maskTrim),
    },
  };
}
/** White clothes stay white with their channels swapped, so player 2's are pink. */
const PINK = '#f7bccb';
/** #rrggbb → #bbrrgg: a clearly different hue, equally bright and saturated. */
export const swapChannels = (hex: string) => `#${hex.slice(5, 7)}${hex.slice(1, 3)}${hex.slice(3, 5)}`;
const recolour = (hex: string) => [1, 3, 5].every((i) => parseInt(hex.slice(i, i + 2), 16) > 220) ? PINK : swapChannels(hex);
/** Black clothes stay black with their channels swapped, so player 2's white details turn pink. */
const isDark = (hex: string) => [1, 3, 5].every((i) => parseInt(hex.slice(i, i + 2), 16) < 50);

export const ROSTER: RosterEntry[] = [
  {
    id: 'zemiguel',
    name: 'ZÉ MIGUEL',
    aura: 0xffe14a,
    special: 'zeAtrasado',
    canFly: true,
    stats: { power: 1.1, toughness: 1.05 },
    look: {
      skin: '#e6b08c', top: '#f4f5fa', legs: 'pants', pants: '#20263c',
      belt: '#17161c', boots: '#1b191f', wrist: '#242c48',
      hair: 'short', hairColor: '#1a171b', bulk: 1.14, height: 0.92,
      outfit: { sleeves: 'long', trim: '#e6e9f2', jacket: '#28325a', jacketTrim: '#3b487c', belly: 6,
        tie: { color: '#1b2036', marks: '#e8ebf5', pattern: 'dots' } },
      face: { side: 'zemiguel-teen-side.svg', front: 'zemiguel-teen-front.svg', size: 1.16 },
    },
    versions: [
      { id: 'kid', label: 'Kid', juice: true, stats: { speed: 0.92, power: 1.15, toughness: 1.15 }, look: {
        pants: '#2a2f45', bulk: 1.42, height: 0.76,
        outfit: { sleeves: 'long', trim: '#dfe4ef', belly: 11, tie: { color: '#8fa9c4', marks: '#f2f6fb', pattern: 'stripes' } },
        face: { side: 'zemiguel-kid-side.svg', front: 'zemiguel-kid-front.svg', back: 'zemiguel-kid-back.svg', size: 1.42 },
      } },
      { id: 'teen', label: 'Teen', juice: true },
      { id: 'pessoa', label: 'Fernando Pessoa', juice: true, look: {
        pants: '#3b3a42', wrist: '#25242b',
        outfit: { sleeves: 'long', trim: '#e6e9f2', jacket: '#25242b', jacketTrim: '#4a4954', belly: 4,
          tie: { color: '#8f8794', marks: '#aaa2b0', pattern: 'stripes' }, costume: { waistcoat: '#4a4a53', tails: true, cane: '#7d3322' } },
        face: { side: 'zemiguel-pessoa-side.svg', front: 'zemiguel-pessoa-front.svg', size: 1.3 }, // the hat makes the picture taller
      } },
      { id: 'casual', label: 'Casual', main: true, becomes: 'adult', stats: { power: 1.08, toughness: 1.02 }, look: {
        skin: '#e6b591', top: '#630404', pants: '#04101f', boots: '#f0f0f0', wrist: '#630404', hair: 'long', hairColor: '#17161b', bulk: 1.04, height: 1,
        outfit: { sleeves: 'long', trim: '#630404', under: '#f6f6fa' },
        face: { side: 'zemiguel-casual-side.svg', front: 'zemiguel-casual-front.svg', size: 1.1 },
      } },
      { id: 'adult', label: 'Casamento', special: 'zemiguel', stats: { power: 1.08, toughness: 1.02 }, look: {
        skin: '#e6b591', pants: '#19222d', wrist: '#17202a', hair: 'long', hairColor: '#17161b', bulk: 1.04, height: 1,
        outfit: { sleeves: 'long', trim: '#e6e9f2', jacket: '#1c2733', jacketTrim: '#33445a',
          tie: { color: '#a9bccb', marks: '#3c4f63', pattern: 'dots' } },
        face: { side: 'zemiguel-side.svg', front: 'zemiguel-front.svg', size: 1.1 },
      } },
    ],
  },
  {
    id: 'sara',
    name: 'SARA',
    aura: 0xff9a3c,
    special: 'sara',
    canFly: true,
    stats: { speed: 1.08, jump: 1.1, power: 0.97 },
    look: {
      skin: '#e9ad87', top: '#1f1e25', legs: 'pants', pants: '#d9cdb8',
      belt: '#6b4a32', boots: '#f0f0f0', wrist: '#35596f',
      hair: 'long', hairColor: '#5e4029', bulk: 0.92, height: 0.96,
      outfit: { sleeves: 'long', trim: '#1f1e25', jacket: '#35596f', jacketTrim: '#6f97ad' },
      face: { side: 'sara-side.svg', front: 'sara-front.svg', size: 1.14, drop: 0.148 },
    },
    versions: [
      { id: 'casual', label: 'Casual', main: true, becomes: 'wedding' },
      { id: 'wedding', label: 'Casamento', aura: 0xfff0c8, look: {
        top: '#fbfaf6', pants: '#e9ad87', belt: '#e3dccd', boots: '#f4efe6', wrist: '#e9ad87',
        outfit: { sleeves: 'short', trim: '#d8cfbd', print: 'lace', skirt: '#fbfaf6' },
        face: { side: 'sara-wedding-side.svg', front: 'sara-wedding-front.svg', size: 1.14, drop: 0.148 },
      } },
    ],
  },
  {
    id: 'joao',
    name: 'JOÃO',
    aura: 0x3fe08a,
    special: 'joao',
    canFly: true,
    stats: { speed: 1.05 },
    look: {
      skin: '#e2a684', top: '#1d2c4f', legs: 'pants', pants: '#6f9cc4',
      belt: '#1d2c4f', boots: '#f0f0f0', wrist: '#17223d',
      hair: 'short', hairColor: '#211a1c', bulk: 1.02,
      outfit: { sleeves: 'long', trim: '#17223d', print: 'trees' },
      face: { side: 'joao-side.svg', front: 'joao-front.svg', size: 0.94 },
    },
    versions: [
      { id: 'kid', label: 'Kid', special: 'joaoNovo', juice: true, stats: { speed: 1.15, power: 0.85, jump: 1.1 }, look: {
        skin: '#e8ab88', top: '#f6f7fb', pants: '#1d1c24', boots: '#17161c', bulk: 0.95, height: 0.76,
        outfit: { sleeves: 'long', trim: '#dfe3ee', jacket: '#1d1c24', jacketTrim: '#4a4858' },
        face: { side: 'joao-kid-side.svg', front: 'joao-kid-front.svg', back: 'joao-kid-back.svg', size: 1.3 },
      } },
      { id: 'ninja', label: 'Ninja', special: 'joaoNovo', juice: true, stats: { speed: 1.15, power: 0.85, jump: 1.1 }, look: {
        skin: '#e8ab88', top: '#26252e', pants: '#211f28', belt: '#dcc23c', boots: '#17161c', wrist: '#26252e', bulk: 0.95, height: 0.76,
        outfit: { sleeves: 'long', trim: '#34323e', print: 'ninja', sash: '#dcc23c', costume: { armband: true, sword: '#2f62c4' } },
        face: { side: 'joao-ninja-side.svg', front: 'joao-ninja-front.svg', size: 1.3 },
      } },
      { id: 'teen', label: 'Teen', special: 'joaoNovo', juice: true, stats: { speed: 1.1, power: 0.95 }, look: {
        skin: '#dd9c78', top: '#f4f5fa', pants: '#3f5f8c', bulk: 0.92, height: 0.92,
        outfit: { sleeves: 'short', trim: '#cfd8ea' },
        face: { side: 'joao-teen-side.svg', front: 'joao-teen-front.svg', size: 1.06 },
      } },
      { id: 'adult', label: 'Natal', main: true },
      { id: 'casual', label: 'Casual', becomes: 'adult', look: {
        top: '#b8708f',
        outfit: { sleeves: 'short', trim: '#a45f7e' },
        face: { side: 'joao-casual-side.svg', front: 'joao-casual-front.svg', size: 0.94 },
      } },
    ],
  },
  {
    id: 'pedro',
    name: 'PEDRO',
    aura: 0xb07bff,
    special: 'pedro',
    canFly: true,
    stats: { ki: 1.15 },
    look: {
      skin: '#e8ac8a', top: '#2a2458', legs: 'pants', pants: '#4a5c7c',
      belt: '#1e1942', boots: '#f0f0f0', wrist: '#1e1942',
      hair: 'short', hairColor: '#3a2a22', bulk: 1,
      outfit: { sleeves: 'long', trim: '#1e1942' },
      face: { side: 'pedro-side.svg', front: 'pedro-front.svg', size: 1.14 },
    },
    versions: [
      { id: 'kid', label: 'Kid', juice: true, stats: { speed: 1.15, power: 0.85, jump: 1.1 }, look: {
        skin: '#e9b090', top: '#e4ecf5', pants: '#3a4258', boots: '#2a2428', bulk: 0.93, height: 0.76,
        outfit: { sleeves: 'long', trim: '#c9d6e6' },
        face: { side: 'pedro-kid-side.svg', front: 'pedro-kid-front.svg', back: 'pedro-kid-back.svg', size: 1.38 },
      } },
      { id: 'pirate', label: 'Pirata', juice: true, stats: { speed: 1.15, power: 0.85, jump: 1.1 }, look: {
        skin: '#e9b090', top: '#6d83a6', pants: '#d5262f', belt: '#d5262f', boots: '#2a2428', wrist: '#8fb6e6', bulk: 0.93, height: 0.76,
        outfit: { sleeves: 'long', trim: '#27304f', print: 'pirate', jacket: '#1d1b22', jacketTrim: '#d5262f', costume: { forearms: '#8fb6e6', hook: true, skulls: true } },
        face: { side: 'pedro-pirate-side.svg', front: 'pedro-pirate-front.svg', size: 1.38 },
      } },
      { id: 'teen', label: 'Teen', juice: true, stats: { speed: 1.1, power: 0.95 }, look: {
        skin: '#dda687', top: '#4a4fa6', pants: '#55749c', bulk: 0.9, height: 0.93,
        outfit: { sleeves: 'short', trim: '#3b4090' },
        face: { side: 'pedro-teen-side.svg', front: 'pedro-teen-front.svg', size: 1.16 },
      } },
      { id: 'adult', label: 'Algarvio', main: true, becomes: 'suit' },
      { id: 'suit', label: 'Casamento', look: {
        top: '#eef1f6', pants: '#cbbb9f', belt: '#3a2b22', boots: '#4a3326', wrist: '#cbbb9f',
        outfit: { sleeves: 'long', trim: '#dfe3ea', jacket: '#cbbb9f', jacketTrim: '#a8977b',
          tie: { color: '#2b2125', marks: '#2b2125', pattern: 'dots' } },
        face: { side: 'pedro-suit-side.svg', front: 'pedro-suit-front.svg', size: 1.14 },
      } },
    ],
  },
  {
    id: 'rita',
    name: 'RITA',
    aura: 0xff6a8a,
    special: 'rita',
    canFly: true,
    stats: { speed: 1.1, power: 0.95 },
    look: {
      skin: '#e8a87a', top: '#f4b3ae', legs: 'pants', pants: '#4f7fb0',
      belt: '#d3202c', boots: '#f0f0f0', wrist: '#d3202c',
      hair: 'long', hairColor: '#3b271f', bulk: 0.9, height: 0.95,
      outfit: { sleeves: 'long', trim: '#d3202c', print: 'merry' },
      face: { side: 'rita-side.svg', front: 'rita-front.svg' },
    },
  },
  {
    id: 'zeaugusto',
    name: 'ZÉ AUGUSTO',
    aura: 0x1fd17a,
    special: 'zeaugusto',
    canFly: true,
    stats: { speed: 0.92, power: 1.1, toughness: 1.12 },
    look: {
      skin: '#e7ab8f', top: '#f6f7f4', legs: 'pants', pants: '#24435a',
      belt: '#17161c', boots: '#2a2024', wrist: '#0d7d4b',
      hair: 'short', hairColor: '#c6c7c5', bulk: 1.1,
      outfit: { sleeves: 'long', trim: '#0d7d4b', print: 'hoops', belly: 5 },
      face: { side: 'tioze-side.svg', asleep: 'tioze-asleep-side.svg', front: 'tioze-front.svg', size: 1.1 },
    },
  },
  {
    id: 'natalia',
    name: 'NATÁLIA',
    aura: 0x5aa0ff,
    special: 'natalia',
    canFly: true,
    stats: { ki: 1.15, toughness: 1.05 },
    look: {
      skin: '#e9b190', top: '#f6f7fb', legs: 'pants', pants: '#4a6a94',
      belt: '#24304a', boots: '#f0f0f0', wrist: '#2f6fc4',
      hair: 'long', hairColor: '#b27d42', bulk: 0.98, height: 0.94,
      outfit: { sleeves: 'long', trim: '#2f6fc4', print: 'diamonds', belly: 3 },
      face: { side: 'natalia-side.svg', front: 'natalia-front.svg', size: 1.14 },
    },
  },
  {
    id: 'avomargarida',
    name: 'AVÓ MARGARIDA',
    aura: 0xff9fd0,
    special: 'avomargarida',
    canFly: true,
    stats: { speed: 0.9, toughness: 1.15, ki: 1.2 },
    look: {
      skin: '#ecb394', top: '#f7f3f7', legs: 'pants', pants: '#2b2a36',
      belt: '#23222e', boots: '#23222e', wrist: '#ecb394',
      hair: 'short', hairColor: '#c08a56', bulk: 1.1, height: 0.86,
      outfit: { sleeves: 'short', trim: '#cfc6d4', print: 'dashes', belly: 8 },
      face: { side: 'avo-side.svg', front: 'avo-front.svg', size: 1.24 },
    },
  },
  {
    id: 'laura',
    name: 'LAURA',
    aura: 0x2fd6c4,
    special: 'laura',
    canFly: true,
    stats: { speed: 0.94, power: 1.1, toughness: 1.12 },
    look: {
      skin: '#e8a884', top: '#0f7f78', legs: 'pants', pants: '#343a4c',
      belt: '#0a5a58', boots: '#8f1c2a', wrist: '#e8a884',
      hair: 'long', hairColor: '#6b442e', bulk: 1.12, height: 0.94,
      outfit: { sleeves: 'short', puff: true, trim: '#0a5a58', belly: 8 },
      face: { side: 'laura-valongo-side.svg', front: 'laura-valongo-front.svg', size: 1.14 },
    },
  },
  {
    // the family's chocolate Labrador
    id: 'nala',
    name: 'NALA',
    aura: 0xffb52e,
    special: 'nala',
    juice: true,
    canFly: true,
    stats: { speed: 1.15, jump: 1.15, toughness: 0.92 },
    look: {
      skin: '#744a30', top: '#744a30', legs: 'pants', pants: '#744a30',
      belt: '#744a30', boots: '#a9713f', wrist: '#744a30',
      hair: 'bald', hairColor: '#744a30', bulk: 0.98, height: 0.88,
      fur: { light: '#9a6a48', paws: '#a9713f' },
      face: { side: 'nala-side.svg', front: 'nala-front.svg', size: 1.3 },
    },
  },
  {
    id: 'daniel',
    name: 'DANIEL',
    aura: 0xff5a3c,
    special: 'daniel',
    canFly: true,
    stats: { speed: 1.03, power: 1.05 },
    look: {
      skin: '#dfa27d', top: '#14443a', legs: 'pants', pants: '#3a4660',
      belt: '#0c2f28', boots: '#3a2a22', wrist: '#0c2f28',
      hair: 'short', hairColor: '#1e1b20', bulk: 1.04,
      outfit: { sleeves: 'long', trim: '#0c2f28', print: 'snow' },
      face: { side: 'daniel-side.svg', front: 'daniel-front.svg', size: 1.1 },
    },
  },
  {
    id: 'anacerqueira',
    name: 'ANA CERQUEIRA',
    aura: 0xf0c060,
    special: 'anacerqueira',
    canFly: true,
    stats: { speed: 1.05, power: 0.98, jump: 1.04 },
    look: {
      skin: '#f2bb9e', top: '#33203f', legs: 'pants', pants: '#3f5580',
      belt: '#22142b', boots: '#2a2430', wrist: '#33203f',
      hair: 'long', hairColor: '#ab8050', bulk: 0.96, height: 0.95,
      outfit: { sleeves: 'long', trim: '#654a75' },
      face: { side: 'ana-cerqueira-side.svg', front: 'ana-cerqueira-front.svg', size: 1.16, drop: 0.148 },
    },
  },
  {
    // dressed for basketball
    id: 'tiago',
    name: 'TIAGO',
    aura: 0xff8a2a,
    special: 'tiago',
    juice: true,
    canFly: true,
    stats: { speed: 1.12, power: 0.86, jump: 1.2 },
    look: {
      skin: '#f0b793', top: '#1f6fe0', legs: 'pants', pants: '#1b2560',
      belt: '#141c4a', boots: '#c9ccd4', wrist: '#f0b793',
      hair: 'short', hairColor: '#684832', bulk: 0.88, height: 0.76,
      outfit: { sleeves: 'none', trim: '#141c4a', print: 'basket', shorts: true },
      face: { side: 'tiago-side.svg', front: 'tiago-front.svg', size: 1.3 },
    },
  },
  {
    // dressed for football
    id: 'lauracerqueira',
    name: 'LAURA CERQUEIRA',
    aura: 0xe0b13a,
    special: 'lauracerqueira',
    juice: true,
    canFly: true,
    stats: { speed: 1.12, power: 0.92, jump: 1.1, ki: 1.05 },
    look: {
      skin: '#f0b795', top: '#1d1d26', legs: 'pants', pants: '#20202a',
      belt: '#f4f4f8', boots: '#f0f0f0', wrist: '#f0b795',
      hair: 'long', hairColor: '#6d4a36', bulk: 0.88, height: 0.86,
      outfit: { sleeves: 'short', trim: '#f4f4f8', print: 'amarante-home', shorts: true },
      face: { side: 'laura-side.svg', front: 'laura-front.svg', size: 1.2, drop: 0.148 },
    },
  },
  {
    id: 'daniela',
    name: 'DANIELA',
    aura: 0xff6fa0,
    special: 'daniela',
    canFly: true,
    stats: { speed: 1.05, ki: 1.12 },
    look: {
      skin: '#eeb491', top: '#e6e3ec', legs: 'pants', pants: '#3f5a80',
      belt: '#c9c8cf', boots: '#d9617c', wrist: '#fbfaf8',
      hair: 'long', hairColor: '#8f6e50', bulk: 0.94, height: 0.96,
      outfit: { sleeves: 'long', trim: '#c9c8cf', jacket: '#fbfaf8', jacketTrim: '#d5d3dc' },
      face: { side: 'daniela-side.svg', front: 'daniela-front.svg', size: 1.16, drop: 0.148 },
    },
  },
  {
    id: 'marco',
    name: 'MARCO',
    aura: 0x9ab4ff,
    special: 'marco',
    canFly: true,
    stats: { speed: 0.95, power: 1.16, toughness: 1.1 },
    look: {
      skin: '#ecae8c', top: '#d3dff6', legs: 'pants', pants: '#3f5580',
      belt: '#3a2c26', boots: '#4a342a', wrist: '#2c2f36',
      hair: 'short', hairColor: '#392b26', bulk: 1.16,
      outfit: { sleeves: 'long', trim: '#9fb0d4', jacket: '#2c2f36', jacketTrim: '#b9bdc8', belly: 9 },
      face: { side: 'marco-side.svg', front: 'marco-front.svg', size: 1.14 },
    },
  },
  {
    // the smallest of them all
    id: 'julia',
    name: 'JÚLIA',
    aura: 0xff7fae,
    special: 'julia',
    juice: true,
    canFly: true,
    stats: { speed: 1.18, power: 0.8, toughness: 0.92, jump: 1.15, ki: 1.2 },
    look: {
      skin: '#f3bd9d', top: '#d4182f', legs: 'pants', pants: '#34364a',
      belt: '#980d20', boots: '#f0f0f0', wrist: '#980d20',
      hair: 'long', hairColor: '#7b5535', bulk: 0.96, height: 0.62,
      outfit: { sleeves: 'long', trim: '#980d20', print: 'heart' },
      face: { side: 'julia-side.svg', front: 'julia-front.svg', size: 1.42 },
    },
    versions: [
      { id: 'casual', label: 'Casual', main: true },
      { id: 'angel', label: 'Anjo', aura: 0xfff0a8, look: {
        top: '#fbfaf8', pants: '#f3bd9d', belt: '#e6cf63', boots: '#2b2a30', wrist: '#e6cf63',
        outfit: { sleeves: 'long', trim: '#e6cf63', print: 'robe', skirt: '#fbfaf8', skirtHem: '#e6cf63' },
        face: { side: 'julia-angel-side.svg', front: 'julia-angel-front.svg', size: 1.42 },
      } },
    ],
  },
  {
    id: 'nandao',
    name: 'NANDÃO',
    aura: 0x3f8cff,
    special: 'nandao',
    canFly: true,
    stats: { speed: 0.9, power: 1.15, toughness: 1.1 },
    look: {
      skin: '#e0a081', top: '#1650b8', legs: 'pants', pants: '#3a3f52',
      belt: '#1f2433', boots: '#2b2024', wrist: '#22345f',
      hair: 'short', hairColor: '#dcdcd8', bulk: 1.18,
      outfit: { sleeves: 'long', trim: '#ffffff', print: 'stripes', jacket: '#22345f', jacketTrim: '#cfae62', belly: 8 },
      face: { side: 'nandao-side.svg', front: 'nandao-front.svg' },
    },
  },
  {
    id: 'ricardo',
    name: 'RICARDO',
    aura: 0x9fd8ff,
    special: 'ricardo',
    canFly: true,
    stats: { speed: 0.97, power: 1.08, toughness: 1.06 },
    look: {
      skin: '#efb298', top: '#232a4a', legs: 'pants', pants: '#4f6a8c',
      belt: '#1a2038', boots: '#4a3326', wrist: '#1a2038',
      hair: 'short', hairColor: '#d6d1c8', bulk: 1.1,
      outfit: { sleeves: 'long', trim: '#1a2038', print: 'nordic', belly: 5 },
      face: { side: 'ricardo-side.svg', front: 'ricardo-front.svg', size: 1.1 },
    },
  },
  {
    id: 'marcia',
    name: 'MÁRCIA',
    aura: 0xff7a2e,
    special: 'marcia',
    canFly: true,
    stats: { speed: 1.05, ki: 1.08 },
    look: {
      skin: '#ebb596', top: '#d2652f', legs: 'pants', pants: '#f3f0e9',
      belt: '#7a4a2a', boots: '#6b3a24', wrist: '#ebb596',
      hair: 'long', hairColor: '#c4a674', bulk: 0.93, height: 0.96,
      outfit: { sleeves: 'short', puff: true, trim: '#7a4a2a', print: 'ruffle' },
      face: { side: 'marcia-side.svg', front: 'marcia-front.svg', size: 1.14 },
    },
  },
  {
    id: 'leo',
    name: 'LEO',
    aura: 0x4f8dff,
    special: 'leo',
    canFly: true,
    stats: { speed: 1.04, power: 1.06 },
    look: {
      skin: '#ecb091', top: '#1f3f9e', legs: 'pants', pants: '#3b4152',
      belt: '#152c74', boots: '#f0f0f0', wrist: '#ecb091',
      hair: 'short', hairColor: '#6f5238', bulk: 1.05,
      outfit: { sleeves: 'short', trim: '#f5d21f', print: 'boca' },
      face: { side: 'leo-side.svg', front: 'leo-front.svg', size: 1.14 },
    },
    versions: [
      { id: 'kid', label: 'Kid', juice: true, aura: 0x8fc4ff, stats: { speed: 1.12, power: 0.85, jump: 1.1 }, look: {
        skin: '#f0b796', top: '#2d3a9c', pants: '#2d3a9c', belt: '#1d2670', wrist: '#f0b796', hairColor: '#a67a49', bulk: 0.9, height: 0.76,
        outfit: { sleeves: 'short', trim: '#f6f7fb', print: 'porto', shorts: true },
        face: { side: 'leo-kid-side.svg', front: 'leo-kid-front.svg', size: 1.3 },
      } },
      { id: 'adult', label: 'Argentino', main: true },
    ],
  },
  {
    id: 'guga',
    name: 'GUGA',
    aura: 0xff3b4e,
    special: 'guga',
    canFly: true,
    stats: { speed: 1.05, ki: 1.1 },
    look: {
      skin: '#ecb594', top: '#b8182c', legs: 'pants', pants: '#35425f',
      belt: '#860f20', boots: '#f0f0f0', wrist: '#860f20',
      hair: 'short', hairColor: '#94663c', bulk: 0.98,
      outfit: { sleeves: 'long', trim: '#94122a', print: 'aefeup' },
      face: { side: 'guga-side.svg', front: 'guga-front.svg', size: 1.08 },
    },
    versions: [
      // dressed for tennis
      { id: 'kid', label: 'Kid', juice: true, stats: { speed: 1.15, power: 0.85, jump: 1.1 }, look: {
        skin: '#f0b899', top: '#f6f7fb', pants: '#e9ebf4', boots: '#f0f0f0', hairColor: '#dcb468', bulk: 0.9, height: 0.74,
        outfit: { sleeves: 'short', trim: '#c3c9da', shorts: true, wristband: '#2467c4' },
        face: { side: 'guga-kid-side.svg', front: 'guga-kid-front.svg', size: 1.3 },
      } },
      { id: 'adult', label: 'AEFEUP', main: true },
    ],
  },
  {
    id: 'anaribeiro',
    name: 'ANA RIBEIRO',
    aura: 0xc8f514,
    special: 'anaribeiro',
    canFly: true,
    stats: { speed: 1.12, toughness: 0.96 },
    look: {
      skin: '#edb698', top: '#2b2b35', legs: 'pants', pants: '#9dbbd8',
      belt: '#474955', boots: '#5b5d68', wrist: '#474955',
      hair: 'long', hairColor: '#8a6240', bulk: 0.93, height: 0.96,
      outfit: { sleeves: 'long', trim: '#474955', print: 'f1', flag: { color: '#c8f514', marks: '#26262f' } },
      face: { side: 'ana-ribeiro-side.svg', front: 'ana-ribeiro-front.svg', size: 1.18 },
    },
  },
  {
    // dressed for a race, cycling glasses included
    id: 'pedrojorge',
    name: 'PEDRO JORGE',
    aura: 0xff7a1f,
    special: 'pedrojorge',
    canFly: true,
    stats: { speed: 1.12, power: 0.98, toughness: 1.04 },
    look: {
      skin: '#e9a88a', top: '#f5481e', legs: 'pants', pants: '#23242d',
      belt: '#b92f10', boots: '#e9ebf2', wrist: '#e9a88a',
      hair: 'short', hairColor: '#665040', bulk: 1.02,
      outfit: { sleeves: 'short', trim: '#b92f10', print: 'race', shorts: true, belly: 2 },
      face: { side: 'pedro-jorge-side.svg', front: 'pedro-jorge-front.svg', size: 1.1 },
    },
  },
  {
    id: 'lola',
    name: 'LOLA',
    aura: 0xffa04a,
    special: 'lola',
    canFly: true,
    stats: { speed: 1.02, power: 1.04, ki: 1.06 },
    look: {
      skin: '#e6ac8c', top: '#e5352b', legs: 'pants', pants: '#3b5078',
      belt: '#a81c17', boots: '#8a5a3a', wrist: '#f0e7d8',
      hair: 'long', hairColor: '#94704c', bulk: 0.96, height: 0.95,
      outfit: { sleeves: 'long', trim: '#a81c17', jacket: '#f0e7d8', jacketTrim: '#c4b69e' },
      face: { side: 'lola-side.svg', front: 'lola-front.svg', size: 1.16 },
    },
  },
  {
    // dressed for a long walk: sun hat and reflective vest
    id: 'zecerqueira',
    name: 'ZÉ CERQUEIRA',
    aura: 0xc4f21c,
    special: 'zecerqueira',
    canFly: true,
    stats: { speed: 0.95, power: 1.04, toughness: 1.12 },
    look: {
      skin: '#e8a68c', top: '#c4f21c', legs: 'pants', pants: '#4a4f63',
      belt: '#42414c', boots: '#6b4a35', wrist: '#42414c',
      hair: 'short', hairColor: '#c9c6c0', bulk: 1.04, height: 0.97,
      outfit: { sleeves: 'long', trim: '#62616e', print: 'hivis', belly: 5 },
      face: { side: 'ze-cerqueira-side.svg', front: 'ze-cerqueira-front.svg', size: 1.2 },
    },
  },
  {
    id: 'alice',
    name: 'ALICE',
    aura: 0xff3b4a,
    special: 'alice',
    canFly: true,
    stats: { speed: 1.04, power: 1.02, toughness: 1.02 },
    look: {
      skin: '#dda17f', top: '#d9202c', legs: 'pants', pants: '#2b2d3c',
      belt: '#9c111d', boots: '#1e1d24', wrist: '#dda17f',
      hair: 'long', hairColor: '#9a7048', bulk: 0.94, height: 0.93,
      outfit: { sleeves: 'short', trim: '#9c111d', print: 'drape' },
      face: { side: 'alice-side.svg', front: 'alice-front.svg', size: 1.16 },
    },
  },
  {
    id: 'mauricio',
    name: 'MAURÍCIO',
    aura: 0xc2384a,
    special: 'mauricio',
    canFly: true,
    stats: { speed: 0.96, power: 1.1, toughness: 1.06 },
    look: {
      skin: '#e2a685', top: '#8e1f2b', legs: 'pants', pants: '#a39579',
      belt: '#5f121b', boots: '#4a2f22', wrist: '#1d2c44',
      hair: 'bald', hairColor: '#aaa199', bulk: 1.02,
      outfit: { sleeves: 'long', trim: '#5f121b', jacket: '#1d2c44', jacketTrim: '#3d5478', belly: 3 },
      face: { side: 'mauricio-side.svg', front: 'mauricio-front.svg', size: 1.08 },
    },
  },
  {
    id: 'ruimacaes',
    name: 'RUI MAÇÃES',
    aura: 0x6f8cff,
    special: 'ruimacaes',
    canFly: true,
    stats: { speed: 0.99, power: 1.1, toughness: 1.05 },
    look: {
      skin: '#eab096', top: '#1b1f33', legs: 'pants', pants: '#4b6186',
      belt: '#2a304a', boots: '#6b4630', wrist: '#1b1f33',
      hair: 'short', hairColor: '#5d5652', bulk: 1.08,
      outfit: { sleeves: 'long', trim: '#2a304a', print: 'halfzip', belly: 5 },
      face: { side: 'rui-macaes-side.svg', front: 'rui-macaes-front.svg', size: 1.12 },
    },
  },
  {
    // in her Christmas jumper
    id: 'carla',
    name: 'CARLA',
    aura: 0x3fd07f,
    special: 'carla',
    canFly: true,
    stats: { speed: 0.98, power: 1.06, toughness: 1.06 },
    look: {
      skin: '#eeb193', top: '#f6f1e4', legs: 'pants', pants: '#34456b',
      belt: '#1f7a4d', boots: '#5a3b2a', wrist: '#f6f1e4',
      hair: 'long', hairColor: '#6f5039', bulk: 1.06, height: 0.95,
      outfit: { sleeves: 'long', trim: '#1f7a4d', print: 'merry-script', belly: 4 },
      face: { side: 'carla-side.svg', front: 'carla-front.svg', size: 1.14 },
    },
  },
  {
    // dressed as Lamine Yamal
    id: 'tomas',
    name: 'TOMÁS',
    aura: 0xe3c472,
    special: 'tomas',
    juice: true,
    canFly: true,
    stats: { speed: 1.1, power: 0.98, jump: 1.06 },
    look: {
      skin: '#f0b898', top: '#153fa5', legs: 'pants', pants: '#17306f',
      belt: '#16254a', boots: '#e3c472', wrist: '#f0b898',
      hair: 'short', hairColor: '#4b3425', bulk: 0.98, height: 0.9,
      outfit: { sleeves: 'short', trim: '#16254a', print: 'barca', shorts: true, number: { text: '19', color: '#e3c472' } },
      face: { side: 'tomas-side.svg', front: 'tomas-front.svg', size: 1.2 },
    },
  },
  {
    id: 'dinis',
    name: 'DINIS',
    aura: 0x59c8ff,
    special: 'dinis',
    juice: true,
    canFly: true,
    stats: { speed: 1.15, power: 0.9, jump: 1.1 },
    look: {
      skin: '#e6a880', top: '#d81f2e', legs: 'pants', pants: '#d81f2e',
      belt: '#17171f', boots: '#f0f0f0', wrist: '#e6a880',
      hair: 'short', hairColor: '#2b2021', bulk: 0.95, height: 0.76,
      outfit: { sleeves: 'short', trim: '#17171f', print: 'leixoes', shorts: true },
      face: { side: 'dinis-side.svg', front: 'dinis-front.svg', size: 1.34 },
    },
  },
  {
    id: 'filipa',
    name: 'FILIPA',
    aura: 0x3fd08a,
    special: 'filipa',
    canFly: true,
    stats: { speed: 1.07, jump: 1.06 },
    look: {
      skin: '#eab292', top: '#f3f1ea', legs: 'pants', pants: '#3f5270',
      belt: '#d9d5c8', boots: '#5a3b2a', wrist: '#d9d5c8',
      hair: 'long', hairColor: '#5c3b27', bulk: 0.92, height: 0.95,
      outfit: { sleeves: 'long', trim: '#d9d5c8', print: 'firs' },
      face: { side: 'filipa-side.svg', front: 'filipa-front.svg', size: 1.2 },
    },
  },
  {
    id: 'ruiamor',
    name: 'RUI AMOR',
    aura: 0x35c2e0,
    special: 'ruiamor',
    canFly: true,
    stats: { speed: 1, power: 1.12, toughness: 1.04 },
    look: {
      skin: '#e6a886', top: '#1f5f7d', legs: 'pants', pants: '#5d6663',
      belt: '#154559', boots: '#5a3b2a', wrist: '#1f5f7d',
      hair: 'short', hairColor: '#2c2322', bulk: 1.1,
      outfit: { sleeves: 'long', trim: '#154559', belly: 3 },
      face: { side: 'rui-amor-side.svg', front: 'rui-amor-front.svg', size: 1.12 },
    },
  },
  {
    // dressed for taekwondo
    id: 'joaopedro',
    name: 'JOÃO PEDRO',
    aura: 0xff4a3c,
    special: 'joaopedro',
    juice: true,
    canFly: true,
    stats: { speed: 1.1, power: 0.95, jump: 1.12 },
    look: {
      skin: '#efb48f', top: '#f7f7fb', legs: 'pants', pants: '#f2f2f8',
      belt: '#d3202e', boots: '#efb48f', wrist: '#f7f7fb',
      hair: 'short', hairColor: '#6f5036', bulk: 0.92, height: 0.78,
      outfit: { sleeves: 'long', trim: '#dfe1ea', print: 'dobok', sash: '#d3202e', barefoot: true },
      face: { side: 'joao-pedro-side.svg', front: 'joao-pedro-front.svg', size: 1.3 },
    },
  },
  {
    // dressed for football
    id: 'vitoria',
    name: 'VITÓRIA',
    aura: 0xff8fc8,
    special: 'vitoria',
    juice: true,
    canFly: true,
    stats: { speed: 1.1, power: 0.9, jump: 1.1, ki: 1.12 },
    look: {
      skin: '#f0b694', top: '#f58fc2', legs: 'pants', pants: '#f07fb6',
      belt: '#cf5f98', boots: '#f0f0f0', wrist: '#f0b694',
      hair: 'long', hairColor: '#8f6745', bulk: 0.88, height: 0.82,
      outfit: { sleeves: 'short', trim: '#cf5f98', print: 'amarante', shorts: true },
      face: { side: 'vitoria-side.svg', front: 'vitoria-front.svg', size: 1.24, drop: 0.148 },
    },
  },
  {
    id: 'antonio',
    name: 'ANTÓNIO',
    aura: 0x5fe0a8,
    special: 'antonio',
    canFly: true,
    stats: { speed: 1.08, power: 1.04, jump: 1.04 },
    look: {
      skin: '#efb397', top: '#fafafc', legs: 'pants', pants: '#2f3d5c',
      belt: '#54483b', boots: '#eceef4', wrist: '#7d6d5c',
      hair: 'short', hairColor: '#241f24', bulk: 1.02,
      outfit: { sleeves: 'long', trim: '#c6cad8', jacket: '#7d6d5c', jacketTrim: '#a29280' },
      face: { side: 'antonio-side.svg', front: 'antonio-front.svg', size: 1.14 },
    },
  },
  {
    id: 'josealexandre',
    name: 'JOSÉ ALEXANDRE',
    aura: 0x8fc8ff,
    special: 'josealexandre',
    canFly: true,
    stats: { speed: 1.02, power: 1.12, toughness: 1.04 },
    look: {
      skin: '#efb498', top: '#fafafc', legs: 'pants', pants: '#34496e',
      belt: '#5a3b2a', boots: '#6b4630', wrist: '#fafafc',
      hair: 'bald', hairColor: '#8c776a', bulk: 1.1,
      outfit: { sleeves: 'long', trim: '#c3c8d8', print: 'shirt', belly: 3 },
      face: { side: 'jose-alexandre-side.svg', front: 'jose-alexandre-front.svg', size: 1.12 },
    },
  },
  {
    id: 'marcus',
    name: 'MARCUS COR VON',
    aura: 0xffb52e,
    special: 'marcus',
    canFly: false,
    stats: { speed: 0.95, power: 1.15 },
    look: {
      skin: '#8d5535', top: '#8d5535', shirtless: true, legs: 'trunks', pants: '#d3a03a',
      belt: '#f0cc6a', boots: '#23232b', wrist: '#1f1f27',
      hair: 'bald', hairColor: '#000', bulk: 1.28,
      gear: { kneePads: '#23232b', trim: '#f0cc6a', laces: '#8d8d9c', elbowPad: '#1f1f27', emblem: '#1a1208' },
      face: { side: 'marcus-side.svg', front: 'marcus-front.svg' },
    },
    versions: [
      { id: 'gold', label: 'Gold', main: true },
      { id: 'red', label: 'Red', look: {
        pants: '#cf2320', belt: '#8e1512',
        gear: { kneePads: '#cf2320', trim: '#f2dede', laces: '#8d8d9c', emblem: '#1a0808' },
      } },
    ],
  },
];
