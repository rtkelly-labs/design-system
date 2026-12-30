/**
 * CLI runner for `pnpm compendium`:
 *
 *   pnpm compendium                                              # render installed `pnpm ds` source (summary + detail)
 *   pnpm compendium --edition summary                            # summary HTML + PDF + summary.json only
 *   pnpm compendium --edition detail                             # detail HTML + PDF only
 *   pnpm compendium --edition review --variant main=git:origin/main --variant pr=local
 *                                                                # review.html: compare a root with candidates, or analyse one
 *   pnpm compendium --edition review --base origin/main          # this commit against its merge base: samples and package both vary
 *   pnpm compendium --edition review --variant before=@abc123 --variant after=@HEAD
 *                                                                # `@<ref>`: that commit's own samples and package
 *   pnpm compendium --render-only --out compendium               # rebuild review.html from a captured review, no capture
 *   pnpm compendium --variant git:origin/main --variant npm:0.21.0
 *   pnpm compendium --variant a=git:origin/main --variant b=local
 *   pnpm compendium --samples kanban,inbox --levels sketch,slate --widths desktop,phone --weights strong,quiet
 *   pnpm compendium --out compendium --no-build
 *   pnpm compendium --workers 4                                  # four pages at once; one by default, or $COMPENDIUM_WORKERS
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import path from 'node:path';
import { SAMPLES } from '../../src/samples/registry.ts';
import { installedLevels } from '../levels.ts';
import { serveStatic } from '../static.ts';
import { builtInfo, prepare, type BuildInfo } from '../variants.ts';
import {
  captureAllPlates,
  detectWeightSupport,
  launchChromium,
  printCompendiumPdf,
  type ServedVariant,
} from './capture.ts';
import { inlineStyles, renderCompendiumHtml, renderSummaryCompendiumHtml } from './html.ts';
import { readReviewManifest, writeReviewHtml, writeReviewManifest } from './review.ts';
import {
  DEFAULT_WIDTHS,
  WIDTH_PRESETS,
  buildSummaryJson,
  paginatePlates,
  paginateSummaryPlates,
  type CompendiumEdition,
  type VariantMetadata,
  type WeightValue,
  type WidthPresetId,
} from './layout.ts';

const SINGLE_PORT = 8132;
const VARIANT_PORTS = [8133, 8134, 8135, 8136, 8137, 8138] as const;

export interface ParsedVariantArg {
  id: string;
  label: string;
  designSystem: string;
  /** `@<ref>`: build the samples at this commit too, on that commit's own package. */
  ref?: string;
}

export interface CompendiumCliOptions {
  variants: ParsedVariantArg[];
  samples: string[] | null;
  levels: string[] | null;
  widths: WidthPresetId[];
  weights: WeightValue[] | null;
  edition: CompendiumEdition;
  outDir: string;
  /** Pages captured at once. */
  workers: number;
  noBuild: boolean;
  ref: string;
  /** Rebuild review.html from `<out>/review/manifest.json` without capturing. */
  renderOnly: boolean;
}

const VALID_WEIGHTS = new Set<WeightValue>(['default', 'strong', 'quiet']);
const VALID_EDITIONS = new Set<CompendiumEdition>(['summary', 'detail', 'both', 'review']);
const SOURCE_RE = /^(?:local|@.+|(?:npm|git|path):.+)$/;

export function parseVariantArg(raw: string, index: number): ParsedVariantArg {
  let label: string;
  let designSystem: string;
  const eq = raw.indexOf('=');
  if (eq !== -1 && !raw.slice(0, eq).includes(':')) {
    label = raw.slice(0, eq).trim();
    designSystem = raw.slice(eq + 1).trim();
  } else {
    designSystem = raw.trim();
    label = designSystem;
  }
  if (!SOURCE_RE.test(designSystem)) {
    throw new Error(
      `--variant ${JSON.stringify(raw)}: expected local, git:<ref>, npm:<version>, or path:<dir> (optionally prefixed with <label>=)`,
    );
  }
  const ref = designSystem.startsWith('@') ? designSystem.slice(1) : undefined;
  if (ref) designSystem = 'local';
  // The id names plate files, so it is bounded: an unlabelled `path:` source would
  // otherwise carry a whole checkout path into every file name. The label keeps it all.
  const id = `v${index + 1}-${label.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 32)}`;
  return ref ? { id, label, designSystem, ref } : { id, label, designSystem };
}

const git = (args: string[], cwd: string) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

