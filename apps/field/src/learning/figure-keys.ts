/**
 * Lesson figures: the diagrams a lesson can show above its text. A lesson names one on a line of its
 * own in the course file --
 *
 *     Figure: bladder-wall-layers
 *
 * -- and the app draws the bundled picture of that name and removes the line from the text. The
 * pictures are crops of the illustrations in `apps/field/assets/figures/source/` (`node
 * apps/field/scripts/crop-figures.mjs`, which needs no image library) and are bundled in the app, so
 * a figure needs no signal and no storage, and a published lesson that names one keeps meaning the
 * same picture.
 *
 * This file is pure (no image is imported here) so it runs under vitest. The pictures themselves are
 * in `figure-images.ts`.
 *
 * A line naming a figure the app does not have is REMOVED, not shown as text, and reported in
 * `unknown` -- a lesson should not show a rep the word "Figure:". The course test checks that no
 * shipped course names one the app lacks.
 */
export const FIGURE_KEYS = ['body-anatomy', 'urinary-system', 'bladder-wall-layers'] as const;
export type FigureKey = (typeof FIGURE_KEYS)[number];

export interface FigureInfo {
  /** Width divided by height of the picture. */
  readonly aspectRatio: number;
  /** What a screen reader hears on the picture. */
  readonly description: string;
}

export const FIGURES: Readonly<Record<FigureKey, FigureInfo>> = {
  // Each `aspectRatio` is the cropped picture's width over its height in pixels (see the rectangles in
  // `scripts/crop-figures.mjs`); `course-figures.test.ts` fails if they drift apart.
  'body-anatomy': {
    aspectRatio: 776 / 865,
    description:
      'Front view of the torso with the lungs, heart, liver, stomach and intestines labelled, and ' +
      'the kidneys, ureters and bladder of the urinary system in green. The kidneys sit at the back, ' +
      'behind the other organs.',
  },
  'urinary-system': {
    aspectRatio: 776 / 915,
    description:
      'The urinary system from the front, in front of the spine: two kidneys, a ureter running down ' +
      'from each to the bladder, and the urethra leaving the bladder. Arrows show urine flowing ' +
      'down the ureters.',
  },
  'bladder-wall-layers': {
    aspectRatio: 776 / 945,
    description:
      'A section through the bladder wall, from the urine in the bladder outwards: 1 the GAG layer, ' +
      '2 umbrella cells, 3 intermediate cells, 4 basal cells, 5 the basement membrane and 6 the ' +
      'lamina propria. Layers 2 to 4 are the urothelium and layers 1 to 6 together are the mucosa. ' +
      'Below the mucosa are the detrusor muscle and the outer coat.',
  },
};

export const isFigureKey = (value: string): value is FigureKey =>
  (FIGURE_KEYS as readonly string[]).includes(value);

const FIGURE_LINE = /^[ \t]*Figure:[ \t]*(\S*)[ \t]*$/iu;

export interface SplitBody {
  /** The lesson's text without its `Figure:` lines. */
  readonly text: string;
  /** The figures it named, in order, once each. */
  readonly figures: readonly FigureKey[];
  /** Names it used that the app does not have. */
  readonly unknown: readonly string[];
}

export const splitFigures = (body: string): SplitBody => {
  const figures: FigureKey[] = [];
  const unknown: string[] = [];
  const kept: string[] = [];
  for (const line of body.split('\n')) {
    const match = FIGURE_LINE.exec(line.replace(/\r$/u, ''));
    if (match === null) {
      kept.push(line);
      continue;
    }
    const name = (match[1] ?? '').toLowerCase();
    if (isFigureKey(name)) {
      if (!figures.includes(name)) figures.push(name);
    } else {
      unknown.push(name);
    }
  }
  // Removing a line can leave a blank run at the top or a doubled gap in the middle.
  const text = kept
    .join('\n')
    .replace(/\n{3,}/gu, '\n\n')
    .trim();
  return { text, figures, unknown };
};
