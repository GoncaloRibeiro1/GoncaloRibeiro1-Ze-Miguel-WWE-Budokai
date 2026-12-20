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

export interface CharacterDef {
  id: string;
  name: string;
  aura: number;        // ki aura / blast colour (hex)
  power: number;       // damage multiplier
  speed: number;       // walk speed multiplier
  look: Look;
}

export const ROSTER: CharacterDef[] = [
  {
    id: 'kai',
    name: 'KAI',
    aura: 0x6fd3ff,
    power: 1,
    speed: 1.05,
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
    power: 1.15,
    speed: 0.92,
    look: {
      skin: '#c98a5e', top: '#c98a5e', shirtless: true, legs: 'trunks', pants: '#6d22b8',
      belt: '#f2c230', boots: '#22222c', wrist: '#f2f2f2',
      hair: 'bald', hairColor: '#000', mask: '#6d22b8', maskTrim: '#f2c230', bulk: 1.22,
    },
  },
];
