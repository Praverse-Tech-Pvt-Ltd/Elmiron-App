import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';

/**
 * A figure in a lesson: a labelled diagram (anatomy, a section through a tissue) shown above the
 * lesson's text, in the same slot as the video. The picture is the app's own bundled asset, handed in
 * as `source`, so the design system takes no media dependency and a figure needs no signal.
 *
 * - The numbers and names are drawn INTO the picture; the lesson's text says what each one is, so the
 *   explanation stays real text a screen reader can read and a rep can select.
 * - `description` is what a screen reader hears on the picture: what it shows, not "image".
 * - The picture keeps its own proportions (`aspectRatio`), so a tall diagram is never squashed.
 * - Nothing animates.
 */
const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: tokens.radius.well,
    overflow: 'hidden',
    backgroundColor: tokens.color.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.color.hairline,
  },
  image: { width: '100%', height: '100%' },
});

export const LessonFigure = ({
  source,
  aspectRatio,
  description,
}: {
  readonly source: ImageSourcePropType;
  /** Width divided by height of the picture. */
  readonly aspectRatio: number;
  readonly description: string;
}): ReactNode => (
  <View style={[styles.frame, { aspectRatio }]}>
    <Image
      accessibilityIgnoresInvertColors
      accessibilityLabel={description}
      accessibilityRole="image"
      accessible
      resizeMode="contain"
      source={source}
      style={styles.image}
    />
  </View>
);