/** The samples a commit's registry lists (slug, title); none when it has no samples app. */
export function registeredSamples(ref: string, repo: string): Array<[string, string]> {
  let source: string;
  try {
    source = git(['show', `${ref}:apps/samples/src/samples/registry.ts`], repo);
  } catch {
    return [];
  }
  return [...source.matchAll(/slug:\s*'([^']+)'[\s\S]*?title:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => [m[1]!, m[2]!]);
}

const hasSamples = (ref: string, repo: string): boolean => {
  try {
    git(['cat-file', '-e', `${ref}:apps/samples/package.json`], repo);
    return true;
  } catch {
    return false;
  }
};

/**
 * A commit as a variant: its own samples on its own package. A commit from before
 * the samples moved into the monorepo has no samples to build, so it falls back to
 * its package under the caller's samples, and its label says so: the comparison is
 * then of the package only.
 */
export function resolveCommitVariant(v: ParsedVariantArg, repo: string, samplesRef: string): ParsedVariantArg & { ref: string } {
  const sha = git(['rev-parse', '--verify', `${v.ref}^{commit}`], repo);
  if (hasSamples(sha, repo)) return { ...v, ref: sha, designSystem: 'local' };
  // The fallback must itself have the samples: a historical `--ref` may not, the checkout running the review does.
  const samples = hasSamples(samplesRef, repo) ? samplesRef : hasSamples('HEAD', repo) ? git(['rev-parse', 'HEAD'], repo) : null;
  if (!samples) throw new Error(`compendium: neither ${v.label} (${sha.slice(0, 12)}), ${samplesRef} nor this checkout has apps/samples to build.`);
  console.log(`compendium: ${v.label} (${sha.slice(0, 12)}) has no apps/samples; comparing its package under ${samples}'s samples`);
  return { ...v, ref: samples, designSystem: `git:${sha}`, label: `${v.label} (package only)` };
}

/**
 * Why out/ no longer matches the installed design system, or `null` when it
 * does. `pnpm ds` records what it installed in temp/design-system.json; the
 * export records what it was built against in build-info.json.
 */
export function staleExport(repo: string, outDir: string): string | null {
  const installedFile = path.join(repo, 'temp', 'design-system.json');
  if (!existsSync(installedFile) || !existsSync(path.join(outDir, 'build-info.json'))) return null;
  const installed = JSON.parse(readFileSync(installedFile, 'utf8')) as Record<string, unknown>;
  const built = builtInfo(outDir).designSystem as unknown as Record<string, unknown>;
  const key = (d: Record<string, unknown>) => `${d.source} ${d.version} ${d.sha ?? ''}${d.dirty ? ' (dirty)' : ''}`;
  return key(installed) === key(built) ? null : `out/ was built against ${key(built)}, but ${key(installed)} is installed`;
}

function parseWorkers(value: string, from: string): number {
  if (!/^[1-9]\d?$/.test(value)) throw new Error(`${from}: ${JSON.stringify(value)} is not a number of pages (1–99)`);
  return Number(value);
}

