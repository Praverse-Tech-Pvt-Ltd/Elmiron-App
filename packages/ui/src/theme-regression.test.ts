import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * No component reads a theme-dependent token from the static object.
 *
 * **Why this exists.** `tokens` (from `@fieldforce/ui-tokens`) is the LIGHT set and it never changes.
 * A style sheet written at module level with `tokens.color.surface` in it is frozen to light for the
 * life of the process, so the one component that still does it stays pale on a dark screen — a
 * white card on a near-black page, found by a rep and not by a test. The fix is mechanical and easy
 * to forget, so this test forgets for you: colour, elevation and the scrim are read from
 * `useTheme()` (or the factory handed to `makeStyles`), and nowhere else.
 *
 * Space, radius, typography, targets, fonts and motion are identical in both themes and are still read
 * from `tokens`; this only looks for the three that differ, plus the raw palettes.
 */
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const ROOTS = ['packages/ui/src', 'apps/field/app', 'apps/field/src'];

/** The few places that must read the light set on purpose, and why. */
const ALLOWED: Readonly<Record<string, string>> = {
  'packages/ui/src/depth.ts':
    'the default for a caller outside any theme (a test); components pass `theme.elevation`',
  'apps/field/src/maps/clinic-map.tsx':
    'the map’s tiles are always light, so its overlays are always the light colours',
  'apps/field/src/tracking/tracker.tsx':
    'the notification colour is drawn by the OS on its own surface, not by the app’s theme',
};

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules' || name.startsWith('.')) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.tsx?$/u.test(name) ? [path] : [];
  });

const isTest = (path: string): boolean => /\.(test|spec)\.tsx?$/u.test(path);

const files = ROOTS.flatMap((dir) => walk(join(ROOT, dir)))
  .filter((path) => !isTest(path))
  .map((path) => relative(ROOT, path).replaceAll('\\', '/'));

const STATIC_READ = /\btokens\.(color|elevation|overlay)\b|\bbrandPalette\b|\bdarkPalette\b/u;

describe('the theme is read at render, never from the static tokens', () => {
  it('has files to check (a positive control on the scan)', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain('packages/ui/src/Card.tsx');
    expect(files).toContain('apps/field/app/_layout.tsx');
  });

  it('finds no `tokens.color`, `tokens.elevation`, `tokens.overlay` or raw palette in a component', () => {
    const offenders = files
      .filter((path) => !(path in ALLOWED))
      .flatMap((path) => {
        const lines = readFileSync(join(ROOT, path), 'utf8').split('\n');
        return lines
          .map((text, index) => ({ text, line: index + 1 }))
          .filter(({ text }) => STATIC_READ.test(text) && !/^\s*(\/\/|\*|\/\*)/u.test(text))
          .map(({ text, line }) => `${path}:${String(line)}  ${text.trim()}`);
      });
    expect(offenders).toEqual([]);
  });

  it('keeps every allowance honest: each named file exists and still needs it', () => {
    for (const path of Object.keys(ALLOWED)) {
      expect(files, `${path} is allowed but is not in the scan`).toContain(path);
      expect(
        STATIC_READ.test(readFileSync(join(ROOT, path), 'utf8')),
        `${path} no longer reads the static tokens — remove its allowance`,
      ).toBe(true);
    }
  });
});
