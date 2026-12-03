import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import type { DesignTokens } from '@fieldforce/ui-tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { makeStyles, useTheme } from './theme';

/**
 * A short state word on a tinted pill — "Unplanned", "Overdue", "Scheduled 04:00", "AI practice".
 *
 * Celadon's chip: 26pt tall, a full pill, 13pt/600, with an optional small line icon in front of the
 * word (`icon`). A badge is a single word or two, never a sentence (a sentence is a `Banner`), and
 * never the only carrier of a meaning a glyph or the row's words do not also carry (§02: colour never
 * means anything alone).
 *
 * Every tone is a foreground/fill pair in `requiredContrastPairs`, so a badge cannot introduce an
 * unchecked pair: `neutral` is secondary text on the recessed wash; `offline` keeps §02's dashed edge
 * and its muted tone, never a warning colour; `hero` is the mint chip that sits ON the hero card.
 */
export type BadgeTone =
  'neutral' | 'info' | 'success' | 'attention' | 'critical' | 'offline' | 'hero';

export interface BadgeProps {
  readonly label: string;
  readonly tone?: BadgeTone;
  /** A small line icon before the word. Decorative: the word carries the meaning. */
  readonly icon?: IconName;
}

/** Each tone's fill and ink, read from the active theme at render. */
const paletteFor = (
  theme: DesignTokens,
): Record<BadgeTone, { readonly fill: string; readonly ink: string }> => ({
  neutral: { fill: theme.color.wash, ink: theme.color.textSecondary },
  info: { fill: theme.color.infoFill, ink: theme.color.info },
  success: { fill: theme.color.successFill, ink: theme.color.success },
  attention: { fill: theme.color.attentionFill, ink: theme.color.attention },
  critical: { fill: theme.color.criticalFill, ink: theme.color.critical },
  offline: { fill: theme.color.offlineFill, ink: theme.color.textSecondary },
  hero: { fill: theme.color.mint, ink: theme.color.onMint },
});

const useStyles = makeStyles((theme) => ({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 26,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: tokens.space.xxs,
  },
  offline: { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.color.offlineEdge },
  text: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    fontFamily: fontFamilyFor('600'),
  },
}));

export const Badge = ({ label, tone = 'neutral', icon }: BadgeProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  const palette = paletteFor(theme)[tone];
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.pill,
        { backgroundColor: palette.fill },
        tone === 'offline' ? styles.offline : null,
      ]}
    >
      {icon === undefined ? null : <Icon color={palette.ink} name={icon} size={16} small />}
      <Text style={[styles.text, { color: palette.ink }]}>{label}</Text>
    </View>
  );
};
