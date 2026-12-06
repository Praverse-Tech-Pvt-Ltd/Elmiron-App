import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { MAX_FONT_SCALE } from './Text';
import { makeStyles } from './theme';

/**
 * A person's initials on a soft green tile — Celadon's doctor avatar. 44pt in a list, 60pt (`large`)
 * on a profile. The tile is hidden from screen readers: the name beside it is what they read.
 */
export interface AvatarProps {
  /** One or two letters. Anything longer is cut to two. */
  readonly initials: string;
  readonly large?: boolean;
}

const useStyles = makeStyles((theme) => ({
  tile: {
    width: 44,
    height: 44,
    borderRadius: tokens.radius.tile,
    backgroundColor: theme.color.successFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { width: 60, height: 60 },
  text: {
    fontFamily: tokens.font.display,
    fontWeight: '700',
    fontSize: 15,
    color: theme.color.accent,
  },
  textLarge: { fontSize: 20 },
}));

/** "Dr Asha Deshpande (DEMO)" -> "AD". Skips the title and anything in brackets. */
export const initialsOf = (name: string): string => {
  const words = name
    .replace(/\([^)]*\)/gu, ' ')
    .split(/\s+/u)
    .filter((word) => word !== '' && !/^(dr|mr|mrs|ms|prof)\.?$/iu.test(word));
  const letters = words.slice(0, 2).map((word) => word.charAt(0).toUpperCase());
  return letters.join('');
};

export const Avatar = ({ initials, large = false }: AvatarProps): ReactNode => {
  const styles = useStyles();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, large ? styles.large : null]}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[styles.text, large ? styles.textLarge : null]}
      >
        {initials.slice(0, 2)}
      </Text>
    </View>
  );
};
