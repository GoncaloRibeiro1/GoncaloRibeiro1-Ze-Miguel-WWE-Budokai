/** Everything there is to press in a fight, one name per physical button. */
export const SHARED_BUTTONS = ['punch', 'kick', 'ki', 'jump', 'dash', 'block', 'charge', 'descend', 'transform', 'up', 'down', 'left', 'right'] as const;
/** Only on a controller: pressing the left stick in, which does nothing but win blast clashes. */
export const PAD_BUTTONS = ['l3'] as const;
export type FightButton = (typeof SHARED_BUTTONS)[number] | (typeof PAD_BUTTONS)[number];

/**
 * What a fighter wants to do this step, in WORLD space.
 * Controllers produce camera-relative Intents; the game converts them
 * to this before they reach the model, so the model never knows the camera.
 */
export interface FighterInput {
  moveX: number; moveZ: number;                                               // wish direction, length ≤ 1
  punch: boolean; kick: boolean; ki: boolean; jump: boolean; dash: boolean;   // pressed this step
  block: boolean; charge: boolean; ascend: boolean; descend: boolean;         // held
  transform: boolean;               // held: transforms, instead of calling the special or just charging
  tapped: readonly FightButton[];   // every button that went down this step, as pressed (directions as seen on screen): blast clashes
  onPad: boolean;                   // playing on a controller, so PAD_BUTTONS exist
}
