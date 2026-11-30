import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';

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

const PALETTE: Record<BadgeTone, { readonly fill: string; readonly ink: string }> = {
  neutral: { fill: tokens.color.wash, ink: tokens.color.textSecondary },
  info: { fill: tokens.color.infoFill, ink: tokens.color.info },
  success: { fill: tokens.color.successFill, ink: tokens.color.success },
  attention: { fill: tokens.color.attentionFill, ink: tokens.color.attention },
  critical: { fill: tokens.color.criticalFill, ink: tokens.color.critical },
  offline: { fill: tokens.color.offlineFill, ink: tokens.color.textSecondary },
  hero: { fill: tokens.color.mint, ink: tokens.color.onMint },
};

const styles = StyleSheet.create({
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
  offline: { borderWidth: 1, borderStyle: 'dashed', borderColor: tokens.color.offlineEdge },
  text: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    fontFamily: fontFamilyFor('600'),
  },
});

export const Badge = ({ label, tone = 'neutral', icon }: BadgeProps): ReactNode => {
  const palette = PALETTE[tone];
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
