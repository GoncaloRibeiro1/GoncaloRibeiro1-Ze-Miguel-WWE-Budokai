// ============================================================
//  What the buttons are called on each device. The mapping itself
//  is in controller/KeyboardController and GamepadController: a
//  button that moves there has to move here, and in the drawings
//  (view/deviceDrawing.ts).
// ============================================================

export type FightControl = 'move' | 'punch' | 'kick' | 'ki' | 'jump' | 'dash' | 'block' | 'charge' | 'descend' | 'transform' | 'pause';
/** Driving: on buttons that do something else in a fight. */
export type DriveControl = 'gas' | 'brake' | 'steer' | 'drift';
export type Control = FightControl | DriveControl;

export const BUTTONS: Record<'keyboard' | 'pad', Record<Control, string>> = {
  keyboard: { move: 'WASD', punch: 'J', kick: 'K', ki: 'L', jump: 'SPACE', dash: 'SHIFT', block: 'I', charge: 'O', descend: 'C', transform: 'U', pause: 'ESC', gas: 'W', brake: 'S', steer: 'AD', drift: 'SPACE' },
  pad: { move: 'L', punch: '□', kick: '△', ki: '○', jump: '✕', dash: 'R1', block: 'L1', charge: 'R2', descend: 'R3', transform: 'L2', pause: 'START', gas: 'R2', brake: 'L2', steer: 'L', drift: 'R1' },
};

/** Shown big before a story step that plays in a new way: only the buttons it uses. */
export interface Lesson {
  title: string;
  buttons: readonly { control: Control; does: string; note?: string }[];
  tip?: string;
}
