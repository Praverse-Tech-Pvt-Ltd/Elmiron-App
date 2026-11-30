import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ViewStyle } from 'react-native';

/**
 * Celadon's signature: contour lines, like the rings of a topographic map, drawn in a quiet tint at
 * the corner of the hero card and behind a few screens.
 *
 * Drawn in `View`s: each ring is a rotated ellipse with only a border, so this needs no SVG library
 * (`TabIcon` explains why the app has none). The geometry is the approved design's own `contour()`:
 * `rings` ellipses around (`cx`, `cy`), each 24 wider and 16.5 taller than the last and tilted -18
 * degrees, then a second cluster of three, 120 right and 56 up, tilted 12 degrees the other way.
 *
 * It is decoration and says nothing: it is hidden from screen readers and takes no touches. The
 * parent clips it (`overflow: 'hidden'`) — the rings are meant to run off the card's edge.
 */
export interface ContourMotifProps {
  readonly width: number;
  readonly height: number;
  /** Centre of the main cluster, in this box's own coordinates. */
  readonly cx: number;
  readonly cy: number;
  readonly rings: number;
  /** The line colour, with its alpha already in it. */
  readonly color: string;
  readonly strokeWidth?: number;
}

interface Ring {
  readonly key: string;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly tilt: number;
}

const rings = (cx: number, cy: number, count: number): readonly Ring[] => {
  const main = Array.from({ length: count }, (_, index): Ring => {
    const i = index + 1;
    return { key: `a${String(i)}`, cx, cy, rx: i * 24 + 4, ry: i * 16.5 + 2, tilt: -18 };
  });
  const second = [1, 2, 3].map((i): Ring => ({
    key: `b${String(i)}`,
    cx: cx + 120,
    cy: cy - 56,
    rx: i * 22 - 2,
    ry: i * 14,
    tilt: 12,
  }));
  return [...main, ...second];
};

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', borderRadius: '50%' },
});

export const ContourMotif = ({
  width,
  height,
  cx,
  cy,
  rings: count,
  color,
  strokeWidth = 1.4,
}: ContourMotifProps): ReactNode => (
  <View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    pointerEvents="none"
    style={[styles.box, { width, height }]}
  >
    {rings(cx, cy, count).map((ring) => {
      const style: ViewStyle = {
        left: ring.cx - ring.rx,
        top: ring.cy - ring.ry,
        width: ring.rx * 2,
        height: ring.ry * 2,
        borderWidth: strokeWidth,
        borderColor: color,
        transform: [{ rotate: `${String(ring.tilt)}deg` }],
      };
      return <View key={ring.key} style={[styles.ring, style]} />;
    })}
  </View>
);
