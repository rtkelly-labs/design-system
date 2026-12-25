#!/usr/bin/env node
/**
 * How bright each generated background is behind text, measured.
 *
 * One opacity for all of them cannot work. A background that covers most of the
 * frame is louder than a few fine lines drawn in the same ink, and the same ink
 * is louder on paper than on midnight. So each background carries its own
 * default for a dark and a light Level, and this works it out from two things:
 *
 *   - lift:     how far the drawing stands off the bare ground, as the root mean
 *               square of the difference in lightness over the whole frame;
 *   - coverage: how much of the frame is no longer the bare ground.
 *
 * Loudness is `lift * (1 + COVERAGE_WEIGHT * coverage)`, taken at the loudest of
 * several moments in the loop and over several seeds. The default is the
 * strongest opacity whose loudness is within the target and which leaves body
 * text readable everywhere but at the odd crossing.
 *
 * Needs a browser, so it is a command and not a CI gate. Run it after changing
 * how a background looks.
 *
 *   node scripts/calibrate-backgrounds.mjs            write the defaults
 *   node scripts/calibrate-backgrounds.mjs --check    fail if one is stale
 *   node scripts/calibrate-backgrounds.mjs --list     print the measurements
 *   node scripts/calibrate-backgrounds.mjs --impact   print what other settings would do:
 *                                                     each Level, density and brightness,
 *                                                     and how much there is to draw
 *
 * Every number comes from fixed seeds and moments, so the same source and browser
 * always give the same answer. Loudness is printed as a share of the target: 100%
 * is as loud as a backdrop is meant to be.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { chromium } from '@playwright/test';
import esbuild from 'esbuild';

import { ROOT } from './module-graph.mjs';

const TARGET = { dark: 5.4, light: 4.3 };
const COVERAGE_WEIGHT = 0.4;
/** Percent of the frame where `text.secondary` may be under 4.5:1. */
const UNREADABLE = 0.25;

const LIB = path.join(ROOT, 'src/lib/backgrounds');
const flag = (name) => process.argv.includes(name);

const { outputFiles } = await esbuild.build({
  stdin: {
    resolveDir: LIB,
    contents: `
      export { BACKGROUNDS } from './registry';
      export { sceneOptions } from './types';
      export { paintFrame } from './canvasPen';
      export { backdropCeiling } from './legibility';
      export { LEVELS } from '../../theme/levels';
    `,
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'lib',
});

// Another build of Chromium than the one Playwright downloads can be named here.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();
await page.addScriptTag({ content: outputFiles[0].text });
const rows = await page.evaluate(
  ({ TARGET, COVERAGE_WEIGHT, UNREADABLE, impact }) => {
    const { BACKGROUNDS, LEVELS, backdropCeiling, paintFrame, sceneOptions } = globalThis.lib;
    const [W, H] = [640, 360];
    const linear = Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
    const luminance = (r, g, b) => 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
    const hex = (h) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
    const context = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });

    /** The frames of one background on one Level, as [red, green, blue, alpha] bytes. */
    const frames = (background, level, density) => {
      const roles = { from: level.accent.primary, to: level.accent.primary, ground: level.surface.base, ceiling: backdropCeiling('base', false) };
      return [1, 2, 3].flatMap((seed) => {
        const options = sceneOptions(background, { seed, density });
        const scene = background.sample(options);
        return [0, 0.3, 0.65].map((t) => {
          paintFrame(context, background, scene, options, roles, t);
          return context.getImageData(0, 0, W, H).data;
        });
      });
    };

    const measure = (pixels, level, opacity) => {
      const ground = hex(level.surface.base);
      const bare = Math.cbrt(luminance(...ground));
      const text = luminance(...hex(level.text.secondary));
      let square = 0;
      let covered = 0;
      let unreadable = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const a = (pixels[i + 3] / 255) * opacity;
        if (a === 0) continue;
        const at = (k) => Math.round(pixels[i + k] * a + ground[k] * (1 - a));
        const light = luminance(at(0), at(1), at(2));
        const off = Math.cbrt(light) - bare;
        square += off * off;
        if (Math.abs(off) > 0.01) covered++;
        if ((Math.max(light, text) + 0.05) / (Math.min(light, text) + 0.05) < 4.5) unreadable++;
      }
      const n = W * H;
      const lift = Math.sqrt(square / n) * 100;
      const coverage = covered / n;
      return { lift, coverage, loudness: lift * (1 + COVERAGE_WEIGHT * coverage), unreadable: (unreadable / n) * 100 };
    };

    /** Style changes and points in a frame: what drawing costs, on any machine. */
    const work = (background, density) => {
      const options = sceneOptions(background, { seed: 1, density });
      let strokes = 0;
      let points = 0;
      const count = () => void points++;
      const nothing = () => {};
      const counter = {
        canvas: { width: W, height: H }, setTransform: nothing, clearRect: nothing, beginPath: nothing, closePath: nothing,
        moveTo: count, lineTo: count, arc: count, stroke: () => void strokes++, fill: () => void strokes++,
      };
      paintFrame(counter, background, background.sample(options), options, { from: 'a', to: 'a', ground: 'b', ceiling: 1 }, 0.3);
      return { strokes, points };
    };

    if (impact) {
      return BACKGROUNDS.map((background) => ({
        name: background.name,
        densities: [0.2, background.density, 0.9].map((density) => ({
          density,
          ...work(background, density),
          levels: Object.values(LEVELS).map((level) => {
            const all = frames(background, level, density);
            return [0.5, 1].map((brightness) => {
              const at = all.map((pixels) => measure(pixels, level, background.weight.backdrop[level.polarity] * brightness));
              return {
                loudness: (Math.max(...at.map((m) => m.loudness)) / TARGET[level.polarity]) * 100,
                unreadable: Math.max(...at.map((m) => m.unreadable)),
              };
            });
          }),
        })),
      }));
    }

    return BACKGROUNDS.map((background) => {
      const row = { name: background.name };
      for (const level of Object.values(LEVELS)) {
        const all = frames(background, level);
        const loudest = (opacity) =>
          all.map((pixels) => measure(pixels, level, opacity)).reduce((a, b) => ({
            lift: Math.max(a.lift, b.lift),
            coverage: Math.max(a.coverage, b.coverage),
            loudness: Math.max(a.loudness, b.loudness),
            unreadable: Math.max(a.unreadable, b.unreadable),
          }));
        const passes = (m) => m.loudness <= TARGET[level.polarity] && m.unreadable <= UNREADABLE;
        const full = loudest(1);
        // Twentieths, found by halving: loudness only grows with opacity.
        let [low, high] = [2, 20];
        if (passes(full)) low = 20;
        while (low < high) {
          const middle = Math.ceil((low + high) / 2);
          if (passes(loudest(middle / 20))) low = middle;
          else high = middle - 1;
        }
        row[level.polarity] = { opacity: low / 20, lift: full.lift, coverage: full.coverage };
      }
      return row;
    });
  },
  { TARGET, COVERAGE_WEIGHT, UNREADABLE, impact: flag('--impact') },
);
await browser.close();

