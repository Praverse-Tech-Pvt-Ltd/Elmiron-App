import type { ReactNode } from 'react';
import { View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { Heading, Secondary } from './Text';
import { StatusGlyph, statusFills } from './StatusGlyph';
import type { StatusKind } from './StatusGlyph';
import { elevationStyle } from './depth';
import { makeStyles, useTheme } from './theme';

/**
 * FE-W101. An empty list, said as a designed state rather than as a stray grey line.
 *
 * The words are the caller's and unchanged — "No route for today", "Nothing matches “Iyer”" —
 * and they carry the whole meaning; the mark beside them is the status glyph in its own tinted
 * well, decorative and hidden from screen readers (§02: never colour or shape alone).
 *
 * **An empty state is not a failure.** `neutral` is the default and the usual answer: nothing is
 * planned, nothing matched. There is deliberately no `critical` here — a genuine failure is a
 * `Banner`, and styling "no doctors match" as an error teaches the MR that the app's red means
 * nothing.
 *
 * Left-aligned, like every other block in the app, so a two-line message reads as a sentence and
 * not as a centred poster.
 *
 * The marks are drawn, not typed — a ring, a dashed ring, a tick made of two borders — so an empty
 * state adds no character to the screen's text (a screen reader, or a test reading the screen's
 * lines, sees only the words) and cannot render as tofu on an OEM font stack.
 */
export type EmptyStateKind = Extract<StatusKind, 'neutral' | 'success' | 'offline'>;

export interface EmptyStateProps {
  readonly title: string;
  readonly detail?: string;
  readonly kind?: EmptyStateKind;
}

const WELL = 40;

const useStyles = makeStyles((theme) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space.md,
    padding: tokens.space.md,
    borderRadius: tokens.radius.card,
    backgroundColor: theme.color.surface,
    ...elevationStyle('card', theme.elevation),
  },
  well: {
    width: WELL,
    height: WELL,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1, gap: tokens.space.xs, paddingTop: tokens.space.xs },
  // A tick as two borders of a rotated box — the classic drawn check, B1's 2.4 stroke.
  tick: {
    width: 7,
    height: 12,
    marginTop: -3,
    borderRightWidth: 2.4,
    borderBottomWidth: 2.4,
    borderColor: theme.color.success,
    transform: [{ rotate: '45deg' }],
  },
}));

const Mark = ({ kind }: { readonly kind: EmptyStateKind }): ReactNode => {
  const styles = useStyles();
  return kind === 'success' ? <View style={styles.tick} /> : <StatusGlyph kind={kind} large />;
};

export const EmptyState = ({ title, detail, kind = 'neutral' }: EmptyStateProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.box}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.well,
          // `neutral`'s own fill is the card, which would leave the mark floating; the wash gives it
          // the same tinted well every other kind has.
          {
            backgroundColor: kind === 'neutral' ? theme.color.wash : statusFills(theme)[kind],
          },
        ]}
      >
        <Mark kind={kind} />
      </View>
      <View style={styles.words}>
        <Heading>{title}</Heading>
        {detail === undefined ? null : <Secondary>{detail}</Secondary>}
      </View>
    </View>
  );
};
