import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PREFERENCES,
  createThemeStore,
  isThemePreference,
  resolveScheme,
} from './theme-store';

/**
 * The look is light until a rep chooses otherwise, and `system` means the phone's own answer.
 */
describe('the default', () => {
  it('is light — the app a rep already knows', () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe('light');
    expect(createThemeStore().current()).toBe('light');
  });

  it('offers exactly three looks, the phone’s own first', () => {
    expect(THEME_PREFERENCES).toEqual(['system', 'light', 'dark']);
  });
});

describe('resolveScheme', () => {
  it('is the choice itself when the rep chose light or dark, whatever the phone says', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('dark', null)).toBe('dark');
  });

  it('is the phone’s answer for system', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
  });

  it('is light for system when the phone gives no answer', () => {
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', undefined)).toBe('light');
    expect(resolveScheme('system', 'unspecified')).toBe('light');
  });
});

describe('isThemePreference', () => {
  it('accepts the three looks and nothing else', () => {
    for (const value of THEME_PREFERENCES) expect(isThemePreference(value)).toBe(true);
    for (const value of ['', 'Dark', 'auto', 'sepia', null, undefined, 1]) {
      expect(isThemePreference(value)).toBe(false);
    }
  });
});

describe('the store', () => {
  it('tells its listeners when the choice changes, and only then', () => {
    const store = createThemeStore();
    let heard = 0;
    const stop = store.subscribe(() => {
      heard += 1;
    });
    store.choose('dark');
    store.choose('dark');
    store.choose('system');
    expect(heard).toBe(2);
    stop();
    store.choose('light');
    expect(heard).toBe(2);
    expect(store.current()).toBe('light');
  });
});
