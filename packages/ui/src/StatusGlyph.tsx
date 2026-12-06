import type { ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import type { DesignTokens } from '@fieldforce/ui-tokens';
import { MAX_FONT_SCALE } from './Text';
import { useTheme } from './theme';

/**
 * The six states of §02, as a mark rather than as a colour.
 *
 * §02's rule is that colour never carries meaning alone, so every kind here has a
 * distinct shape as well as a distinct hue: a tick, an exclamation, a cross, an
 * "i", a dashed ring, a filled dot. Two of those distinctions are load-bearing —
 *
 * - **offline is a dashed ring in the muted tone.** It is the expected condition
 *   for most of an MR's day and carries no warning colour anywhere. The dash is
 *   the signal.
 * - **recording is a filled terracotta dot and critical is a cross.** They differ
 *   by hue *and* by shape, because §02 says they must never be mistaken for each
 *   other by a doctor glancing across a desk.
 *
 * Sharing one implementation across ListItem, Toast, Banner and the two indicators
 * is what keeps that promise true everywhere instead of in the first component
 * somebody wrote.
 */
export type StatusKind =
  | 'success'
  | 'attention'
  | 'critical'
  | 'info'
  | 'offline'
  | 'recording'
  /**
   * FE-D8 1. Nothing has happened here and nothing is waiting: a stop not reached yet, called
   * off, or where the doctor was not met — the row's words say which. A hollow SOLID ring, as B3
   * draws an upcoming stop. It exists so those stops stop borrowing `offline`'s dashed ring,
   * which means work on this phone waiting to send.
   */
  | 'neutral';

export interface StatusGlyphProps {
  readonly kind: StatusKind;
  /** Larger mark for a card header or an indicator. Default is the list-row size. */
  readonly large?: boolean;
  /**
   * `FE-W179`. The line height of the words beside the glyph, in a row that aligns to the top. The
   * glyph is centred on their FIRST line, so a sentence that wraps — a long doctor's name, a
   * translated banner, a large font size — leaves the mark beside its first line instead of
   * floating at the middle of the paragraph. Scaled with the font, as the words' own line is.
   */
  readonly lineHeight?: number;
}

/**
 * The mark's colour for each kind, in a given theme. Was the constant `STATUS_COLOR`, which captured
 * the light colours at import and so could not follow a theme that changes while the app is open:
 * ask `useTheme()` and pass it here, `statusColors(theme)[kind]`.
 */
export const statusColors = (theme: DesignTokens = tokens): Record<StatusKind, string> => ({
  success: theme.color.success,
  attention: theme.color.attention,
  critical: theme.color.critical,
  info: theme.color.info,
  offline: theme.color.textSecondary,
  recording: theme.color.recording,
  // B3 draws this ring in #C4C7BD, which is not in the palette; `border` is the palette's control
  // edge and meets the non-text contrast bar on paper and card.
  neutral: theme.color.border,
});

/** The tint behind each kind, in a given theme. Was the constant `STATUS_FILL`; see `statusColors`. */
export const statusFills = (theme: DesignTokens = tokens): Record<StatusKind, string> => ({
  success: theme.color.successFill,
  attention: theme.color.attentionFill,
  critical: theme.color.criticalFill,
  info: theme.color.infoFill,
  offline: theme.color.offlineFill,
  // `FE-W181`. A palette colour now, not a literal.
  recording: theme.color.recordingFill,
  neutral: theme.color.surface,
});

/** The character for each kind. `offline` and `recording` are drawn, not typed. */
const MARK: Record<StatusKind, string> = {
  success: '✓',
  attention: '!',
  critical: '✕',
  info: 'i',
  offline: '',
  recording: '',
  neutral: '',
};

const styles = StyleSheet.create({
  /**
   * **No `fontFamily`, and that is deliberate — do not "fix" it.**
   *
   * Every other piece of text in this package is pinned to DM Sans. These four
   * marks are not, because the glyphs are U+2713 and U+2715 rather than letters:
   * a webfont that happens not to carry a codepoint renders tofu, and a tofu box
   * where a synced tick should be is worse than a tick in the platform's own face.
   * The system font is the one thing guaranteed to have them on every OEM build
   * this product targets.
   *
   * The mark never carries meaning alone — §02, and `ListItem` requires a `detail`
   * string beside it — so the face it renders in is a cosmetic question, while a
   * missing codepoint would not be.
   */
  mark: { fontWeight: '700', textAlign: 'center' },
  dot: { borderRadius: tokens.radius.pill },
  ring: { borderRadius: tokens.radius.pill, borderStyle: 'dashed' },
  hollow: { borderRadius: tokens.radius.pill, borderStyle: 'solid' },
  line: { justifyContent: 'center', alignItems: 'center' },
});

export const StatusGlyph = ({ kind, large = false, lineHeight }: StatusGlyphProps): ReactNode => {
  const { fontScale } = useWindowDimensions();
  const mark = <Mark kind={kind} large={large} />;
  if (lineHeight === undefined) return mark;
  return <View style={[styles.line, { height: lineHeight * fontScale }]}>{mark}</View>;
};

const Mark = ({
  kind,
  large,
}: {
  readonly kind: StatusKind;
  readonly large: boolean;
}): ReactNode => {
  const theme = useTheme();
  const size = large ? 16 : 11;
  const color = statusColors(theme)[kind];

  if (kind === 'offline') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.ring, { width: size, height: size, borderWidth: 1.8, borderColor: color }]}
      />
    );
  }

  if (kind === 'neutral') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.hollow, { width: size, height: size, borderWidth: 1.6, borderColor: color }]}
      />
    );
  }

  if (kind === 'recording') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.dot, { width: size, height: size, backgroundColor: color }]}
      />
    );
  }

  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no"
      // `FE-W179`. The mark sits in a box of fixed width; uncapped, a large font pushed it out.
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[styles.mark, { color, fontSize: size, lineHeight: size + 4, width: size + 4 }]}
    >
      {MARK[kind]}
    </Text>
  );
};