export function parseCompendiumArgs(argv: readonly string[], repo: string): CompendiumCliOptions {
  const variants: ParsedVariantArg[] = [];
  let samples: string[] | null = null;
  let levels: string[] | null = null;
  let widths: WidthPresetId[] = [...DEFAULT_WIDTHS];
  let weights: WeightValue[] | null = null;
  let edition: CompendiumEdition = 'both';
  let outDir = path.join(repo, 'compendium');
  let workers = parseWorkers(process.env.COMPENDIUM_WORKERS ?? '1', 'COMPENDIUM_WORKERS');
  let noBuild = false;
  let renderOnly = false;
  let ref = 'HEAD';
  let base: string | null = null;

  const nextValue = (i: number, flag: string): string => {
    const val = argv[i + 1];
    if (!val || val.startsWith('--')) throw new Error(`${flag} requires a value`);
    return val;
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === '--variant' || arg === '-v') {
      variants.push(parseVariantArg(nextValue(i, arg), variants.length));
      i += 1;
    } else if (arg === '--edition') {
      const val = nextValue(i, arg).trim() as CompendiumEdition;
      if (!VALID_EDITIONS.has(val)) {
        throw new Error(`--edition: unknown edition ${JSON.stringify(val)} (expected summary, detail, both, review)`);
      }
      edition = val;
      i += 1;
    } else if (arg === '--samples') {
      samples = nextValue(i, arg).split(',').map((s) => s.trim()).filter(Boolean);
      i += 1;
    } else if (arg === '--levels') {
      levels = nextValue(i, arg).split(',').map((s) => s.trim()).filter(Boolean);
      i += 1;
    } else if (arg === '--widths') {
      const parsed = nextValue(i, arg).split(',').map((s) => s.trim()).filter(Boolean);
      for (const w of parsed) {
        if (!(w in WIDTH_PRESETS)) {
          throw new Error(`--widths: unknown width ${JSON.stringify(w)} (expected ${Object.keys(WIDTH_PRESETS).join(', ')})`);
        }
      }
      widths = parsed as WidthPresetId[];
      i += 1;
    } else if (arg === '--weights' || arg === '--weight') {
      const parsed = nextValue(i, arg).split(',').map((s) => s.trim()).filter(Boolean);
      for (const w of parsed) {
        if (!VALID_WEIGHTS.has(w as WeightValue)) {
          throw new Error(`${arg}: unknown weight ${JSON.stringify(w)} (expected strong, quiet)`);
        }
      }
      weights = parsed as WeightValue[];
      i += 1;
    } else if (arg === '--out') {
      outDir = path.resolve(repo, nextValue(i, arg));
      i += 1;
    } else if (arg === '--workers') {
      workers = parseWorkers(nextValue(i, arg), arg);
      i += 1;
    } else if (arg === '--base') {
      base = nextValue(i, arg);
      i += 1;
    } else if (arg === '--ref') {
      ref = nextValue(i, arg);
      i += 1;
    } else if (arg === '--no-build') {
      noBuild = true;
    } else if (arg === '--render-only') {
      renderOnly = true;
    } else {
      throw new Error(`Unknown compendium option: ${arg}`);
    }
  }

  if (base) {
    if (variants.length > 0) throw new Error('--base names both sides itself; it cannot be combined with --variant.');
    // Builds are keyed by commit: uncommitted edits are not part of either side.
    if (git(['status', '--porcelain'], repo)) console.log('compendium: the worktree has uncommitted changes; --base compares commits, so they are not included');
    const mergeBase = git(['merge-base', base, ref], repo);
    variants.push(parseVariantArg(`base=@${mergeBase}`, 0), parseVariantArg(`head=@${ref}`, 1));
  }

  if (variants.length > VARIANT_PORTS.length) {
    throw new Error(`At most ${VARIANT_PORTS.length} --variant sources are supported per run (ports 8133–8138).`);
  }

  return { variants, samples, levels, widths, weights, edition, outDir, workers, noBuild, ref, renderOnly };
}

function toVariantMetadata(id: string, label: string, info: BuildInfo, outDir: string): VariantMetadata {
  return {
    id,
    label,
    samplesSha: info.sha,
    samplesDirty: info.dirty,
    designSystemSource: info.designSystem.source ?? 'installed',
    designSystemVersion: info.designSystem.version,
    designSystemSha: info.designSystem.sha,
    designSystemDirty: info.designSystem.dirty,
    weightSupported: detectWeightSupport(outDir),
  };
}

