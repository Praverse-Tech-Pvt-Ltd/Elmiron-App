import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { IconTile } from './IconTile';

/**
 * A fixed-size piece keeps its size in a browser.
 *
 * **Why this exists.** The icon tile (44 wide, 44 tall, the soft green square at the start of a list
 * row) drew correctly on a phone and **vanished in a browser**: on Me, Learning and the visit steps
 * the icons sat bare against the text. The cause was one word, `flex: 0`. On a phone that means "size
 * me by my width and height". React Native Web writes it as the CSS `flex: 0 1 0%`, and the `0%`
 * flex-basis beats `width: 44` in a row, so the tile's width was 0 while its height stayed 44. Measured
 * on the live app: 15 tiles at width 0 on `/me`, each with the right fill and radius.
 *
 * **What is pinned.** The two pieces that state a fixed size say it as `flexGrow: 0` and
 * `flexShrink: 0`, which mean the same on a phone and leave the flex-basis alone in a browser. The
 * test reads the style the component renders, so a `flex` shorthand put back anywhere in the style —
 * the component's own, or one a caller adds — fails it.
 */

const flatten = (style: unknown): Record<string, unknown> =>
  StyleSheet.flatten(style) as Record<string, unknown>;

/** The rendered tree's outermost host node. */
const rootStyle = (): Record<string, unknown> => {
  const tree = screen.toJSON() as unknown;
  const node = (Array.isArray(tree) ? (tree as unknown[])[0] : tree) as {
    readonly props: Record<string, unknown>;
  } | null;
  return flatten(node?.props['style']);
};

describe('a fixed-size piece keeps its size in a browser', () => {
  it('draws the icon tile 44 by 44 with grow and shrink off, never the `flex` shorthand', async () => {
    await render(<IconTile icon="book" />);

    const tile = rootStyle();
    expect(tile['width']).toBe(44);
    expect(tile['height']).toBe(44);
    expect(tile['flex']).toBeUndefined();
    expect(tile['flexGrow']).toBe(0);
    expect(tile['flexShrink']).toBe(0);
  });

  it('draws the muted tile the same way — only the fill changes', async () => {
    await render(<IconTile icon="book" muted />);

    const tile = rootStyle();
    expect(tile['width']).toBe(44);
    expect(tile['flex']).toBeUndefined();
    expect(tile['flexShrink']).toBe(0);
  });

  it('draws an icon at its stated size with grow and shrink off, never the `flex` shorthand', async () => {
    await render(<Icon name="book" size={24} />);

    const icon = rootStyle();
    expect(icon['width']).toBe(24);
    expect(icon['height']).toBe(24);
    expect(icon['flex']).toBeUndefined();
    expect(icon['flexGrow']).toBe(0);
    expect(icon['flexShrink']).toBe(0);
  });
});
