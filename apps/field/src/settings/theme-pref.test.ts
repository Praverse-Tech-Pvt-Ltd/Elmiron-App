import { describe, expect, it } from 'vitest';
import { createThemeStore } from '@fieldforce/ui/theme';
import { THEME_KEY, chooseAppTheme, loadAppTheme } from './theme-pref';
import type { KeyValue } from './data-prefs';

/**
 * The app's look is kept per phone, defaults to light, and ignores anything it does not recognise.
 */
const memory = (
  initial: Record<string, string> = {},
): KeyValue & { values: Record<string, string> } => {
  const values = { ...initial };
  return {
    values,
    getItem: (key) => Promise.resolve(values[key] ?? null),
    setItem: (key, value) => {
      values[key] = value;
      return Promise.resolve();
    },
  };
};

describe('loadAppTheme', () => {
  it('applies a stored dark, and a stored system', async () => {
    const dark = createThemeStore();
    expect(await loadAppTheme(memory({ [THEME_KEY]: 'dark' }), dark)).toBe('dark');
    expect(dark.current()).toBe('dark');

    const system = createThemeStore();
    expect(await loadAppTheme(memory({ [THEME_KEY]: 'system' }), system)).toBe('system');
  });

  it('is light on nothing stored — the app a rep already knows', async () => {
    const store = createThemeStore('dark');
    expect(await loadAppTheme(memory(), store)).toBe('light');
    expect(store.current()).toBe('light');
  });

  it('is light on junk, and on a failed read', async () => {
    expect(await loadAppTheme(memory({ [THEME_KEY]: 'sepia' }), createThemeStore())).toBe('light');
    const broken: KeyValue = {
      getItem: () => Promise.reject(new Error('disk')),
      setItem: () => Promise.resolve(),
    };
    expect(await loadAppTheme(broken, createThemeStore())).toBe('light');
  });
});

describe('chooseAppTheme', () => {
  it('switches the app and keeps the choice', async () => {
    const storage = memory();
    const store = createThemeStore();
    expect(await chooseAppTheme('dark', storage, store)).toBe('saved');
    expect(store.current()).toBe('dark');
    expect(storage.values[THEME_KEY]).toBe('dark');
  });

  it('tells the listeners once, and not at all for the choice already in force', async () => {
    const store = createThemeStore();
    let heard = 0;
    store.subscribe(() => {
      heard += 1;
    });
    await chooseAppTheme('dark', memory(), store);
    await chooseAppTheme('dark', memory(), store);
    expect(heard).toBe(1);
  });

  it('says so when the switch took effect but the phone could not keep it', async () => {
    const store = createThemeStore();
    const failing: KeyValue = {
      getItem: () => Promise.resolve(null),
      setItem: () => Promise.reject(new Error('full')),
    };
    expect(await chooseAppTheme('dark', failing, store)).toBe('unsaved');
    // It still took effect for this session.
    expect(store.current()).toBe('dark');
  });
});
