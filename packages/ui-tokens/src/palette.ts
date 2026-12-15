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
  paper: '#F3F6F0',
  /** Everything raised: cards, sheets, list rows. */
  card: '#FFFFFF',
  /** Recessed fill — inactive chips, secondary buttons, the offline state. */
  wash: '#E3EDE1',
  /** Pressed state for `wash`. */
  washPressed: '#D5E2D2',
  /** Primary type. */
  ink: '#14281A',
  /** Everything not primary. Phase 1 bans a third grey. */
  muted: '#536357',
  /** Control edges only. */
  border: '#7C897D',
  /** Dividers inside a card. Decorative — no contrast obligation. */
  hairline: '#E1E8DE',

  // 02 — Semantic
  /**
   * The one dark hero card on a screen. A deep forest green rather than the ink the hero used to be,
   * so the dark card belongs to the green ground it sits on (the Celadon direction, approved).
   */
  forest: '#1D4029',
  /**
   * The hero's two ends, as the approved Celadon file draws it: a lit corner at the top-left and a
   * deep one at the bottom-right of a 150-degree gradient. `forest` is the flat fallback between them.
   */
  forestLight: '#24502F',
  forestDeep: '#143120',
  /**
   * Mint, for what sits ON the hero: the chip and the contour lines drawn in it. `onMint` is the ink
   * on the chip.
   */
  mint: '#A7DBAE',
  onMint: '#12301C',
  /** Primary action fill, and success. */
  accent: '#365B3E',
  /** Pressed state for `accent`. */
  accentPressed: '#2D5236',
  /** The primary button's lit top and shaded bottom — a 180-degree gradient, as the new design draws it. */
  accentLift: '#3E6A47',
  accentShade: '#315738',
  /** Tint behind a success message. */
  successFill: '#E3EDE1',
  /** Pressed state for `successFill` — a selected row under a finger. Phase 1's `style-active`. */
  successFillPressed: '#D2E3D0',
  /**
   * The voice note's hold-to-record button (Phase 3 D7), with ink on it, and its pressed state.
   * Holding IS pressing, so the pressed value is what the MR sees for the whole recording.
   */
  sage: '#B8CDB8',
  sagePressed: '#9EB89E',
  /** Attention — "battery saver is on". Not a failure. */
  attention: '#6B3E00',
  attentionFill: '#FCEFD3',
  /** Genuine failures only. See the note on `critical` in `tokens.ts`. */
  critical: '#9C3B26',
  criticalFill: '#F8EAE6',
  info: '#1F4E73',
  infoFill: '#E3EEF8',
  /** Offline. A wash and a slate — deliberately not amber and not red. */
  offlineFill: '#E3EDE1',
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

  // 04 — Ink on a fill. Three names for three grounds, because white stops being the answer to all
  // of them in dark: a label on the primary action turns dark on the light mint fill, while words on
  // the deep-forest hero stay light.
  /** The label on the primary action's fill. */
  onAccent: '#FFFFFF',
  /** Words and marks on the deep-forest hero, and on a dark scrim over a picture. */
  onHero: '#FFFFFF',
  /** The label on the recording bar. */
  onRecording: '#FFFFFF',
} as const;

export type PaletteColor = keyof typeof brandPalette;

/** A palette is every name `brandPalette` has, each a `#RRGGBB` string. */
export type Palette = { readonly [K in PaletteColor]: string };

/**
 * THE DARK PALETTE — Celadon's dark direction, from `Elmiron Field Redesign.html` (the `dark` entry
 * of the Celadon direction): a near-black green ground, cards one step lighter, ink a pale green-white,
 * and the primary action turned to mint with a dark label on it.
 *
 * **Every name `brandPalette` has, so a component never asks a dark palette for something it lacks**
 * (the type above fails the build if one is missing). The values the design does not draw — the
 * pressed fills, the critical and recording tints, the sage — were chosen to hold the same WCAG
 * obligations as the light ones; `requiredDarkContrastPairs` checks every one on every test run.
 *
 * The hero stays a deep forest in both: it is "the one dark card", and in dark it is the card that
 * reads as lit from within. `shadow` is true black, because a warm ink on a near-black ground is no
 * shadow at all.
 */
export const darkPalette: Palette = {
  // 01 — Ground
  paper: '#0A0F0C',
  card: '#131B16',
  wash: '#1B261F',
  washPressed: '#26352B',
  ink: '#EAF1EC',
  muted: '#9FAEA4',
  border: '#66796C',
  hairline: '#243029',

  // 02 — Semantic
  forest: '#173626',
  forestLight: '#1F4A2E',
  forestDeep: '#102A1B',
  mint: '#8FD1A0',
  onMint: '#07140B',
  accent: '#8FD1A0',
  accentPressed: '#79BB8B',
  accentLift: '#8FD1A0',
  accentShade: '#8FD1A0',
  successFill: '#1F3626',
  successFillPressed: '#243D2C',
  sage: '#3E5B45',
  sagePressed: '#2F4A37',
  attention: '#F2C879',
  attentionFill: '#3A2D0F',
  critical: '#F2A594',
  criticalFill: '#3B1D17',
  info: '#9CCBF0',
  infoFill: '#142A3D',
  offlineFill: '#1B261F',
  offlineEdge: '#4B5C51',
  recording: '#8A4A32',
  recordingFill: '#33201A',

  // 03 — Depth
  shadow: '#000000',

  white: '#FFFFFF',

  // 04 — Ink on a fill
  onAccent: '#07140B',
  onHero: '#F2FAF4',
  onRecording: '#FFFFFF',
};