/** Order levels with light (`sketch`) before dark (`slate`), then alphabetically. */
function orderLevels(levels: readonly string[]): string[] {
  const rank = (l: string) => (l === 'sketch' ? 0 : l === 'slate' ? 1 : 2);
  return [...levels].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/**
 * The levels to capture: those every source installs (light first), or the
 * requested ones when every source has them. Throws naming the source that
 * lacks a requested level, so no plate is labelled with a level it fell back from.
 */
export function resolveLevels(
  requested: readonly string[] | null,
  sources: readonly { id: string; levels: readonly string[] }[],
): string[] {
  const common = orderLevels(
    sources.reduce<string[]>((acc, s) => acc.filter((l) => s.levels.includes(l)), [...(sources[0]?.levels ?? [])]),
  );
  if (!requested) {
    if (common.length === 0) throw new Error('The sources share no theme level.');
    return common;
  }
  for (const l of requested) {
    for (const s of sources) {
      if (!s.levels.includes(l)) {
        throw new Error(`Theme level "${l}" is not installed in source "${s.id}". Its levels: ${s.levels.join(', ')}`);
      }
    }
  }
  return [...requested];
}

export async function runCompendium(argv: readonly string[], repo: string): Promise<number> {
  const opts = parseCompendiumArgs(argv, repo);
  if (opts.renderOnly) {
    const file = await writeReviewHtml(opts.outDir, readReviewManifest(opts.outDir));
    console.log(`compendium: wrote ${path.relative(repo, file)} from the captured review`);
    return 0;
  }
  // A sample one commit registers and this checkout does not (a PR removed it) is
  // still requested, so it reads as removed rather than going unseen.
  const otherSamples = new Map<string, string>();
  for (const v of opts.variants) {
    if (!v.ref) continue;
    for (const [slug, title] of registeredSamples(v.ref, repo)) if (!SAMPLES.some((s) => s.slug === slug)) otherSamples.set(slug, title);
  }
  const allSampleSlugs = [...SAMPLES.map((s) => s.slug), ...otherSamples.keys()];
  const samples = opts.samples ?? allSampleSlugs;
  for (const s of samples) {
    if (!allSampleSlugs.includes(s)) {
      throw new Error(`Unknown sample "${s}". Known samples: ${allSampleSlugs.join(', ')}`);
    }
  }

  const manifest = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8')) as {
    config?: { designSystem?: string };
  };
  const defaultDs = manifest.config?.designSystem ?? 'local';

  const servers: Server[] = [];
  const served: ServedVariant[] = [];
  const sourceLevels: string[][] = [];

  try {
    if (opts.variants.length === 0) {
      const outDir = path.join(repo, 'out');
      // `--no-build` reuses out/ only if it was built against the design system
      // installed now: the levels are read from the install, and a plate must show
      // what its label says. `pnpm ds` since the last build means a rebuild, said so.
      const stale = opts.noBuild && existsSync(path.join(outDir, 'index.html')) && staleExport(repo, outDir);
      if (stale) console.log(`compendium: --no-build ignored: ${stale}`);
      if (!opts.noBuild || stale || !existsSync(path.join(outDir, 'index.html'))) {
        console.log('compendium: building static export (pnpm build)...');
        execFileSync('pnpm', ['build'], { cwd: repo, stdio: 'inherit' });
      }
      const server = await serveStatic(outDir, SINGLE_PORT);
      servers.push(server);
      sourceLevels.push(installedLevels(repo));
      const info = builtInfo(outDir);
      const label = info.designSystem.source ?? `design-system ${info.designSystem.version}`;
      served.push({
        meta: toVariantMetadata('installed', label, info, outDir),
        origin: `http://127.0.0.1:${SINGLE_PORT}`,
      });
    } else {
      for (let i = 0; i < opts.variants.length; i += 1) {
        const v = opts.variants[i]!.ref ? resolveCommitVariant(opts.variants[i]!, repo, opts.ref) : opts.variants[i]!;
        const prepared = prepare(
          { id: v.id, ref: v.ref ?? opts.ref, designSystem: v.designSystem },
          repo,
          defaultDs,
        );
        const dir = prepared.dir!;
        // `dir` is the variant's `apps/samples/out`; its install is one level up.
        sourceLevels.push(installedLevels(path.dirname(dir)));
        const port = VARIANT_PORTS[i]!;
        const server = await serveStatic(dir, port);
        servers.push(server);
        const info = builtInfo(dir);
        served.push({
          meta: toVariantMetadata(v.id, v.label, info, dir),
          origin: `http://127.0.0.1:${port}`,
        });
      }
    }

    // Levels come from each served source's own install, not the caller's: a
    // `path:` or `git:` variant may ship fewer. Default to the levels every
    // source has; refuse an explicit level any source lacks.
    const levels = resolveLevels(opts.levels, served.map((v, i) => ({ id: v.meta.id, levels: sourceLevels[i]! })));

    const anyWeightSupported = served.some((v) => v.meta.weightSupported);
    const weights: WeightValue[] = opts.weights ?? (anyWeightSupported ? ['strong', 'quiet'] : ['default']);

    console.log(
      `compendium: capturing (${opts.edition}) ${samples.length} sample(s) × ${levels.length} level(s) × ${opts.widths.length} width(s) × ${weights.length} weight(s) × ${served.length} variant(s)` +
        (anyWeightSupported ? '' : ' (weight axis: no-op — not yet supported by source)'),
    );

    mkdirSync(opts.outDir, { recursive: true });
    const browser = await launchChromium();
    try {
      const plates = await captureAllPlates(browser, {
        variants: served,
        samples,
        levels,
        widths: opts.widths,
        weights,
        edition: opts.edition,
        outDir: opts.outDir,
        otherSamples,
        workers: opts.workers,
      });

      const failures = plates.filter((p) => Boolean(p.error));
      const variantMeta = served.map((v) => v.meta);
      const formatMb = (filePath: string) => `${(statSync(filePath).size / (1024 * 1024)).toFixed(2)} MB`;

      // Each edition is attempted on its own: one that cannot be written does not
      // discard the other. A failed edition still fails the run.
      const editionErrors: string[] = [];
      const attempt = async (edition: string, write: () => Promise<void>) => {
        try {
          await write();
        } catch (error) {
          editionErrors.push(edition);
          console.error(`compendium: the ${edition} edition failed: ${error instanceof Error ? error.message : String(error)}`);
        }
      };

      if (opts.edition === 'summary' || opts.edition === 'both') await attempt('summary', async () => {
        const summarySheets = paginateSummaryPlates(plates, served.length, 2);
        const summaryFailures = failures.filter((f) => f.pathId === 'default');
        const summaryHtmlPath = path.join(opts.outDir, 'summary.html');
        const summaryPdfPath = path.join(opts.outDir, 'summary.pdf');
        const summaryJsonPath = path.join(opts.outDir, 'summary.json');

        const summaryHtml = await inlineStyles(renderSummaryCompendiumHtml({
          title:
            served.length > 1
              ? 'Samples Compendium — Summary Comparison'
              : 'Samples Compendium — Summary',
          variants: variantMeta,
          levels,
          widths: opts.widths,
          weights,
          sheets: summarySheets,
          failures: summaryFailures,
        }));
        writeFileSync(summaryHtmlPath, summaryHtml, 'utf8');

        const summaryJson = buildSummaryJson(summarySheets, variantMeta);
        writeFileSync(summaryJsonPath, `${JSON.stringify(summaryJson, null, 2)}\n`, 'utf8');

        const { pages } = await printCompendiumPdf(browser, summaryHtmlPath, summaryPdfPath);
        const expectedPages = 1 + summarySheets.length;
        console.log(
          `compendium: wrote ${path.relative(repo, summaryHtmlPath)}, ${path.relative(repo, summaryPdfPath)} (${pages} A4 pages, ${formatMb(summaryPdfPath)}, expected ${expectedPages}), and ${path.relative(repo, summaryJsonPath)} (${summaryJson.plates.length} plates)`,
        );
        if (pages !== expectedPages) {
          console.warn(`compendium: warning: summary PDF printed ${pages} pages, expected ${expectedPages}`);
        }
      });

      if (opts.edition === 'detail' || opts.edition === 'both') await attempt('detail', async () => {
        const detailSheets = paginatePlates(plates, served.length, 2);
        const detailHtmlPath = path.join(opts.outDir, 'detail.html');
        const detailPdfPath = path.join(opts.outDir, 'detail.pdf');

        const detailHtml = await inlineStyles(renderCompendiumHtml({
          title:
            served.length > 1
              ? 'Samples Compendium — Detail Comparison'
              : 'Samples Compendium — Detail',
          variants: variantMeta,
          levels,
          widths: opts.widths,
          weights,
          sheets: detailSheets,
          failures,
        }));
        writeFileSync(detailHtmlPath, detailHtml, 'utf8');

        const { pages } = await printCompendiumPdf(browser, detailHtmlPath, detailPdfPath);
        const expectedPages = 1 + detailSheets.length;
        console.log(
          `compendium: wrote ${path.relative(repo, detailHtmlPath)} and ${path.relative(repo, detailPdfPath)} (${pages} A4 pages, ${formatMb(detailPdfPath)}, expected ${expectedPages})`,
        );
        if (pages !== expectedPages) {
          console.warn(`compendium: warning: detail PDF printed ${pages} pages, expected ${expectedPages}`);
        }
      });

      if (opts.edition === 'review') await attempt('review', async () => {
        const manifest = writeReviewManifest(opts.outDir, variantMeta, plates);
        const file = await writeReviewHtml(opts.outDir, readReviewManifest(opts.outDir));
        console.log(`compendium: wrote ${path.relative(repo, file)} and ${path.relative(repo, manifest)} (${plates.length} plates)`);
      });

      if (failures.length > 0) {
        console.warn(`compendium: ${failures.length} plate(s) failed to capture deterministically:`);
        for (const f of failures) {
          console.warn(`  - [${f.variantId}] ${f.sample}/${f.pathId} (${f.level}, ${f.widthId}): ${f.error}`);
        }
      }
      return editionErrors.length > 0 ? 1 : 0;
    } finally {
      await browser.close();
    }
  } finally {
    await Promise.all(
      servers.map(
        (s) =>
          new Promise<void>((resolve) => {
            s.close(() => resolve());
          }),
      ),
    );
  }
}
