import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FIGURES, FIGURE_KEYS, splitFigures } from './figure-keys';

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

  it('has a picture and the illustration it was cropped from, for every figure', () => {
    const files = new Set(readdirSync(figuresDir));
    const sources = new Set(readdirSync(join(figuresDir, 'source')));
    for (const key of FIGURE_KEYS) {
      expect(files.has(`${key}.png`), `${key}.png`).toBe(true);
      expect(sources.has(`${key}.webp`), `source/${key}.webp`).toBe(true);
    }
  });

  it('draws each picture at the proportions the app gives it, so none is squashed or padded', () => {
    for (const key of FIGURE_KEYS) {
      const png = readFileSync(join(figuresDir, `${key}.png`));
      // A PNG's width and height are the two 32-bit numbers right after its 8-byte signature, in the
      // IHDR chunk (bytes 16 to 23).
      const ratio = png.readUInt32BE(16) / png.readUInt32BE(20);
      expect(Math.abs(ratio - FIGURES[key].aspectRatio), key).toBeLessThan(0.002);
    }
  });
});
