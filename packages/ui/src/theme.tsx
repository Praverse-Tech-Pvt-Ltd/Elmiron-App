import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';
import { darkTokens, tokens, tokensFor } from '@fieldforce/ui-tokens';
import type { ColorScheme, DesignTokens } from '@fieldforce/ui-tokens';
import { resolveScheme, themeStore } from './theme-store';
import type { ThemePreference } from './theme-store';

export { THEME_PREFERENCES, isThemePreference, resolveScheme, themeStore } from './theme-store';
export type { ThemePreference, ThemeStore } from './theme-store';

/**
 * The look the app is wearing, as tokens.
 *
 * **Why a context and not `tokens.color` everywhere.** `tokens` is one fixed object (the light one),
 * and a style sheet written at module level with `tokens.color.surface` in it captures that value for
 * the life of the process. A theme that can change while the app is open has to be read at render, so
 * every component that draws a colour or a shadow asks `useTheme()` and builds its styles from what it
 * is given (`makeStyles`). The default is the light tokens, so a component rendered with no provider —
 * a test, the console — looks exactly as it always did.
 *
 * `tokens.space`, `.radius`, `.typography`, `.target`, `.font` and `.motion` are the same in both
 * themes and are still read from `tokens` directly. Only colour, elevation and the scrim differ, and
 * `theme-regression.test.ts` fails the build if one of those three is read from the static `tokens`
 * again.
 */
export const ThemeContext = createContext<DesignTokens>(tokens);

/** The tokens for the look in force: the colours, the shadows and the scrim of the active theme. */
export const useTheme = (): DesignTokens => useContext(ThemeContext);

/** `dark` or `light` — for the few places that need the name (the status bar, a web page's ground). */
export const useColorSchemeName = (): ColorScheme => (useTheme() === darkTokens ? 'dark' : 'light');

/** Wears `scheme` for everything below it. For a test, a story, or a screen shown in a fixed look. */
export const ThemeProvider = ({
  scheme,
  children,
}: {
  readonly scheme: ColorScheme;
  readonly children: ReactNode;
}): ReactNode => (
  <ThemeContext.Provider value={tokensFor(scheme)}>{children}</ThemeContext.Provider>
);

/** The choice on Appearance — a value a component re-renders on. */
export const useThemePreference = (): ThemePreference =>
  useSyncExternalStore(themeStore.subscribe, themeStore.current, themeStore.current);

/**
 * The root of the app's look: reads the choice (`themeStore`) and, for `system`, the phone's own
 * light/dark setting, and hands the matching tokens down. Mounted once, at the root.
 *
 * On the web it also sets the page's own ground and `color-scheme`, so the strip behind the app and
 * the browser's scrollbars and overscroll are dark when the app is — without it a dark app sat on a
 * white page.
 */
export const AppearanceProvider = ({ children }: { readonly children: ReactNode }): ReactNode => {
  const preference = useThemePreference();
  const system = useColorScheme();
  const scheme = resolveScheme(preference, system);
  const theme = tokensFor(scheme);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const { documentElement, body } = document;
    documentElement.style.backgroundColor = theme.color.background;
    documentElement.style.colorScheme = scheme;
    body.style.backgroundColor = theme.color.background;
  }, [scheme, theme.color.background]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
};

/** A hook that answers the style sheet for the active theme, and `forTheme` for code that is not a hook. */
export interface ThemedStyles<S> {
  (): S;
  /** The sheet for a given theme, outside a component — for an exported style function a test calls. */
  readonly forTheme: (theme: DesignTokens) => S;
}

/**
 * Style sheets that follow the theme.
 *
 *     const useStyles = makeStyles((theme) => ({ card: { backgroundColor: theme.color.surface } }));
 *     const Card = () => { const styles = useStyles(); ... };
 *
 * The factory runs once per theme and the result is kept, so a re-render costs a lookup and a theme
 * switch builds each sheet once. Keyed on the tokens object itself, which is one of two constants.
 * `useStyles.forTheme(theme)` is the same lookup for a plain function that is handed the theme.
 */
export const makeStyles = <S extends StyleSheet.NamedStyles<S>>(
  factory: (theme: DesignTokens) => S,
): ThemedStyles<S> => {
  const cache = new WeakMap<DesignTokens, S>();
  const forTheme = (theme: DesignTokens): S => {
    let styles = cache.get(theme);
    if (styles === undefined) {
      styles = StyleSheet.create(factory(theme));
      cache.set(theme, styles);
    }
    return styles;
  };
  return Object.assign((): S => forTheme(useTheme()), { forTheme });
};
