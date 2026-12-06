import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { darkTokens, tokens } from '@fieldforce/ui-tokens';
import {
  AppearanceProvider,
  ThemeProvider,
  makeStyles,
  themeStore,
  useColorSchemeName,
  useTheme,
} from './theme';
import { Banner } from './Banner';
import { Button } from './Button';
import { Card } from './Card';
import { IconTile } from './IconTile';
import { BodyText } from './Text';

/**
 * The theme reaches the components: light by default, dark when asked, and a change repaints.
 */
/** The phone's own light/dark answer. jest's React Native preset makes  a mock. */
const phoneIs = (scheme: 'light' | 'dark'): void => {
  jest.mocked(useColorScheme).mockReturnValue(scheme);
};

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

afterEach(async () => {
  jest.restoreAllMocks();
  phoneIs('light');
  await act(async () => {
    themeStore.choose('light');
    await Promise.resolve();
  });
});

const Probe = (): ReactNode => {
  const theme = useTheme();
  const name = useColorSchemeName();
  return (
    <Text>
      {name}:{theme.color.background}
    </Text>
  );
};

describe('useTheme', () => {
  it('is the light tokens with no provider — a test, the console, anything outside the app', async () => {
    await render(<Probe />);
    expect(screen.getByText(`light:${tokens.color.background}`)).toBeTruthy();
  });

  it('is the dark tokens inside a dark provider', async () => {
    await render(
      <ThemeProvider scheme="dark">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText(`dark:${darkTokens.color.background}`)).toBeTruthy();
  });
});

describe('makeStyles', () => {
  const useStyles = makeStyles((theme) => ({ box: { backgroundColor: theme.color.surface } }));
  const Box = (): ReactNode => {
    const styles = useStyles();
    return <View style={styles.box} testID="box" />;
  };

  it('builds the sheet for the theme in force', async () => {
    await render(<Box />);
    expect(rootStyle()['backgroundColor']).toBe(tokens.color.surface);

    await render(
      <ThemeProvider scheme="dark">
        <Box />
      </ThemeProvider>,
    );
    expect(rootStyle()['backgroundColor']).toBe(darkTokens.color.surface);
  });

  it('keeps one sheet per theme, so a re-render is a lookup and not a rebuild', () => {
    expect(useStyles.forTheme(tokens)).toBe(useStyles.forTheme(tokens));
    expect(useStyles.forTheme(tokens)).not.toBe(useStyles.forTheme(darkTokens));
  });
});

describe('AppearanceProvider', () => {
  it('wears light until a rep chooses otherwise, even on a phone set to dark', async () => {
    phoneIs('dark');
    await render(
      <AppearanceProvider>
        <Probe />
      </AppearanceProvider>,
    );
    expect(screen.getByText(`light:${tokens.color.background}`)).toBeTruthy();
  });

  it('wears dark when the rep chose dark, and repaints the moment they do', async () => {
    await render(
      <AppearanceProvider>
        <Probe />
      </AppearanceProvider>,
    );
    expect(screen.getByText(/^light:/u)).toBeTruthy();

    await act(async () => {
      themeStore.choose('dark');
      await Promise.resolve();
    });
    expect(screen.getByText(`dark:${darkTokens.color.background}`)).toBeTruthy();
  });

  it('follows the phone for system default', async () => {
    phoneIs('dark');
    await act(async () => {
      themeStore.choose('system');
      await Promise.resolve();
    });
    await render(
      <AppearanceProvider>
        <Probe />
      </AppearanceProvider>,
    );
    expect(screen.getByText(`dark:${darkTokens.color.background}`)).toBeTruthy();
  });
});

describe('the shared components wear the theme', () => {
  const inDark = (node: ReactNode): ReactElement => (
    <ThemeProvider scheme="dark">{node}</ThemeProvider>
  );

  it('draws a card on the dark surface, and the same card on the light one in light', async () => {
    await render(
      <Card>
        <BodyText>Next visit</BodyText>
      </Card>,
    );
    expect(flatten(screen.getByText('Next visit').parent?.props['style'])['backgroundColor']).toBe(
      tokens.color.surface,
    );

    await render(
      inDark(
        <Card>
          <BodyText>Next visit</BodyText>
        </Card>,
      ),
    );
    expect(flatten(screen.getByText('Next visit').parent?.props['style'])['backgroundColor']).toBe(
      darkTokens.color.surface,
    );
  });

  it('puts the dark ink on the mint primary button, and light ink on the page text', async () => {
    await render(inDark(<Button label="Check in" onPress={() => undefined} />));
    const label = flatten(screen.getByText('Check in').props['style']);
    expect(label['color']).toBe(darkTokens.color.onAccent);
    expect(darkTokens.color.onAccent).not.toBe(tokens.color.onAccent);

    await render(inDark(<BodyText>Words</BodyText>));
    expect(flatten(screen.getByText('Words').props['style'])['color']).toBe(
      darkTokens.color.textPrimary,
    );
  });

  it('keeps the words on the hero light in dark, which the primary’s dark ink must not touch', async () => {
    await render(
      inDark(
        <Card tone="hero">
          <BodyText>Dr S. Iyer</BodyText>
        </Card>,
      ),
    );
    expect(flatten(screen.getByText('Dr S. Iyer').props['style'])['color']).toBe(
      darkTokens.color.onHero,
    );
  });

  it('tints an icon tile and a banner from the dark set', async () => {
    await render(inDark(<IconTile icon="book" />));
    expect(rootStyle()['backgroundColor']).toBe(darkTokens.color.successFill);

    await render(inDark(<Banner tone="attention" title="Heads up" />));
    expect(JSON.stringify(screen.toJSON())).toContain(darkTokens.color.attentionFill);
  });
});
