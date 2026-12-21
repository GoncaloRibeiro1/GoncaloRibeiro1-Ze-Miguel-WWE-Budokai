// ============================================================
//  Roster. Add family members here: copy an entry, change the
//  colours / hair / bulk. Later: replace the head with a photo.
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

export const ROSTER: CharacterDef[] = [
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
