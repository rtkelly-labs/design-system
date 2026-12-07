/**
 * Playwright capture and Chromium A4 PDF printing for the Samples Compendium.
 *
 * Uses a single Chromium browser instance and sequential page capture to stay
 * light on shared machines. No sleeps: waits for load, fonts, semantic locator
 * visibility, and two animation frames for layout settlement.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import { SAMPLES } from '../../src/samples/registry.ts';
import {
  WIDTH_PRESETS,
  type PlateRecord,
  type VariantMetadata,
  type WeightValue,
  type WidthPresetId,
} from './layout.ts';
import { pathsForSample } from './paths.ts';

export interface ServedVariant {
  meta: VariantMetadata;
  origin: string;
}

export interface CaptureOptions {
  variants: readonly ServedVariant[];
  samples: readonly string[];
  levels: readonly string[];
  widths: readonly WidthPresetId[];
  weights: readonly WeightValue[];
  outDir: string;
}

/**
 * Inspect built CSS files in a static export `out/` for `data-weight` rules
 * (design-system PR #509). Returns `false` when the source does not yet style
 * molecule weights, so the compendium labels the axis honestly as a no-op.
 */
export function detectWeightSupport(outDir: string): boolean {
  const staticDir = path.join(outDir, '_next', 'static');
  if (!existsSync(staticDir)) return false;

  const stack = [staticDir];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        stack.push(full);
      } else if (entry.endsWith('.css')) {
        const css = readFileSync(full, 'utf8');
        if (css.includes('data-weight')) return true;
      }
    }
  }
  return false;
}

/** Locate a usable Chromium binary, falling back to any cached Playwright Chromium on the host. */
export function resolveChromiumExecutable(): string | undefined {
  const explicit = process.env.DS_COMPENDIUM_CHROMIUM || process.env.DS_REPORT_CHROMIUM;
  if (explicit) return explicit;

  const expected = chromium.executablePath();
  if (existsSync(expected)) return undefined; // Let Playwright use its default.

  const cacheRoots = [
    path.join(homedir(), 'Library', 'Caches', 'ms-playwright'),
    path.join(homedir(), '.cache', 'ms-playwright'),
  ];
  for (const root of cacheRoots) {
    if (!existsSync(root)) continue;
    const candidates = readdirSync(root)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const dir of candidates) {
      const macApp = path.join(
        root,
        dir,
        'chrome-mac-arm64',
        'Google Chrome for Testing.app',
        'Contents',
        'MacOS',
        'Google Chrome for Testing',
      );
      if (existsSync(macApp)) return macApp;
      const macX64 = path.join(
        root,
        dir,
        'chrome-mac',
        'Chromium.app',
        'Contents',
        'MacOS',
        'Chromium',
      );
      if (existsSync(macX64)) return macX64;
      const linuxBin = path.join(root, dir, 'chrome-linux', 'chrome');
      if (existsSync(linuxBin)) return linuxBin;
    }
  }
  return undefined;
}

export async function launchChromium(): Promise<Browser> {
  const executablePath = resolveChromiumExecutable();
  try {
    return await chromium.launch(executablePath ? { executablePath } : undefined);
  } catch (error) {
    throw new Error(
      `Could not launch Chromium for the compendium. Install Playwright's browser with:\n` +
        `  npx playwright install chromium\n` +
        `or point DS_COMPENDIUM_CHROMIUM at a local Chromium binary.\n\n` +
        String(error),
    );
  }
}

/** Wait for fonts and two animation frames so React updates and layout settle without sleeps. */
async function settlePage(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
}

function buildSampleUrl(origin: string, slug: string, level: string, weight: WeightValue): string {
  const url = new URL(`/${slug}/`, origin);
  url.searchParams.set('embed', '1');
  url.searchParams.set('level', level);
  if (weight !== 'default') url.searchParams.set('weight', weight);
  return url.toString();
}

const safeSegment = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '_');

/**
 * Capture every requested `(sample, path, width, weight, level, variant)` plate
 * using a single Chromium browser instance.
 */
