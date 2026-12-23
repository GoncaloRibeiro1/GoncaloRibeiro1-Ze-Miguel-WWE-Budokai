// ============================================================
//  Roster. Add family members here: copy an entry, change the
//  colours / hair / bulk. Later: replace the head with a photo.
//  Someone with several versions (Kid / Teen / Adult) is ONE entry
//  with a `versions` list: each one only says what it changes.
// ============================================================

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
  canFly: boolean;     // ascend / descend buttons work (Budokai-style flight)
  stats?: StatMods;    // leave out for a standard fighter
  look: Look;
}

/** One version of a character. Anything left out is the same as in the main entry. */
export interface CharacterVersion {
  id: string;
  label: string;       // shown between the ◀ ▶ arrows
  main?: boolean;      // the one highlighted first (otherwise the first in the list)
  name?: string;
  aura?: number;
  canFly?: boolean;
  stats?: StatMods;    // added over the main entry's stats
  look?: Partial<Look>;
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
    canFly: v.canFly ?? base.canFly,
    stats: { ...base.stats, ...v.stats },
    look: { ...base.look, ...v.look },
  };
}

export const mainVersion = (entry: RosterEntry) => Math.max(0, entry.versions?.findIndex((v) => v.main) ?? 0);

/** Same fighter on both sides: player 2 gets other clothes, so you can tell them apart. */
export function alternateColours(def: CharacterDef): CharacterDef {
  const l = def.look;
  return {
    ...def,
    id: `${def.id}-alt`,
    look: {
      ...l,
      top: l.shirtless ? l.top : swapChannels(l.top),
      pants: swapChannels(l.pants), belt: swapChannels(l.belt), boots: swapChannels(l.boots), wrist: swapChannels(l.wrist),
      mask: l.mask && swapChannels(l.mask), maskTrim: l.maskTrim && swapChannels(l.maskTrim),
    },
  };
}
/** #rrggbb → #bbrrgg: a clearly different hue, equally bright and saturated. */
const swapChannels = (hex: string) => `#${hex.slice(5, 7)}${hex.slice(1, 3)}${hex.slice(3, 5)}`;

export const ROSTER: RosterEntry[] = [
  {
    id: 'kai',
    name: 'KAI',
    aura: 0x6fd3ff,
    canFly: true,
    stats: { speed: 1.05 },
    look: {
      skin: '#f1c39a', top: '#d63a2a', legs: 'pants', pants: '#d63a2a',
      belt: '#1a1a2e', boots: '#26346b', wrist: '#26346b',
      hair: 'spiky', hairColor: '#17171f', bulk: 1,
    },
    versions: [
      { id: 'kid', label: 'Kid', stats: { speed: 1.15, power: 0.85 }, look: { height: 0.78, bulk: 0.95, top: '#2f7fd6', pants: '#2f7fd6' } },
      { id: 'teen', label: 'Teen', stats: { speed: 1.1, power: 0.95 }, look: { height: 0.9, bulk: 0.95, top: '#7a3fc0', pants: '#e8e8f0' } },
      { id: 'adult', label: 'Adult', main: true },
    ],
  },
  {
    id: 'titan',
    name: 'EL TITÁN',
    aura: 0xffb020,
    canFly: false,
    stats: { speed: 0.92, power: 1.15 },
    look: {
      skin: '#c98a5e', top: '#c98a5e', shirtless: true, legs: 'trunks', pants: '#6d22b8',
      belt: '#f2c230', boots: '#22222c', wrist: '#f2f2f2',
      hair: 'bald', hairColor: '#000', mask: '#6d22b8', maskTrim: '#f2c230', bulk: 1.22,
    },
  },
];
