import type { ReactNode } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '@fieldforce/ui-tokens';
import { Heading } from './Text';
import { elevationStyle } from './depth';
import { SurfaceContext } from './surface';
import { useEntrance, useReduceMotion } from './motion';
import { useT } from './i18n';
import { makeStyles } from './theme';

/**
 * Phase 1 §05: every option list. A handle, 70pt rows, a sticky footer, and a
 * scrim that dismisses on press.
 *
 * The sheet exists because of §04, not because it is fashionable. A dropdown opens
 * upward from the control, which puts its options above the middle of the screen
 * and out of a one-thumb reach — the other hand is holding a detail bag. A sheet
 * rises from the bottom, so the first row is already inside the reach zone.
 *
 * Height is capped at 70% of the window and the content scrolls inside that; the
 * footer does not scroll, because the confirming action must not be something the
 * MR has to scroll to find.
 */
export interface BottomSheetProps {
  readonly visible: boolean;
  readonly title: string;
  readonly onDismiss: () => void;
  readonly children: ReactNode;
  /** Pinned below the scroll area. A single primary action, per §04. */
  readonly footer?: ReactNode;
}

const useStyles = makeStyles((theme) => ({
  avoider: { flex: 1 },
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: theme.overlay.scrim,
  },
  sheet: {
    backgroundColor: theme.color.surface,
    borderTopLeftRadius: tokens.radius.card,
    borderTopRightRadius: tokens.radius.card,
    // The bottom padding is set in `SheetBody`, with the gesture inset added (`FE-W180`).
    // FE-W101. The design's sheet shadow, cast upward over the page it covers.
    ...elevationStyle('sheet', theme.elevation),
    // `FE-W191`. Gives way to the keyboard: with a filter field focused the sheet is squeezed into
    // the room above the keyboard instead of running off the top of the screen.
    flexShrink: 1,
  },
  rising: { flexShrink: 1 },
  handleArea: { alignItems: 'center', paddingVertical: tokens.space.sm },
  handle: {
    width: 36,
    height: 4,
    borderRadius: tokens.radius.pill,
    backgroundColor: theme.color.offlineEdge,
  },
  header: { paddingHorizontal: tokens.space.md, paddingBottom: tokens.space.sm },
  content: { paddingHorizontal: tokens.space.md, gap: tokens.space.xs },
  footer: {
    paddingHorizontal: tokens.space.md,
    paddingTop: tokens.space.sm,
    borderTopWidth: 1,
    borderTopColor: theme.color.hairline,
  },
}));

export const BottomSheet = ({
  visible,
  title,
  onDismiss,
  children,
  footer,
}: BottomSheetProps): ReactNode => {
  const styles = useStyles();
  const { t } = useT();
  const { height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();

  // FE-W101. The scrim fades and the sheet rises through it, rather than the whole modal — scrim
  // included — sliding up from the bottom edge as one slab. Under reduce-motion neither moves.
  return (
    <Modal
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onDismiss}
      transparent
      visible={visible}
    >
      {/*
        The scrim is the dismiss target, so it is a Pressable rather than a View.
        The sheet sits inside it and stops the press going through — without that,
        a tap anywhere on the sheet closes it, including a tap on a row.
      */}
      {/*
        `FE-W191`. A sheet can hold a text field (the unplanned visit's doctor filter). A Modal is its
        own window, and under Android's edge-to-edge layout nothing resizes it for the keyboard, so
        the sheet — anchored to the bottom — would sit under the keyboard. The same padding
        `Screen` uses (`FE-W187`) lifts it.
      */}
      <KeyboardAvoidingView behavior="padding" style={styles.avoider}>
        <Pressable
          accessibilityLabel={t('common.close')}
          accessibilityRole="button"
          onPress={onDismiss}
          style={styles.scrim}
        >
          <SheetBody height={height} title={title} footer={footer}>
            {children}
          </SheetBody>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/**
 * The sheet itself, separate so it owns its entrance: it mounts when the sheet opens, so the rise
 * plays on every opening and never on a re-render of an open sheet.
 */
const SheetBody = ({
  height,
  title,
  footer,
  children,
}: {
  readonly height: number;
  readonly title: string;
  readonly footer: ReactNode;
  readonly children: ReactNode;
}): ReactNode => {
  const styles = useStyles();
  // Rises a sheet-height's fraction, not the full screen: arrival, not travel.
  const entrance = useEntrance({ duration: tokens.motion.gentle, rise: tokens.space.xl * 2 });
  // `FE-W180`. The sheet runs to the bottom edge, so its last row and its footer sat under the
  // gesture bar. The inset is added to the token padding, as `Screen` does: one is the design's
  // margin, the other the device's hardware.
  const insets = useSafeAreaInsets();
  return (
    <Animated.View collapsable={false} style={[entrance, styles.rising]}>
      <Pressable
        accessibilityRole="none"
        accessibilityViewIsModal
        onPress={() => {
          // Swallows the press. The scrim above must not see it.
        }}
        style={[
          styles.sheet,
          { maxHeight: height * 0.7, paddingBottom: tokens.space.lg + insets.bottom },
        ]}
      >
        {/*
          `FE-W176`. The sheet is paper wherever it was opened from. A `Select` inside a hero card
          would otherwise hand its hero ink to the sheet's title and rows: light on light.
        */}
        <SurfaceContext.Provider value="paper">
          <View style={styles.handleArea}>
            <View style={styles.handle} />
          </View>
          <View style={styles.header}>
            <Heading>{title}</Heading>
          </View>
          {/* A tap on a row while the filter's keyboard is up chooses the row in one tap. */}
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer === undefined ? null : <View style={styles.footer}>{footer}</View>}
        </SurfaceContext.Provider>
      </Pressable>
    </Animated.View>
  );
};
