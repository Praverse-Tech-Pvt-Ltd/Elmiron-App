import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import type { DesignTokens } from '@fieldforce/ui-tokens';
import { BodyText, Label, Secondary } from './Text';
import { StatusGlyph } from './StatusGlyph';
import type { StatusKind } from './StatusGlyph';
import { elevationStyle } from './depth';
import { makeStyles, useTheme } from './theme';

/**
 * Phase 1 §05: 70pt minimum, status glyph mandatory, colour never alone.
 *
 * `status` has no default. A row in this app always means something has or has not
 * happened to a visit — synced, declined, saved on the phone, not in today's plan
 * — and a row that renders without saying which is a row whose state the MR has to
 * guess. Making it required puts that decision at the call site, where the answer
 * is known.
 *
 * `detail` carries the words for the same state, so the glyph is reinforcement and
 * never the only carrier. §02.
 */
export interface ListItemProps {
  readonly title: string;
  /** The state in words — "09:20 · consented · synced". Required, per §02. */
  readonly detail: string;
  readonly status: StatusKind;
  /** Trailing metadata, usually a time. */
  readonly meta?: string;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  /** Omit for a row that only displays. A row without this is not pressable. */
  readonly onPress?: () => void;
}

const useStyles = makeStyles((theme) => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    paddingVertical: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
    borderRadius: tokens.radius.card,
    backgroundColor: theme.color.surface,
    minHeight: tokens.target.row,
    // FE-W101. Phase 1's row shadow — one 2pt layer, cheap enough for every row of a long list —
    // so a white row on warm paper has an edge without an outline.
    ...elevationStyle('hairline', theme.elevation),
  },
  text: { flex: 1, gap: tokens.space.xxs },
  // `FE-W179`. Top-aligned, the glyph on the detail's first line: "09:20 · consented · synced" in
  // Hindi, or at a large font size, wraps — and a centred glyph then floated beside the middle.
  detail: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space.xs },
  pressed: { backgroundColor: theme.color.wash },
  selected: { backgroundColor: theme.color.successFill },
  // FE-D7 2. Each ground presses to its own darker step, as the design's `style-active` does. The
  // offline row used to press to `wash`, which is `offlineFill` — a press that changed nothing.
  offlinePressed: { backgroundColor: theme.color.washPressed },
  selectedPressed: { backgroundColor: theme.color.successFillPressed },
  offline: {
    backgroundColor: theme.color.offlineFill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.color.offlineEdge,
    // §02: a saved-here row is waiting, not raised.
    ...elevationStyle('flat', theme.elevation),
  },
  disabled: { opacity: 0.5 },
}));

/**
 * The row's ground, pressed or not. Exported so the press can be asserted: React Native drives
 * `pressed` through the responder system, and a fired press event does not flip it.
 * `theme` is the active theme's tokens; left out it is the light set, which is what a caller outside
 * a theme (a test) wants.
 */
export const listItemStyle = (
  status: StatusKind,
  {
    pressed = false,
    selected = false,
    disabled = false,
  }: { readonly pressed?: boolean; readonly selected?: boolean; readonly disabled?: boolean },
  theme: DesignTokens = tokens,
): StyleProp<ViewStyle> => {
  const styles = useStyles.forTheme(theme);
  return [
    styles.base,
    status === 'offline' ? styles.offline : null,
    selected ? styles.selected : null,
    disabled ? styles.disabled : null,
    pressed
      ? selected
        ? styles.selectedPressed
        : status === 'offline'
          ? styles.offlinePressed
          : styles.pressed
      : null,
  ];
};

export const ListItem = ({
  title,
  detail,
  status,
  meta,
  selected = false,
  disabled = false,
  onPress,
}: ListItemProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  const body = (
    <>
      <View style={styles.text}>
        <BodyText>{title}</BodyText>
        <View style={styles.detail}>
          <StatusGlyph kind={status} lineHeight={tokens.typography.secondary.lineHeight} />
          {/* `FE-W178`. The state in words is a line of prose, at the prose step. */}
          <Secondary>{detail}</Secondary>
        </View>
      </View>
      {meta === undefined ? null : <Label muted>{meta}</Label>}
    </>
  );

  if (onPress === undefined || disabled) {
    return (
      <View
        accessibilityState={{ disabled, selected }}
        style={listItemStyle(status, { selected, disabled }, theme)}
      >
        {body}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => listItemStyle(status, { pressed, selected }, theme)}
    >
      {body}
    </Pressable>
  );
};
