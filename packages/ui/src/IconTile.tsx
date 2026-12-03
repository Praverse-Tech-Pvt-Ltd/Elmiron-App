import type { ReactNode } from 'react';
import { View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { makeStyles, useTheme } from './theme';

/**
 * Celadon's 44pt icon tile: a line icon on a soft green square, at the start of a list row, a course
 * or a card. `muted` is the grey tile for something that is not live yet.
 */
export interface IconTileProps {
  readonly icon: IconName;
  readonly muted?: boolean;
}

const useStyles = makeStyles((theme) => ({
  tile: {
    width: 44,
    height: 44,
    borderRadius: tokens.radius.tile,
    backgroundColor: theme.color.successFill,
    alignItems: 'center',
    justifyContent: 'center',
    // Not `flex: 0`. React Native Web writes that as `flex: 0 1 0%`, and the 0% basis beats `width: 44`
    // in a row, so the tile drew at width 0 in a browser. These two say "keep my size" on both.
    // Pinned by `icon-tile-web-layout.test.tsx`.
    flexGrow: 0,
    flexShrink: 0,
  },
  muted: { backgroundColor: theme.color.wash },
}));

export const IconTile = ({ icon, muted = false }: IconTileProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.tile, muted ? styles.muted : null]}>
      <Icon color={muted ? theme.color.textSecondary : theme.color.accent} name={icon} size={24} />
    </View>
  );
};
