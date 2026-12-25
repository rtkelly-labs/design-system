import path from 'node:path';

import { expect, test } from '@playwright/test';
import esbuild from 'esbuild';

import { svgMarks } from '../src/lib/backgrounds/svgPen';
import { BACKGROUNDS } from '../src/lib/backgrounds/registry';
import { sceneOptions } from '../src/lib/backgrounds/types';

/**
 * The SVG is the reference, and the canvas has to match it.
 *
 * One generator feeds both, so the drawing cannot differ. What can is a pen: a
 * missed style, a cap, an arc the wrong way round. Each background is drawn by
 * both and the pictures compared, on both Levels, through the loop and over its
 * seam, at a device pixel ratio of 1 and of 2. No picture is committed (ADR 0009).
 *
 * The two rasterise edges differently, so some pixels always differ a little. A
 * pixel counts when it is far off, and few may be. What tells that allowance from
 * a test that passes anything is the control: the same comparison against a
 * different moment of the loop has to fail it.
 */

const MOMENTS = [0, 0.17, 0.43, 0.8, 1];
/**
 * Percent of the frame that may be far off. Most are under 0.02. The room is for one
 * straight hairline across the frame, about 0.17, which the SVG's rounding to a
 * tenth can tip from one row of pixels to the next.
 */
const ALLOWED = 0.2;

const bundle = esbuild.buildSync({
  stdin: {
    resolveDir: path.join(import.meta.dirname, '../src/lib/backgrounds'),
    contents: `
      export { BACKGROUNDS } from './registry';
      export { sceneOptions } from './types';
      export { paintFrame } from './canvasPen';
      export { svgMarks } from './svgPen';
      export { LEVELS } from '../../theme/levels';
    `,
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'lib',
}).outputFiles[0]!.text;

for (const background of BACKGROUNDS) {
  test(`${background.name}: the canvas matches the SVG @chromium-only`, async ({ page }) => {
    await page.setContent('<!doctype html>');
    await page.addScriptTag({ content: bundle });

    const rows = await page.evaluate(
      async ({ name, moments }) => {
        const { BACKGROUNDS: all, LEVELS, paintFrame, sceneOptions: optionsFor, svgMarks: marksOf } = (
          globalThis as unknown as { lib: typeof import('../src/lib/backgrounds/registry') & Record<string, any> }
        ).lib;
        const found = all.find((candidate: { name: string }) => candidate.name === name)!;
        const options = optionsFor(found, { seed: 7 });
        const scene = found.sample(options);

        const farOff = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
          let count = 0;
          for (let i = 0; i < a.length; i += 4) {
            if (Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!)) > 48) count++;
          }
          return (count / (a.length / 4)) * 100;
        };

        const out: { level: string; ratio: number; t: number; difference: number; control: number }[] = [];
        for (const [level, colours] of Object.entries<any>(LEVELS)) {
          const roles = {
            from: colours.accent.primary,
            to: colours.accent.secondary,
            ground: colours.surface.base,
            ceiling: 1,
          };
          for (const ratio of [1, 2]) {
            const [w, h] = [640 * ratio, 360 * ratio];
            const flatten = (picture: CanvasImageSource) => {
              const flat = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
              flat.fillStyle = roles.ground;
              flat.fillRect(0, 0, w, h);
              flat.drawImage(picture, 0, 0, w, h);
              return flat.getImageData(0, 0, w, h).data;
            };
            const canvasAt = (t: number) => {
              const context = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
              paintFrame(context, found, scene, options, roles, t);
              return flatten(context.canvas);
            };
            for (const t of moments) {
              const image = new Image();
              const marks = marksOf(found, options, roles, t);
              image.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${options.width} ${options.height}">${marks}</svg>`)}`;
              await image.decode();
              const reference = flatten(image);
              out.push({
                level,
                ratio,
                t,
                difference: farOff(reference, canvasAt(t)),
                control: farOff(reference, canvasAt((t + 0.37) % 1)),
              });
            }
          }
        }
        return out;
      },
      { name: background.name, moments: MOMENTS },
    );

    expect(rows).toHaveLength(2 * 2 * MOMENTS.length);
    for (const { level, ratio, t, difference, control } of rows) {
      const where = `${background.name} on ${level} at ratio ${ratio}, t=${t}`;
      expect(difference, `${where}: percent of the frame far from the SVG`).toBeLessThanOrEqual(ALLOWED);
      expect(control, `${where}: another moment should not pass for this one`).toBeGreaterThan(ALLOWED);
    }
    test.info().annotations.push({ type: 'worst', description: Math.max(...rows.map((row) => row.difference)).toFixed(3) });

    // A server and a browser write the same SVG, to the byte.
    const options = sceneOptions(background, { seed: 7, disorder: 0.5 });
    const roles = { from: 'a', to: 'b', ground: 'c', ceiling: 0.32 };
    const written = await page.evaluate(
      ({ name, options: given, roles: inks }) => {
        const { BACKGROUNDS: all, svgMarks: marksOf } = (globalThis as unknown as { lib: any }).lib;
        const found = all.find((candidate: { name: string }) => candidate.name === name);
        return [0, 0.43].map((t) => marksOf(found, given, inks, t));
      },
      { name: background.name, options, roles },
    );
    expect(written).toEqual([0, 0.43].map((t) => svgMarks(background, options, roles, t)));
  });
}
