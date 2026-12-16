/**
 * `node harness/cli.ts skeleton` — skeletons on demand, without a compendium run.
 *
 *   node harness/cli.ts skeleton [--url http://localhost:8131] [--samples editor,inbox]
 *     [--widths desktop,phone] [--level sketch] [--weight strong] [--out DIR]
 *
 * Against a running samples server (`pnpm dev` on 8131 by default, or `pnpm start` on 8132), for each
 * sample and width it writes the render, its skeleton (`skeleton.ts`), the
 * skeleton with its shape findings boxed (`shape.ts`), and one `shape.md`
 * listing every finding by view. The same evidence the review captures, for
 * iterating on one page's framing in seconds. Data only, never a gate.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { launchChromium } from './capture.ts';
import { WIDTH_PRESETS } from './layout.ts';
import type { WidthPresetId } from './layout.ts';
import { pathsForSample } from './paths.ts';
import { measureShape, SHAPE_KINDS } from './shape.ts';
import type { PlateShape } from './shape.ts';
import { captureSkeleton } from './skeleton.ts';

/** One colour per finding kind, shared with the review's layers. */
export const SHAPE_COLOURS: Record<(typeof SHAPE_KINDS)[number], string> = {
  offCentre: '#dc2626',
  crowded: '#ea580c',
  cutOff: '#be185d',
  nested: '#2563eb',
  stacked: '#7c3aed',
  nearMiss: '#0d9488',
  steps: '#ca8a04',
};

const DEFAULT_SAMPLES = ['editor', 'inbox', 'kanban', 'calendar', 'settings', 'observability'];

function arg(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}

/** Box every finding over the page, as plain positioned elements, for one screenshot. */
async function drawFindings(page: Page, shape: PlateShape): Promise<void> {
  const boxes = SHAPE_KINDS.flatMap((k) => shape[k].map((f) => ({ f, colour: SHAPE_COLOURS[k] })));
  await page.evaluate((list) => {
    for (const { f, colour } of list) {
      const el = document.createElement('div');
      el.setAttribute('data-shape-finding', '');
      Object.assign(el.style, {
        position: 'absolute',
        left: `${f[0]}px`,
        top: `${f[1]}px`,
        width: `${f[2]}px`,
        height: `${f[3]}px`,
        border: '2px solid',
        zIndex: '2147483647',
        pointerEvents: 'none',
        boxSizing: 'border-box',
      });
      // Inline and important: the skeleton's own rules blank every colour, and only these may keep one.
      el.style.setProperty('border-color', colour, 'important');
      el.style.setProperty('background', `${colour}22`, 'important');
      document.body.appendChild(el);
    }
  }, boxes);
}

export async function runSkeleton(args: string[]): Promise<number> {
  const url = (arg(args, '--url') ?? 'http://localhost:8131').replace(/\/$/, '');
  const samples = (arg(args, '--samples') ?? DEFAULT_SAMPLES.join(',')).split(',').filter(Boolean);
  const widths = (arg(args, '--widths') ?? 'desktop,phone').split(',').filter(Boolean) as WidthPresetId[];
  const level = arg(args, '--level') ?? 'sketch';
  const weight = arg(args, '--weight');
  if (weight !== undefined && weight !== 'quiet' && weight !== 'strong') throw new Error(`--weight: quiet or strong, not ${JSON.stringify(weight)}`);
  // Each sample's registered default view, for whether it is captured whole (a tall page) or by viewport.
  const fullPageOf = (sample: string) => {
    try {
      return pathsForSample(sample).find((p) => p.kind === 'default')?.fullPage ?? false;
    } catch {
      return false; // not in the registry: the viewport, as before
    }
  };
  let missing = 0;
  const out = path.resolve(arg(args, '--out') ?? 'results/skeleton');
  mkdirSync(out, { recursive: true });

  const browser = await launchChromium();
  const lines: string[] = [`# Skeletons — ${level}${weight ? `, ${weight}` : ''}`, ''];
  try {
    for (const widthId of widths) {
      const preset = WIDTH_PRESETS[widthId];
      if (!preset) throw new Error(`--widths: no preset ${JSON.stringify(widthId)}`);
      const page = await browser.newPage({ viewport: { width: preset.width, height: preset.height } });
      for (const sample of samples) {
        const query = new URLSearchParams({ level, embed: '1', ...(weight ? { weight } : {}) });
        const response = await page.goto(`${url}/${sample}/?${query}`, { waitUntil: 'networkidle' });
        // A missing sample is the server's 404 page: report it, never measure it as the sample.
        if (!response || !response.ok()) {
          missing += 1;
          lines.push(`## ${sample} — ${preset.label}`, '', `not captured: HTTP ${response?.status() ?? 'no response'} from ${url}/${sample}/`, '');
          console.error(`${sample}-${widthId}: HTTP ${response?.status() ?? 'no response'}`);
          continue;
        }
        await page.waitForTimeout(600);
        // An unknown level falls back to another in the init script; evidence must name what rendered.
        const rendered = await page.evaluate(() => [document.documentElement.getAttribute('data-theme'), document.documentElement.getAttribute('data-weight')]);
        if (rendered[0] !== level) throw new Error(`--level ${level}: the page rendered ${JSON.stringify(rendered[0])}`);
        if (weight && rendered[1] !== weight) throw new Error(`--weight ${weight}: the page rendered ${JSON.stringify(rendered[1])}`);
        const fullPage = fullPageOf(sample);
        const base = `${sample}-${widthId}`;
        await page.screenshot({ path: path.join(out, `${base}.png`), scale: 'css', fullPage, animations: 'disabled' });
        await captureSkeleton(page, { path: path.join(out, `${base}-skeleton.png`), fullPage });
        const shape = await measureShape(page, fullPage);
        await drawFindings(page, shape);
        await captureSkeleton(page, { path: path.join(out, `${base}-findings.png`), fullPage });
        await page.evaluate(() => document.querySelectorAll('[data-shape-finding]').forEach((el) => el.remove()));
        writeFileSync(path.join(out, `${base}.json`), JSON.stringify(shape, null, 2));

        const counts = SHAPE_KINDS.map((k) => `${k} ${shape[k].length}`).join(' · ');
        const offs = shape.offsets.map(Math.abs);
        const worst = offs.length ? Math.max(...offs) : 0;
        lines.push(`## ${sample} — ${preset.label}`, '', `${counts} · text boxes checked ${shape.checked}, worst cap offset ${worst}px`, '');
        for (const k of SHAPE_KINDS) for (const f of shape[k]) lines.push(`- **${k}** ${f[4]}`);
        lines.push('', `![skeleton](${base}-findings.png)`, '');
        console.log(`${base}: ${counts}`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  writeFileSync(path.join(out, 'shape.md'), lines.join('\n'));
  console.log(`wrote ${path.join(out, 'shape.md')}`);
  return missing ? 1 : 0;
}
