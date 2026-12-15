import { useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import type { DesignTokens } from '@fieldforce/ui-tokens';
import { Secondary } from './Text';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { elevationStyle } from './depth';
import { makeStyles, useTheme } from './theme';

/**
 * Phase 1 §05, the whole button.
 *
 * Four variants and no fifth. `primary` is the one action a screen exists for and
 * originates inside the reach zone; `secondary` is a filled wash with no outline;
 * `quiet` is text only; `destructive` is deliberately *outside* the reach zone, so
 * a resting thumb cannot fire it — that placement is the caller's job, but the
 * variant exists so the caller can see which one it is holding.
 *
 * Two rules from §05 that are enforced here rather than described:
 *
 * - **Press darkens the fill. It never scales and never lightens.** The old
 *   implementation faded the button with `opacity: 0.75`, which over warm paper
 *   lightens it — the opposite of what the design says, and on a mid-range Android
 *   a scale transform drops frames and reads as lag.
 * - **A disabled button always carries a reason line.** `disabled` and `note` are
 *   a union below, so `disabled` without a `note` does not typecheck. §05 exempts
 *   the disabled label from contrast (2.37:1) *because* the reason line is there
 *   to carry the meaning; the exemption without the line is just an unreadable
 *   button.
 *
 * Loading keeps the container and swaps the label, so the width holds — a button
 * that shrinks mid-tap moves the next control under the thumb.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'destructive';

interface ButtonBase {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  /**
   * Swaps the label and blocks the press. The container does not resize.
   */
  readonly loading?: boolean;
  /** Shown in place of `label` while loading. Defaults to the label. */
  readonly loadingLabel?: string;
  /** Celadon: a line icon before the label ("I am here, check in", "Add an unplanned visit"). */
  readonly icon?: IconName;
}

export type ButtonProps = ButtonBase &
  (
    | {
        readonly disabled: true;
        /** Mandatory when disabled. Says why, so the greyed label is not the only signal. */
        readonly note: string;
      }
    | {
        readonly disabled?: false;
        /**
         * Optional supporting line — "will sync later" under an offline check-in.
         * Not an error state and never styled as one.
         */
        readonly note?: string;
      }
  );

const useStyles = makeStyles((theme) => ({
  group: { gap: tokens.space.xs },
  // The ring lives on a wrapper that always reserves its 3px, transparent when
  // unfocused, so focus does not reflow the layout. §05: ring 3px, offset 3.
  ring: {
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: tokens.radius.control + 3,
    padding: 3,
    // FE-D12 V3. Sideways, the 6 reserved above sit OUTSIDE the button's slot, so the button lines
    // up with the cards and fields around it instead of 6dp inside them. Vertically they stay
    // where they were, so the spacing between stacked buttons is unchanged. No reflow on focus.
    marginHorizontal: -6,
  },
  ringFocused: { borderColor: theme.color.accent },
  base: {
    borderRadius: tokens.radius.control,
    paddingHorizontal: tokens.space.md + tokens.space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: tokens.space.sm,
  },
  // FE-W101. The one primary on a screen carries a soft underglow in its own green — Phase 2's
  // primary-action shadow — so the action the screen exists for sits forward of everything else.
  // The glow does not change on press (§05: press darkens the fill, nothing more) and is dropped
  // when disabled, where a lifted button would contradict the reason line beneath it.
  primary: {
    backgroundColor: theme.color.accent,
    // The new design: a 48-high pill with a lit top edge, not a 20-radius block.
    borderRadius: tokens.target.primary / 2,
    experimental_backgroundImage: `linear-gradient(180deg, ${theme.color.accentLift}, ${theme.color.accentShade})`,
    minHeight: tokens.target.primary,
    ...elevationStyle('accent', theme.elevation),
  },
  primaryPressed: {
    backgroundColor: theme.color.accentPressed,
    experimental_backgroundImage: `linear-gradient(180deg, ${theme.color.accentPressed}, ${theme.color.accentPressed})`,
  },
  secondary: { backgroundColor: theme.color.wash, minHeight: tokens.target.secondary },
  secondaryPressed: { backgroundColor: theme.color.washPressed },
  quiet: { backgroundColor: 'transparent', minHeight: tokens.target.secondary },
  quietPressed: { backgroundColor: theme.color.wash },
  destructive: { backgroundColor: 'transparent', minHeight: tokens.target.secondary },
  destructivePressed: { backgroundColor: theme.color.criticalFill },
  disabled: { opacity: 0.5, ...elevationStyle('flat', theme.elevation) },
  label: {
    fontSize: tokens.typography.control.size,
    lineHeight: tokens.typography.control.lineHeight,
    fontWeight: tokens.typography.control.weight,
    fontFamily: fontFamilyFor(tokens.typography.control.weight),
    // FE-D12 V2. The row centres the text box; this centres the lines in it when a doctor's
    // name makes the label wrap.
    textAlign: 'center',
  },
  onAccent: { color: theme.color.onAccent },
  onWash: { color: theme.color.textPrimary },
  onQuiet: { color: theme.color.accent },
  onDestructive: { color: theme.color.critical },
}));

