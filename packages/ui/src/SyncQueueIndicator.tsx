import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import type { DesignTokens } from '@fieldforce/ui-tokens';
import { Heading, Label } from './Text';
import { StatusGlyph } from './StatusGlyph';
import type { StatusKind } from './StatusGlyph';
import { elevationStyle } from './depth';
import { t, useLanguage } from './i18n';
import { makeStyles, useTheme } from './theme';

/**
 * Phase 1 §05: on every screen, countable, tappable.
 *
 * The rule that shapes the whole component is §05's last line: **only the last row
 * is critical, and "waiting" is never red.** An MR offline all morning has done
 * nothing wrong, and an app that spends the morning showing them a red badge for
 * it teaches them to ignore red by lunchtime. So `waiting`, `wifi` and `sending`
 * are ordinary states in ordinary tones, and `failed` — where sending was tried
 * and did not work — gets `critical`.
 *
 * **`unreadable` (`FE-W44`) is the second `critical` state, and the exception is
 * deliberate.** It is not the MR waiting; it is the app unable to say anything at
 * all about their work. The only useful thing they can do about it is tell
 * somebody, which is what red is for.
 *
 * Countable means the number is in the text, not implied by a dot. Tappable means
 * `onPress` opens the list; the caller decides where that goes, because this
 * package knows nothing about routing.
 */
export type SyncQueueState =
  | {
      readonly kind: 'idle';
      /**
       * When the server last took delivery. `null` when nothing has been sent yet —
       * the queue screen's committed rule applies here too: a queued item has no
       * server timestamp, and the device clock must not be passed off as though the
       * server knew about the work.
       */
      readonly at: string | null;
    }
  | {
      readonly kind: 'sending';
      readonly done: number;
      readonly total: number;
      readonly size: string;
    }
  | { readonly kind: 'waiting'; readonly count: number }
  | { readonly kind: 'wifi'; readonly count: number }
  | { readonly kind: 'failed'; readonly count: number; readonly attempts: number }
  /**
   * **`FE-W44`. The queue could not be read, so no claim can be made about it.**
   *
   * Not `idle`: "Everything sent" asserts the writes reached the server, and when the store
   * cannot be read the app does not know what was in it. Not `waiting` either — that counts
   * something, and there is no count to give.
   */
  | { readonly kind: 'unreadable' };

export interface SyncQueueIndicatorProps {
  readonly state: SyncQueueState;
  /** Opens the queue list. §05 requires the indicator to be tappable. */
  readonly onPress: () => void;
  /** Label for the trailing action — "See list", "Send now", "Retry". */
  readonly actionLabel?: string;
}

const describe = (state: SyncQueueState): { status: StatusKind; message: string; meta: string } => {
  switch (state.kind) {
    case 'idle':
      return { status: 'success', message: t('sync.everythingSent'), meta: state.at ?? '' };
    case 'sending':
      return {
        status: 'info',
        message: t('sync.sending', { done: state.done, total: state.total }),
        meta: state.size,
      };
    case 'waiting':
      return {
        status: 'offline',
        message: t('sync.waitingNoSignal', { count: state.count }),
        meta: '',
      };
    case 'wifi':
      return {
        status: 'offline',
        message: t('sync.waitingForWifi', { count: state.count }),
        meta: '',
      };
    case 'failed':
      return {
        status: 'critical',
        message: t('sync.failed', { count: state.count, attempts: state.attempts }),
        meta: '',
      };
    case 'unreadable':
      return {
        status: 'critical',
        message: t('sync.unreadable'),
        meta: t('sync.unreadableMeta'),
      };
  }
};

const useStyles = makeStyles((theme) => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
    // `FE-W179`. Room above and below a message that wraps to two lines; at one line the 52pt
    // minimum height still decides, so the chip is unchanged.
    paddingVertical: tokens.space.sm,
    // Celadon: a tinted, rounded panel like a banner — green for "everything sent", blue while sending.
    borderRadius: tokens.radius.well,
    backgroundColor: theme.color.surface,
    minHeight: tokens.target.secondary,
    ...elevationStyle('flat', theme.elevation),
  },
  good: { backgroundColor: theme.color.successFill },
  goodPressed: { backgroundColor: theme.color.successFillPressed },
  sending: { backgroundColor: theme.color.infoFill },
  failed: { backgroundColor: theme.color.criticalFill },
  offline: {
    backgroundColor: theme.color.offlineFill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.color.offlineEdge,
    // §02: waiting on this phone, not raised.
    ...elevationStyle('flat', theme.elevation),
  },
  pressed: { backgroundColor: theme.color.wash },
  // FE-D7 2. Offline is the wash already, so it presses one step darker, as the design does.
  offlinePressed: { backgroundColor: theme.color.washPressed },
  // `FE-W179`. Glyph and message top-aligned in their own row, the glyph on the first line; the
  // chip still centres that row against the trailing words.
  says: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space.sm },
  message: { flex: 1 },
}));

/**
 * The chip's ground, pressed or not. Exported so the press can be asserted (see `ListItem`).
 * `theme` is the active theme's tokens; left out it is the light set, which is what a caller outside
 * a theme (a test) wants.
 */
export const syncQueueStyle = (
  status: StatusKind,
  pressed: boolean,
  theme: DesignTokens = tokens,
): StyleProp<ViewStyle> => {
  const styles = useStyles.forTheme(theme);
  return [
    styles.base,
    status === 'success' ? styles.good : null,
    status === 'info' ? styles.sending : null,
    status === 'critical' ? styles.failed : null,
    status === 'offline' ? styles.offline : null,
    pressed
      ? status === 'offline'
        ? styles.offlinePressed
        : status === 'success'
          ? styles.goodPressed
          : styles.pressed
      : null,
  ];
};

export const SyncQueueIndicator = ({
  state,
  onPress,
  actionLabel,
}: SyncQueueIndicatorProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  useLanguage();
  const { status, message, meta } = describe(state);
  const trailing = actionLabel ?? meta;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={trailing === '' ? message : `${message}. ${trailing}`}
      onPress={onPress}
      style={({ pressed }) => syncQueueStyle(status, pressed, theme)}
    >
      <View style={styles.says}>
        <StatusGlyph kind={status} lineHeight={tokens.typography.body.lineHeight} />
        <View style={styles.message}>
          <Heading>{message}</Heading>
        </View>
      </View>
      {trailing === '' ? null : <Label muted>{trailing}</Label>}
    </Pressable>
  );
};
