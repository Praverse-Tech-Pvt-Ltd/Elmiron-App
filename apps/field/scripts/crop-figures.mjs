#!/usr/bin/env node
/**
 * Makes the lesson figures the app bundles: each is a crop of an illustration in
 * `apps/field/assets/figures/source/`, written as a same-named PNG beside them. It crops with a headless
 * Chrome or Edge already on the machine -- no image library is added to the project (the same approach
 * `packages/ui/scripts/render-icons.mjs` takes for the icons).
 *
 *   node apps/field/scripts/crop-figures.mjs
 *
 * **Why a crop at all.** The illustrations were made as finished cards: a title ("How the urinary
 * system works") and a reading time ("About 6 minutes") above the picture, and a caption below it. The
 * lesson screen already shows the title and the time, above the figure, so those two lines are cut off
 * and the picture and its caption are kept. The crop is exact pixels (no resampling), so nothing is
 * softened.
 *
 * **To change a figure:** replace its file in `source/`, adjust its rectangle below, run this, and set
 * `aspectRatio` in `src/learning/figure-keys.ts` to width / height (`course-figures.test.ts` fails when
 * the two disagree). A figure is part of the app, not of the course, so a change reaches reps with the
 * next release.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/figures');

/** The part of each 896 x 1200 source to keep, in the source's own pixels. */
export const CROPS = {
  'body-anatomy': { x: 60, y: 275, w: 776, h: 865 },
  'urinary-system': { x: 60, y: 215, w: 776, h: 915 },
  'bladder-wall-layers': { x: 60, y: 190, w: 776, h: 945 },
};

const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const browser = browsers.find((b) => existsSync(b));
if (!browser) throw new Error('No Chrome or Edge found to crop the figures with.');

const work = mkdtempSync(join(tmpdir(), 'figure-crops-'));
for (const [key, { x, y, w, h }] of Object.entries(CROPS)) {
  const source = join(dir, 'source', `${key}.webp`);
  if (!existsSync(source)) throw new Error(`Missing source image: ${source}`);
  const html = join(work, `${key}.html`);
  writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:#fff}` +
      `img{position:absolute;left:${String(-x)}px;top:${String(-y)}px;display:block}</style></head>` +
      `<body><img src="${pathToFileURL(source).href}"></body></html>`,
  );
  const out = join(dir, `${key}.png`);
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--user-data-dir=${join(work, 'profile')}`,
    `--screenshot=${out}`,
    `--window-size=${String(w)},${String(h)}`,
    pathToFileURL(html).href,
  ]);
  console.log(`${key} -> ${key}.png (${String(w)}x${String(h)}, aspect ${(w / h).toFixed(4)})`);
}
