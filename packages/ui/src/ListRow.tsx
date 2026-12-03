import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { Heading, Secondary } from './Text';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { IconTile } from './IconTile';
import { elevationStyle } from './depth';
import { makeStyles, useTheme } from './theme';

/**
 * The plain row: a title, an optional detail, an optional press — and, as Celadon draws it, an optional
 * 44pt icon tile (or any `leading` element, such as an `Avatar`) at the start, something at the end
 * (`trailing`, such as a `Badge`) and a chevron when the row opens something.
 *
 * Phase 1 §05 specifies `ListItem` — 70pt, with a mandatory status glyph — for every row that reports
 * the state of a visit. This one stays for rows that report no state at all, such as a navigation
 * destination, and it takes its size and its press fill from the tokens.
 *
 * **Alone it is its own card; inside a `ListGroup` it is a flat row** in the group's one white card,
 * with a hairline between rows — the design's list.
 */
export interface ListRowProps {
  readonly title: string;
  readonly detail?: string;
  /** Omit for a row that only displays. A row without this is not pressable. */
  readonly onPress?: () => void;
  /** A line icon on a soft green tile, at the start. */
  readonly icon?: IconName;
  /** Replaces `icon`: anything that belongs at the start of the row, such as an `Avatar`. */
  readonly leading?: ReactNode;
  /** At the end, before any chevron — a `Badge`, a time. */
  readonly trailing?: ReactNode;
  /** Defaults to true for a pressable row with no `trailing`. */
  readonly chevron?: boolean;
  /** The grey tile, for a row whose thing is not live yet. Only with `icon`. */
  readonly iconMuted?: boolean;
  /** More under the title and detail — a badge, a note. */
  readonly children?: ReactNode;
}

/** True inside a `ListGroup`, whose one card the rows then share. */
export const ListGroupContext = createContext(false);

const useStyles = makeStyles((theme) => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: tokens.space.md,
    minHeight: tokens.target.secondary,
  },
  // Alone: the row is its own card, with the one-layer edge `ListItem` has.
  card: {
    borderRadius: tokens.radius.card,
    backgroundColor: theme.color.surface,
    ...elevationStyle('hairline', theme.elevation),
  },
  words: { flex: 1, gap: tokens.space.xxs },
  // §05: press darkens the fill. It never fades and never scales.
  pressed: { backgroundColor: theme.color.wash },
  end: { alignItems: 'flex-end', gap: tokens.space.xs },
}));

export const ListRow = ({
  title,
  detail,
  onPress,
  icon,
  leading,
  trailing,
  chevron,
  iconMuted = false,
  children,
}: ListRowProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  const grouped = useContext(ListGroupContext);
  const showChevron = chevron ?? (onPress !== undefined && trailing === undefined);
  const body = (
    <>
      {leading ?? (icon === undefined ? null : <IconTile icon={icon} muted={iconMuted} />)}
      <View style={styles.words}>
        <Heading>{title}</Heading>
        {/* `FE-W178`. A row's detail is a line of prose ("Started 3 Oct · Due 15 Oct"), not a label. */}
        {detail === undefined ? null : <Secondary>{detail}</Secondary>}
        {children}
      </View>
      {trailing === undefined ? null : <View style={styles.end}>{trailing}</View>}
      {showChevron ? <Icon color={theme.color.textSecondary} name="chev" size={16} small /> : null}
    </>
  );

  if (onPress === undefined) {
    return <View style={[styles.base, grouped ? null : styles.card]}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        grouped ? null : styles.card,
        pressed ? styles.pressed : null,
      ]}
    >
      {body}
    </Pressable>
  );
};
