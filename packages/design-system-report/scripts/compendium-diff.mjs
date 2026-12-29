/**
 * What looks different between two compendiums.
 *
 *   pnpm compendium:diff <before> [<after>]
 *
 * Each side is a commit of `main`, by any name git knows it by, whose compendium is read from the
 * evidence archive (docs/evidence-pipeline.md in the design system), or the path of a compendium's
 * `.html`. Without `<after>` it is this checkout, rendered now. On a pull request's run, `base` is
 * the commit it branched from.
 *
 * Prints the changed entries, and writes to `reports/`, all three ignored by git:
 *
 *   compendium-diff.html, .pdf   each changed entry, before and after
 *   compendium-changed.pdf       the later compendium's own pages that hold one
 *
 * In CI, `--summary` adds the list to the run's summary.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { baseFor, loadDurableFile, loadManifest, repoFromRemote } from '../../design-system/scripts/evidence.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reports = path.join(root, 'reports');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

const { values, positionals } = parseArgs({ allowPositionals: true, options: { summary: { type: 'boolean', default: false } } });
if (positionals.length < 1 || positionals.length > 2) {
  console.error('usage: pnpm compendium:diff <before> [<after>]   (each a commit of main, or a compendium .html)');
  process.exit(2);
}

/** The TypeScript this script runs, bundled where its packages still resolve. */
async function load() {
  const outfile = path.join(root, 'src/.dev-compendium-diff.mjs');
  await build({
    stdin: { contents: "export * from '../reports/compendium.compare'; export { renderReport } from './render'; export { htmlToPdf } from './pdf';", resolveDir: path.join(root, 'src'), loader: 'ts' },
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    logLevel: 'warning',
  });
  try {
    return await import(pathToFileURL(outfile).href);
  } finally {
    await rm(outfile, { force: true });
  }
}
const { compareCompendiums, printChangedSheets, renderReport, htmlToPdf } = await load();

/** The nearest commit before this one that the archive has a compendium for, as the end of a sentence. */
async function nearest(sha) {
  try {
    const earlier = git('rev-list', '--first-parent', '--skip=1', '--max-count=8', sha).split('\n');
    const has = await Promise.all(earlier.map(async (at) => ['stored', 'same-as'].includes((await loadManifest(at, 'reports'))?.parts?.reports?.status)));
    const at = earlier[has.indexOf(true)];
    return at ? ` The nearest before it that has one is ${at.slice(0, 8)}.` : '';
  } catch {
    return '';
  }
}

async function side(spec) {
  if (spec === undefined) {
    const { html } = await renderReport({ input: path.join(reports, 'compendium.tsx'), title: 'Compendium', strict: true, typecheck: false });
    return { label: 'this checkout', html };
  }
  // pnpm runs a script in its package; a path is written from where the person is.
  if (spec.endsWith('.html')) return { label: path.basename(spec), html: await readFile(path.resolve(process.env.INIT_CWD ?? '.', spec), 'utf8') };
  let sha = spec === 'base' ? await baseFor() : null;
  if (spec === 'base' && !sha) throw new Error('`base` is for a pull request\'s run in CI; here, name a commit.');
  try {
    sha ??= git('rev-parse', '--verify', `${spec}^{commit}`);
  } catch {
    // A shallow checkout, as CI's is, does not hold the commit; the archive may.
    if (!/^[0-9a-f]{40}$/.test(spec)) throw new Error(`${spec} is no commit, branch or tag here, and no .html file. If it is on the remote, fetch it first.`);
    sha = spec;
  }
  process.env.GITHUB_REPOSITORY ||= repoFromRemote(git('remote', 'get-url', 'origin')) ?? '';
  const html = await loadDurableFile('reports', sha, 'reports', 'compendium.html');
  if (!html) throw new Error(`The archive has no compendium for ${spec} (${sha.slice(0, 8)}). It has the last commit of each push to main.${await nearest(sha)} For any other, run \`pnpm compendium\` there and pass its reports/compendium.html.`);
  return { label: sha.startsWith(spec) || spec === 'base' ? sha.slice(0, 8) : `${spec} (${sha.slice(0, 8)})`, html };
}

const [before, after] = await Promise.all([side(positionals[0]), side(positionals[1])]).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
const executablePath = process.env.DS_REPORT_CHROMIUM || undefined;
const browser = await chromium.launch(executablePath ? { executablePath } : undefined);
const files = { html: path.join(reports, 'compendium-diff.html'), changed: path.join(reports, 'compendium-changed.pdf') };
let diff;
let sheets;
try {
  diff = await compareCompendiums(browser, before.html, after.html);
  await rm(files.changed, { force: true });
  sheets = await printChangedSheets(browser, after.html, diff, files.changed);
} finally {
  await browser.close();
}
await renderReport({ input: path.join(reports, 'compendium.diff.tsx'), output: files.html, title: 'Compendium changes', props: { before: before.label, after: after.label, ...diff }, strict: true, typecheck: false });
const { output } = await htmlToPdf(files.html);

const lines = [
  `${diff.entries.length} of ${diff.compared} entries look different, ${before.label} to ${after.label}.`,
  ...diff.entries.map(({ name, kind, units, cells, pages }) => `- ${name}: ${kind === 'changed' ? `${units.length} of ${cells} cells` : kind === 'added' ? 'new' : 'removed'}${pages.after.length > 0 ? `, page ${pages.after.join(', ')}` : ''}`),
  ...(diff.markupOnly.length > 0 ? [`Different markup, drawn the same: ${diff.markupOnly.join(', ')}.`] : []),
  ...(diff.order ? [`The sections are in another order: ${diff.order.after.join(', ')}.`] : []),
];
console.log(lines.join('\n'));
if (values.summary && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Compendium changes\n\n${lines.join('\n')}\n`);
console.log([files.html, output, ...(sheets.length > 0 ? [files.changed] : [])].map((file) => path.relative(process.cwd(), file)).join('\n'));
