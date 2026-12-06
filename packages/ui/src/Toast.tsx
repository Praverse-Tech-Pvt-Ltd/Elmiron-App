import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Animated, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import { BodyText } from './Text';
import { StatusGlyph } from './StatusGlyph';
import type { StatusKind } from './StatusGlyph';
import { elevationStyle } from './depth';
import { useEntrance } from './motion';
import { makeStyles } from './theme';

/** §05: five seconds. Long enough to read a short line, short enough not to nag. */
export const TOAST_DURATION_MS = 5000;

/**
 * Phase 1 §05: above the reach zone, five seconds, never blocks.
 *
 * "Never blocks" is the load-bearing word and it is why this sits in a
 * `pointerEvents="box-none"` overlay rather than in a modal. An MR checking in at
 * a clinic door is mid-task; a confirmation that steals the next tap costs more
 * than the confirmation is worth. Everything under the toast stays live, including
 * the primary action it is reporting on.
 *
 * It sits *above* the reach zone rather than inside it for the same reason — the
 * zone belongs to the screen's primary action, and a toast that lands on top of
 * that is a toast the thumb dismisses by accident.
 *
 * The action is optional and single. Two actions on a five-second timer is a
 * decision nobody can make in five seconds.
 */
export interface ToastAction {
  readonly label: string;
  readonly onPress: () => void;
}

export interface ToastProps {
  readonly message: string;
  readonly status: StatusKind;
  readonly onDismiss: () => void;
  readonly action?: ToastAction;
  /** Overridable for tests. Defaults to §05's five seconds. */
  readonly durationMs?: number;
}

const useStyles = makeStyles((theme) => ({
  overlay: { position: 'absolute', left: 0, right: 0, paddingHorizontal: tokens.space.md },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    backgroundColor: theme.color.surface,
    borderRadius: tokens.radius.control,
    paddingVertical: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
    minHeight: tokens.target.secondary,
    // FE-W101. Floating over the content, a step above the cards it passes over.
    ...elevationStyle('floating', theme.elevation),
  },
  // `FE-W179`. The glyph and the message share a top-aligned row of their own, so a message that
  // wraps keeps the glyph on its first line, while the row as a whole stays centred on the action.
  says: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space.sm },
  message: { flex: 1 },
  action: {
    justifyContent: 'center',
    paddingHorizontal: tokens.space.sm,
    borderRadius: tokens.radius.well,
    minHeight: tokens.target.floor,
  },
  actionPressed: { backgroundColor: theme.color.wash },
  // `FE-W177`. A tappable label, so the tappable step (14) — it was `label`'s 13.5, under Phase 1's
  // floor. The control weight stays: it is the toast's one button.
  actionLabel: {
    color: theme.color.accent,
    fontSize: tokens.typography.tappable.size,
    lineHeight: tokens.typography.tappable.lineHeight,
    fontWeight: tokens.typography.control.weight,
    fontFamily: fontFamilyFor(tokens.typography.control.weight),
  },
}));

export const Toast = ({
  message,
  status,
  onDismiss,
  action,
  durationMs = TOAST_DURATION_MS,
}: ToastProps): ReactNode => {
  const styles = useStyles();
  const { height } = useWindowDimensions();
  // Fades up into place over `quick`; already there under reduce-motion. The toast is live — and
  // its action pressable — from the first frame, so the arrival never delays anything.
  const entrance = useEntrance({ duration: tokens.motion.quick });

  useEffect(() => {
    const timer = setTimeout(onDismiss, durationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [durationMs, onDismiss]);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { bottom: height * tokens.target.reachZoneFraction }]}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        // Always its own native view, so the entrance's opacity settling to 1 is a prop change and
        // never a Fabric reparent of the toast's children (see `text-field-flattening.test.tsx`).
        collapsable={false}
        style={[styles.toast, entrance]}
      >
        <View style={styles.says}>
          <StatusGlyph kind={status} lineHeight={tokens.typography.body.lineHeight} />
          <View style={styles.message}>
            <BodyText>{message}</BodyText>
          </View>
        </View>
        {action === undefined ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={action.onPress}
            style={({ pressed }) => [styles.action, pressed ? styles.actionPressed : null]}
          >
            <Text style={styles.actionLabel}>{action.label}</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
};
