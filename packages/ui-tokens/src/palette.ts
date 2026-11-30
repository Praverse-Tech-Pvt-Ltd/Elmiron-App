/**
 * THE BRAND PALETTE, from `docs/design/phase1-tokens-and-components.dc.html`.
 *
 * This file used to hold seven neutral greys and one plain blue, marked placeholder
 * at every level, because the design had not been committed and inventing a palette
 * produces something that looks authoritative and is wrong in a way nobody catches
 * until the client sees it. Phase 1 is now in the repository, so these are the real
 * values and `tokens.status` reads `brand`.
 *
 * Names are Phase 1's own — `paper`, `card`, `wash`, `ink`, `muted`, `accent`,
 * `border`, `hairline` — so a value here traces back to the section of the design
 * that defines it, rather than to somebody's guess at what a `neutral600` was for.
 *
 * Two values that look like mistakes and are not:
 *
 * - **`recording` is terracotta, not signal red.** Phase 1 says so in as many words
 *   and Phase 3 gives the reason: a doctor glancing across the desk at a recording
 *   indicator should read "on", not "alarm". Signal red would make a lawful,
 *   consented recording look like a fault.
 * - **`offlineFill` is a wash and `offlineEdge` a neutral slate.** Offline is a
 *   normal working state, so it carries no warning colour anywhere.
 */

export const brandPalette = {
  // 01 — Ground
  /** Screen base. */
  paper: '#F3F6F1',
  /** Everything raised: cards, sheets, list rows. */
  card: '#FFFFFF',
  /** Recessed fill — inactive chips, secondary buttons, the offline state. */
  wash: '#E8EEE6',
  /** Pressed state for `wash`. */
  washPressed: '#DAE3D7',
  /** Primary type. */
  ink: '#16201A',
  /** Everything not primary. Phase 1 bans a third grey. */
  muted: '#566158',
  /** Control edges only. */
  border: '#7C897D',
  /** Dividers inside a card. Decorative — no contrast obligation. */
  hairline: '#E1E8DF',

  // 02 — Semantic
  /**
   * The one dark hero card on a screen. A deep forest green rather than the ink the hero used to be,
   * so the dark card belongs to the green ground it sits on (the Celadon direction, approved).
   */
  forest: '#173626',
  /**
   * The hero's two ends, as the approved Celadon file draws it: a lit corner at the top-left and a
   * deep one at the bottom-right of a 150-degree gradient. `forest` is the flat fallback between them.
   */
  forestLight: '#1F4A2E',
  forestDeep: '#0F2A1A',
  /**
   * Mint, for what sits ON the hero: the chip and the contour lines drawn in it. `onMint` is the ink
   * on the chip.
   */
  mint: '#8FD1A0',
  onMint: '#0A2314',
  /** Primary action fill, and success. */
  accent: '#35593A',
  /** Pressed state for `accent`. */
  accentPressed: '#2F5233',
  /** Tint behind a success message. */
  successFill: '#E1EEE1',
  /** Pressed state for `successFill` — a selected row under a finger. Phase 1's `style-active`. */
  successFillPressed: '#D2E3D2',
  /**
   * The voice note's hold-to-record button (Phase 3 D7), with ink on it, and its pressed state.
   * Holding IS pressing, so the pressed value is what the MR sees for the whole recording.
   */
  sage: '#B8CDB8',
  sagePressed: '#9EB89E',
  /** Attention — "battery saver is on". Not a failure. */
  attention: '#7A4A00',
  attentionFill: '#FBEBCB',
  /** Genuine failures only. See the note on `critical` in `tokens.ts`. */
  critical: '#9C3B26',
  criticalFill: '#F8EAE6',
  info: '#1F4E73',
  infoFill: '#E3EEF8',
  /** Offline. A wash and a slate — deliberately not amber and not red. */
  offlineFill: '#E8EEE6',
  offlineEdge: '#A9B5AA',
  /** Recording in progress. Terracotta by decision, not signal red. */
  recording: '#8A4A32',
  /**
   * `FE-W181`. The tint behind a recording in progress — the recording bar and the recording
   * glyph's fill. It was a literal in two components, the only colour in the app not drawn from here.
   */
  recordingFill: '#F6EDE9',

  // 03 — Depth
  /**
   * The ink every shadow in the design is cast in — `rgba(20,21,15,…)` throughout Phases 1–4.
   * A warm near-black rather than pure black, so a shadow on paper reads as paper lifting, not as
   * a grey smudge. Never a text or fill colour: `tokens.elevation` is its only consumer, and it
   * always arrives there with an alpha.
   */
  shadow: '#14150F',

  white: '#FFFFFF',
} as const;

export type PaletteColor = keyof typeof brandPalette;