/**
 * The resolved style for a variant in a given state, as a function rather than
 * inline in the JSX.
 *
 * It is named and exported because it is the rule §05 actually states — press
 * darkens the fill, disabled fades it — and a rule that only exists inside a
 * `Pressable`'s style callback cannot be asserted: React Native's press state is
 * driven by the responder system, which a test cannot flip without simulating a
 * touch stream. Pulling it out here makes "pressed primary is #2F5233" a claim the
 * suite can check directly, on the same code path the component renders through.
 *
 * `theme` is the active theme's tokens; left out it is the light set, which is what a caller
 * outside a theme (a test) wants.
 */
export const buttonStyle = (
  variant: ButtonVariant,
  state: { readonly pressed: boolean; readonly disabled: boolean },
  theme: DesignTokens = tokens,
): StyleProp<ViewStyle> => {
  const styles = useStyles.forTheme(theme);
  const fill = {
    primary: styles.primary,
    secondary: styles.secondary,
    quiet: styles.quiet,
    destructive: styles.destructive,
  }[variant];
  const pressed = {
    primary: styles.primaryPressed,
    secondary: styles.secondaryPressed,
    quiet: styles.quietPressed,
    destructive: styles.destructivePressed,
  }[variant];
  return [
    styles.base,
    fill,
    state.pressed ? pressed : null,
    state.disabled ? styles.disabled : null,
  ];
};

export const Button = ({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  loadingLabel,
  icon,
  note,
}: ButtonProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  const ink = {
    primary: styles.onAccent,
    secondary: styles.onWash,
    quiet: styles.onQuiet,
    destructive: styles.onDestructive,
  }[variant];
  const [focused, setFocused] = useState(false);
  const inert = disabled || loading;

  /**
   * The focus ring is for keyboard navigation, which means the console — not a
   * phone.
   *
   * On Android the first focusable view in a window takes focus on mount, so a
   * touch-platform ring paints itself around whichever control happens to be first
   * and never moves. That reads as emphasis. On the permission screens it would
   * silently undo the thing they are built to guarantee: "Allow" and "Not now" are
   * weighted identically, and a ring on the first one is the app leaning on an
   * answer after saying it would not.
   *
   * Nobody tabs through a phone screen, so nothing is lost by scoping it to web,
   * where the ring is doing real work.
   */
  const ringVisible = focused && Platform.OS === 'web';

  return (
    <View style={styles.group}>
      <View style={[styles.ring, ringVisible ? styles.ringFocused : null]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: inert, busy: loading }}
          disabled={inert}
          onBlur={() => {
            setFocused(false);
          }}
          onFocus={() => {
            setFocused(true);
          }}
          onPress={onPress}
          style={({ pressed }) => buttonStyle(variant, { pressed, disabled }, theme)}
        >
          {loading ? (
            <ActivityIndicator
              color={variant === 'primary' ? theme.color.onAccent : theme.color.accent}
              size="small"
            />
          ) : icon === undefined ? null : (
            <Icon
              color={
                variant === 'primary'
                  ? theme.color.onAccent
                  : variant === 'destructive'
                    ? theme.color.critical
                    : variant === 'quiet'
                      ? theme.color.accent
                      : theme.color.textPrimary
              }
              name={icon}
              size={24}
            />
          )}
          <Text style={[styles.label, ink]}>{loading ? (loadingLabel ?? label) : label}</Text>
        </Pressable>
      </View>
      {/*
        `FE-W189`. The reason line is a sentence ("You are outside the clinic's geofence."), so it is
        set at the prose step. Round 1 moved every other sentence off `Label` and left this one —
        the line §05 relies on to carry a disabled button's meaning, at the smallest size.
      */}
      {note === undefined ? null : <Secondary>{note}</Secondary>}
    </View>
  );
};
