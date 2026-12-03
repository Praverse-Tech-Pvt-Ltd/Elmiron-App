import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_THEME_PREFERENCE, isThemePreference, themeStore } from '@fieldforce/ui/theme';
import type { ThemePreference, ThemeStore } from '@fieldforce/ui/theme';
import type { KeyValue } from './data-prefs';

/**
 * The look of the app — light, dark, or following the phone — kept per PHONE.
 *
 * Not per account, for the reason the language is not: this app runs on shared handsets, and the look
 * is a property of the person holding the phone at the sign-in screen, before anybody is signed in.
 * It is read once at start-up, before the first paint (`app/_layout.tsx`), so a rep who chose dark
 * never sees a flash of the pale app first.
 *
 * **The default is light**, and nothing stored means light: the app a rep already knows is the one
 * they get until they open Appearance on Me and choose otherwise. A stored value that is not one of
 * the three choices is ignored for the same reason.
 */
export const THEME_KEY = 'settings.appTheme';

/** Reads the stored choice and applies it. Never throws: a failed read is the default, light. */
export const loadAppTheme = async (
  storage: KeyValue = AsyncStorage,
  store: ThemeStore = themeStore,
): Promise<ThemePreference> => {
  const raw = await storage.getItem(THEME_KEY).catch(() => null);
  store.choose(isThemePreference(raw) ? raw : DEFAULT_THEME_PREFERENCE);
  return store.current();
};

/**
 * Switches the app to `preference` and keeps the choice. Answers what happened, so the screen can say
 * so: `unsaved` when the switch took effect but the phone could not keep it — it holds until the app
 * restarts, which is the same promise the language row makes.
 */
export const chooseAppTheme = async (
  preference: ThemePreference,
  storage: KeyValue = AsyncStorage,
  store: ThemeStore = themeStore,
): Promise<'saved' | 'unsaved'> => {
  store.choose(preference);
  try {
    await storage.setItem(THEME_KEY, preference);
    return 'saved';
  } catch {
    return 'unsaved';
  }
};
