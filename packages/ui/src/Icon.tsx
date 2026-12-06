import type { ReactNode } from 'react';
import { Image, StyleSheet } from 'react-native';
import { ICON_SOURCES, ICON_SOURCES_SM } from './icon-sources';
import type { IconName } from './icon-sources';
import { useSurfaceInk } from './surface';

export { ICON_NAMES } from './icon-sources';
export type { IconName } from './icon-sources';

/**
 * Celadon's line icons: the approved design's own paths, rendered once to transparent PNGs
 * (`packages/ui/scripts/render-icons.mjs`) and tinted here.
 *
 * **Not an icon font and not `react-native-svg`.** `TabIcon` explains why this app avoids both: a font
 * can arrive as tofu on the OEM stacks the product targets, and an SVG library is a native module. A
 * tinted image is neither, and it is how the lesson figures already reach the screen.
 *
 * **An icon never carries meaning alone** (§05): this one is hidden from screen readers, and the
 * words beside it say what it means. That is also why it takes no label of its own.
 *
 * `small` is the design's 16pt glyph, drawn at a heavier stroke so it holds its weight at that size.
 */
export interface IconProps {
  readonly name: IconName;
  /** Points. 24 for an icon in a tile, 16 with `small`. */
  readonly size?: number;
  /** Defaults to the ink of the surface it sits on, so inside the hero it comes out white. */
  readonly color?: string;
  /** Muted ink instead of primary, when no `color` is given. */
  readonly muted?: boolean;
  readonly small?: boolean;
}

// Not `flex: 0`: React Native Web writes that as `flex: 0 1 0%`, whose 0% basis beats the stated size
// in a row. See `IconTile.tsx` and `icon-tile-web-layout.test.tsx`.
const styles = StyleSheet.create({ image: { flexGrow: 0, flexShrink: 0 } });

export const Icon = ({
  name,
  size = 24,
  color,
  muted = false,
  small = false,
}: IconProps): ReactNode => {
  const ink = useSurfaceInk(muted);
  return (
    <Image
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      resizeMode="contain"
      source={(small ? ICON_SOURCES_SM : ICON_SOURCES)[name]}
      style={[styles.image, { width: size, height: size, tintColor: color ?? ink }]}
    />
  );
};
