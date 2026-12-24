/** What a fight needs from the drawing of its arena. Views subscribe to the match events themselves. */
export interface ArenaView {
  update(dt: number): void;
  /** New round: repair the damage. */
  reset(): void;
}
