// ============================================================
//  What the buttons are called on each device. The mapping itself
//  is in controller/KeyboardController and GamepadController: a
//  button that moves there has to move here, and in the drawings
//  (view/deviceDrawing.ts).
// ============================================================

export type Control = 'move' | 'punch' | 'kick' | 'ki' | 'jump' | 'dash' | 'block' | 'charge' | 'descend' | 'transform' | 'pause';

export const BUTTONS: Record<'keyboard' | 'pad', Record<Control, string>> = {
  keyboard: { move: 'WASD', punch: 'J', kick: 'K', ki: 'L', jump: 'SPACE', dash: 'SHIFT', block: 'I', charge: 'O', descend: 'C', transform: 'U', pause: 'ESC' },
  pad: { move: 'L', punch: '□', kick: '△', ki: '○', jump: '✕', dash: 'R1', block: 'L1', charge: 'R2', descend: 'R3', transform: 'L2', pause: 'START' },
};

/** Shown big before a story step that plays in a new way: only the buttons it uses. */
export interface Lesson {
  title: string;
  buttons: readonly { control: Control; does: string; note?: string }[];
  tip?: string;
}
