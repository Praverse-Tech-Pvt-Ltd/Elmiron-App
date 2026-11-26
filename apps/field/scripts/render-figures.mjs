#!/usr/bin/env node
/**
 * Renders every `apps/field/assets/figures/*.svg` to a same-named PNG, with a headless Chrome or Edge
 * that is already on the machine -- no image library is added to the project. The PNGs are what the
 * app bundles (`apps/field/src/learning/figures.ts`); the SVGs are the editable source.
 *
 *   node apps/field/scripts/render-figures.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/figures');
const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const browser = browsers.find((b) => existsSync(b));
if (!browser) throw new Error('No Chrome or Edge found to render the figures with.');

for (const name of readdirSync(dir).filter((f) => f.endsWith('.svg'))) {
  const svg = readFileSync(join(dir, name), 'utf8');
  const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/u) ?? [];
  const out = join(dir, name.replace(/\.svg$/u, '.png'));
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--screenshot=${out}`,
    `--window-size=${w},${h}`,
    pathToFileURL(join(dir, name)).href,
  ]);
  console.log(`${name} -> ${out.split(/[\/]/u).pop()} (${w}x${h})`);
}
