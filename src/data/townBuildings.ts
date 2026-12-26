/** The buildings of the town: width along the street, depth, height. Drawn by view/drive/facades.ts. */
export const BUILDINGS = {
  house: { w: 12, d: 9, h: 6.2, roof: true },
  houseCream: { w: 10.5, d: 9, h: 6, roof: true },
  stone: { w: 10, d: 8, h: 6.6, roof: true },
  flats: { w: 18, d: 12, h: 15.5, roof: false },
  tower: { w: 19, d: 14, h: 24, roof: false },
  redFlats: { w: 15, d: 12, h: 12.5, roof: true },
  brick: { w: 16, d: 11, h: 11.5, roof: false },
  shop: { w: 13, d: 11, h: 8.4, roof: true },
  glass: { w: 17, d: 12, h: 8, roof: false },
  pink: { w: 30, d: 11, h: 11, roof: false },
} as const satisfies Record<string, { w: number; d: number; h: number; roof: boolean }>;

export type BuildingKind = keyof typeof BUILDINGS;
