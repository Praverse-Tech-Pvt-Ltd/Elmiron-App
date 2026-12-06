import type { ColorScheme } from '@fieldforce/ui-tokens';

/**
 * Which look the app wears — the PURE half: the choice, how it is kept in memory and how it becomes a
 * colour scheme. The React half (`theme.tsx`) reads this and hands the tokens down.
 *
 * **Three choices, and the default is `light`.** The app has always been the pale Celadon one; a rep
 * who never opens Appearance must see exactly what they saw before. `dark` is the near-black Celadon
 * direction. `system` follows the phone's own light/dark setting, live: switching the phone to dark at
 * night repaints the app with no restart.
 *
 * **One module-level store, not a context**, for the reason the language store is one
 * (`i18n/store.ts`): the choice is made in a row on Me and read at the root, and persisted by
 * `apps/field/src/settings/theme-pref.ts` before the first paint. A subpath export
 * (`@fieldforce/ui/theme`) keeps this half free of React Native, so a logic test can import it.
 */
export type ThemePreference = 'system' | 'light' | 'dark';

/** The order the Appearance rows are drawn in. */
export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

/** What a phone that has never chosen gets: the pale one. */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'light';

/** Whether `value` is a choice — for a string read back from storage. */
export const isThemePreference = (value: unknown): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark';

/**
 * The scheme a choice means right now. `system` is the phone's own answer; a phone that gives none
 * (older web views, some test hosts), or says `unspecified`, is read as light, the app's default.
 */
export const resolveScheme = (
  preference: ThemePreference,
  system: string | null | undefined,
): ColorScheme => {
  if (preference === 'system') return system === 'dark' ? 'dark' : 'light';
  return preference;
};

export interface ThemeStore {
  readonly current: () => ThemePreference;
  readonly subscribe: (listener: () => void) => () => void;
  /** Switches to `preference`; listeners hear it only when it actually changed. */
  readonly choose: (preference: ThemePreference) => void;
}

export const createThemeStore = (
  initial: ThemePreference = DEFAULT_THEME_PREFERENCE,
): ThemeStore => {
  let current: ThemePreference = initial;
  const listeners = new Set<() => void>();
  return {
    current: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    choose: (preference) => {
      if (preference === current) return;
      current = preference;
      for (const listener of listeners) listener();
    },
  };
};

/** The app's one store. */
export const themeStore: ThemeStore = createThemeStore();
