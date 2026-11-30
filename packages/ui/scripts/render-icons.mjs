#!/usr/bin/env node
/**
 * Renders Celadon's icon set to PNGs, with a headless Chrome or Edge already on the machine -- no
 * image library and no `react-native-svg` (a native module) is added to the project. It is the same
 * approach `apps/field/scripts/render-figures.mjs` takes for the lesson figures.
 *
 * The paths are the ones in the approved design file (`Elmiron Field Redesign.html`, the `IC` table),
 * drawn on its 24-unit grid with round caps and joins. Each icon is written twice:
 *
 *   <name>.png      stroke 1.75  -- the 24pt icon in a tile, a tab, a button
 *   <name>-sm.png   stroke 2.4   -- the design's `sm()` glyph, drawn small (16pt) and so heavier
 *
 * Both are black on a transparent ground, 4x (96px), and are tinted with `tintColor` in the app, so
 * one file serves every colour. Run:  node packages/ui/scripts/render-icons.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/icons');

const IC = {
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  chev: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  back: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  check: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.4 2.8 2.8L16.2 9.5"/>',
  tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5"/><path d="M12 7.6v.01"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  calc: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="m9.2 15 2 2 3.8-3.8"/>',
  steth:
    '<path d="M5.5 3.5v5.5a4.5 4.5 0 0 0 9 0V3.5"/><path d="M5 3.5h1.5M13.5 3.5H15"/><path d="M10 13.5V15a5 5 0 0 0 10 0v-1"/><circle cx="20" cy="12" r="2"/>',
  user: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="10" r="3"/><path d="M6.2 18.6c1.2-2.3 3.3-3.4 5.8-3.4s4.6 1.1 5.8 3.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  nav: '<path d="M3.5 11 20.5 3.5 13 20.5 11 13z"/>',
  login:
    '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M4 12h10m-3.5-3.5L14 12l-3.5 3.5"/>',
  logout:
    '<path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10"/><path d="M10 12h10m-3.5-3.5L20 12l-3.5 3.5"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  book: '<path d="M12 6.5C10.5 5 8 4.5 3.5 4.5v13c4.5 0 7 .5 8.5 2 1.5-1.5 4-2 8.5-2v-13c-4.5 0-7 .5-8.5 2z"/><path d="M12 6.5v13"/>',
  gauge:
    '<path d="M3.5 17.5a9 9 0 1 1 17 0"/><path d="m12 14 4-5"/><circle cx="12" cy="14" r="1"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  chat: '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1.2-4.4A8.5 8.5 0 1 1 20.5 12z"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3.5"/><path d="M12 8V4.5M9 13v1M15 13v1"/><circle cx="12" cy="3.5" r="1"/>',
  grad: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11.3V16c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.7M21.5 9v5.5"/>',
  globe:
    '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c3 3 3 16.5 0 19M12 2.5c-3 3-3 16.5 0 19"/>',
  target:
    '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  battery: '<rect x="2.5" y="7.5" width="17" height="9" rx="2.5"/><path d="M22 11v2M6 11v2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.3a2.8 2.8 0 0 1 5.4 1c0 1.8-2.7 2.3-2.7 4"/><path d="M12 17.3v.01"/>',
  x: '<circle cx="12" cy="12" r="9.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a5 5 0 0 1 6.4 0"/><path d="M12 19.5v.01"/>',
};

const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const browser = browsers.find((b) => existsSync(b));
if (!browser) throw new Error('No Chrome or Edge found to render the icons with.');

mkdirSync(out, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'celadon-icons-'));
const SIZE = 96;

const render = (file, body, strokeWidth) => {
  const html = join(work, `${file}.html`);
  writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style></head><body>` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${body}</svg></body></html>`,
  );
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--default-background-color=00000000',
    `--user-data-dir=${join(work, 'profile')}`,
    `--screenshot=${join(out, `${file}.png`)}`,
    `--window-size=${SIZE},${SIZE}`,
    pathToFileURL(html).href,
  ]);
};

for (const [name, body] of Object.entries(IC)) {
  render(name, body, 1.75);
  render(`${name}-sm`, body, 2.4);
  console.log(`${name}`);
}
console.log(`\n${Object.keys(IC).length * 2} icons -> ${out}`);