export async function captureAllPlates(browser: Browser, options: CaptureOptions): Promise<PlateRecord[]> {
  const platesDir = path.join(options.outDir, 'plates');
  mkdirSync(platesDir, { recursive: true });

  const sampleMeta = new Map(SAMPLES.map((s) => [s.slug, s]));
  const records: PlateRecord[] = [];

  // Reuse one context/page per viewport width so we never spin up dozens of contexts.
  for (const widthId of options.widths) {
    const preset = WIDTH_PRESETS[widthId];
    const context = await browser.newContext({
      viewport: { width: preset.width, height: preset.height },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);

    try {
      for (const slug of options.samples) {
        const meta = sampleMeta.get(slug);
        if (!meta) throw new Error(`Unknown sample slug "${slug}"`);
        const paths = pathsForSample(slug);

        for (const p of paths) {
          for (const weight of options.weights) {
            for (const level of options.levels) {
              for (const variant of options.variants) {
                const weightNoOp = !variant.meta.weightSupported;
                const fileName = `${safeSegment(variant.meta.id)}--${slug}--${p.id}--${level}--${widthId}--${weight}.png`;
                const absPath = path.join(platesDir, fileName);
                const relPath = path.posix.join('plates', fileName);
                const url = buildSampleUrl(variant.origin, slug, level, weight);

                const record: PlateRecord = {
                  variantId: variant.meta.id,
                  sample: slug,
                  sampleTitle: meta.title,
                  pathId: p.id,
                  pathLabel: p.label,
                  level,
                  widthId,
                  viewportWidth: preset.width,
                  viewportHeight: preset.height,
                  weight,
                  weightNoOp,
                };

                try {
                  await page.goto(url, { waitUntil: 'load' });
                  await settlePage(page);
                  if (p.drive) {
                    await p.drive(page);
                    await settlePage(page);
                  }
                  await page.screenshot({
                    path: absPath,
                    fullPage: p.fullPage ?? false,
                    animations: 'disabled',
                  });
                  record.imagePath = relPath;
                } catch (error) {
                  record.error = error instanceof Error ? error.message.split('\n')[0] : String(error);
                }
                records.push(record);
              }
            }
          }
        }
      }
    } finally {
      await context.close();
    }
  }

  // Reorder records into sample -> path -> width -> weight -> level -> variant order
  // so the compendium groups by sample/path rather than dumping all desktop before phone.
  const sampleIdx = new Map(options.samples.map((s, i) => [s, i]));
  const widthIdx = new Map(options.widths.map((w, i) => [w, i]));
  const weightIdx = new Map(options.weights.map((w, i) => [w, i]));
  const levelIdx = new Map(options.levels.map((l, i) => [l, i]));
  const variantIdx = new Map(options.variants.map((v, i) => [v.meta.id, i]));
  const pathIdx = new Map<string, number>();
  for (const slug of options.samples) {
    pathsForSample(slug).forEach((p, i) => pathIdx.set(`${slug}\0${p.id}`, i));
  }

  records.sort((a, b) => {
    return (
      (sampleIdx.get(a.sample) ?? 0) - (sampleIdx.get(b.sample) ?? 0) ||
      (pathIdx.get(`${a.sample}\0${a.pathId}`) ?? 0) - (pathIdx.get(`${b.sample}\0${b.pathId}`) ?? 0) ||
      (widthIdx.get(a.widthId) ?? 0) - (widthIdx.get(b.widthId) ?? 0) ||
      (weightIdx.get(a.weight) ?? 0) - (weightIdx.get(b.weight) ?? 0) ||
      (levelIdx.get(a.level) ?? 0) - (levelIdx.get(b.level) ?? 0) ||
      (variantIdx.get(a.variantId) ?? 0) - (variantIdx.get(b.variantId) ?? 0)
    );
  });

  return records;
}

/** Count PDF pages in a Chromium-generated PDF buffer. */
export function countPdfPages(bytes: Uint8Array): number {
  return (Buffer.from(bytes).toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

/** Print `htmlPath` to `pdfPath` as A4 using the already-open Chromium browser. */
export async function printCompendiumPdf(
  browser: Browser,
  htmlPath: string,
  pdfPath: string,
): Promise<{ pages: number }> {
  const page = await browser.newPage();
  try {
    await page.goto(new URL(`file://${path.resolve(htmlPath)}`).href, { waitUntil: 'load' });
    await page.emulateMedia({ media: 'print' });
    await settlePage(page);
    const bytes = await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
    });
    return { pages: countPdfPages(bytes) };
  } finally {
    await page.close();
  }
}
