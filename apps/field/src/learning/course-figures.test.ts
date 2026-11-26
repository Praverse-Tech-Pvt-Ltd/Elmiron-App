import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FIGURE_KEYS, splitFigures } from './figure-keys';

/**
 * A course file may name a figure the app does not have, and the lesson would then silently show no
 * picture. This reads every course file in `docs/operator/courses` and fails on a name the app lacks,
 * and on a figure that has no picture to bundle.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const coursesDir = join(root, 'docs/operator/courses');
const figuresDir = join(root, 'apps/field/assets/figures');

const courseFiles = readdirSync(coursesDir).filter(
  (f) => f.endsWith('.md') && !f.endsWith('-checklist.md'),
);

describe('lesson figures in the course files', () => {
  it('finds the course files it is meant to check', () => {
    expect(courseFiles.length).toBeGreaterThan(0);
  });

  for (const file of courseFiles) {
    it(`${file} names only figures the app has`, () => {
      const text = readFileSync(join(coursesDir, file), 'utf8');
      const { unknown, figures } = splitFigures(text);
      expect(unknown).toEqual([]);
      for (const key of figures) expect(FIGURE_KEYS).toContain(key);
    });
  }

  it('has a picture and its editable source for every figure', () => {
    const files = new Set(readdirSync(figuresDir));
    for (const key of FIGURE_KEYS) {
      expect(files.has(`${key}.png`), `${key}.png`).toBe(true);
      expect(files.has(`${key}.svg`), `${key}.svg`).toBe(true);
    }
  });
});