if (flag('--impact')) {
  console.log('Loudness behind text, as a share of the target, at half and at full default brightness.\n');
  console.log(`${'background'.padEnd(17)}density   midnight      sketch        worst unreadable   strokes  points`);
  for (const { name, densities } of rows) {
    for (const { density, strokes, points, levels } of densities) {
      const [dark, light] = levels.map((at) => at.map((m) => `${Math.round(m.loudness)}%`.padStart(5)).join(' '));
      const unreadable = Math.max(...levels.flat().map((m) => m.unreadable));
      console.log(`${name.padEnd(17)}${density.toFixed(2).padStart(6)}   ${dark}   ${light}   ${`${unreadable.toFixed(2)}%`.padStart(12)}${String(strokes).padStart(13)}${String(points).padStart(8)}`);
    }
  }
  process.exit(0);
}

if (flag('--list')) {
  console.log('                 lift at full  covers   default brightness\n                  dark light           dark  light');
  for (const { name, dark, light } of rows) {
    console.log(
      `${name.padEnd(17)}${dark.lift.toFixed(1).padStart(5)}${light.lift.toFixed(1).padStart(6)}${`${Math.round(dark.coverage * 100)}%`.padStart(8)}${dark.opacity.toFixed(2).padStart(8)}${light.opacity.toFixed(2).padStart(7)}`,
    );
  }
}

let stale = 0;
for (const { name, dark, light } of rows) {
  const file = path.join(LIB, 'generators', `${name}.ts`);
  const source = readFileSync(file, 'utf8');
  const next = source.replace(/backdrop: \{ dark: [\d.]+, light: [\d.]+ \}/, `backdrop: { dark: ${dark.opacity}, light: ${light.opacity} }`);
  if (next === source) continue;
  stale++;
  if (flag('--check')) console.error(`${name}: should be dark ${dark.opacity}, light ${light.opacity}`);
  else if (!flag('--list')) writeFileSync(file, next);
}
console.log(`${rows.length} backgrounds, ${stale} ${flag('--check') || flag('--list') ? 'stale' : 'updated'}`);
if (flag('--check') && stale) process.exit(1);
