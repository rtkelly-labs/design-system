/**
 * What looks different between two compendiums.
 *
 *   pnpm compendium:diff <before> [<after>]
 *
 * Each side is a commit, by any name git knows it by, or the path of a compendium's `.html`. A
 * commit's compendium is read from the evidence archive (docs/evidence-pipeline.md in the design
 * system), which has the last one of each push to `main`; for any other, a release included, it is
 * made in a worktree, which takes about a minute. Without `<after>` it is this checkout, rendered now.
 *
 * Prints the changed entries, and writes to `reports/`, all three ignored by git:
 *
 *   compendium-diff.html, .pdf   each changed entry, before and after
 *   compendium-changed.pdf       the later compendium's own pages that hold one
 */

import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { loadDurableFile, repoFromRemote } from '../../design-system/scripts/evidence.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reports = path.join(root, 'reports');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

const { positionals } = parseArgs({ allowPositionals: true });
if (positionals.length < 1 || positionals.length > 2) {
  console.error('usage: pnpm compendium:diff <before> [<after>]   (each a commit, or a compendium .html)');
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

/** The compendium of a commit the archive does not have, made from that commit's own code. */
async function make(sha, name) {
  console.error(`No compendium is saved for ${name}. Making it, which takes about a minute.`);
  const dir = await mkdtemp(path.join(tmpdir(), 'compendium-'));
  const run = (cwd, command, ...args) => execFileSync(command, args, { cwd: path.join(dir, cwd), stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 1 << 26 });
  try {
    git('worktree', 'add', '--detach', dir, sha);
    // A commit from before pnpm 11 does not say what pnpm-workspace.yaml says now:
    // that a skipped install script and a day-old version are both fine.
    run('.', 'pnpm', 'install', '--frozen-lockfile', '--prefer-offline', '--config.strict-dep-builds=false', '--config.minimum-release-age=0');
    run('packages/design-system', 'pnpm', 'build');
    run('packages/design-system-report', process.execPath, 'scripts/report.mjs', 'reports/compendium.tsx', '--no-typecheck', '--title', 'Compendium');
    return await readFile(path.join(dir, 'packages/design-system-report/reports/compendium.html'), 'utf8');
  } catch (error) {
    throw new Error(`The compendium of ${name} could not be made: ${error.stderr?.toString().trim().split('\n').slice(-5).join('\n') || error.message}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
    git('worktree', 'prune');
  }
}

async function side(spec) {
  if (spec === undefined) {
    const { html } = await renderReport({ input: path.join(reports, 'compendium.tsx'), title: 'Compendium', strict: true, typecheck: false });
    return { label: 'this checkout', html };
  }
  // pnpm runs a script in its package; a path is written from where the person is.
  if (spec.endsWith('.html')) return { label: path.basename(spec), html: await readFile(path.resolve(process.env.INIT_CWD ?? '.', spec), 'utf8') };
  let sha;
  try {
    sha = git('rev-parse', '--verify', `${spec}^{commit}`);
  } catch {
    throw new Error(`${spec} is no commit, branch or tag here, and no .html file. If it is on the remote, fetch it first.`);
  }
  const label = sha.startsWith(spec) ? sha.slice(0, 8) : `${spec} (${sha.slice(0, 8)})`;
  process.env.GITHUB_REPOSITORY ||= repoFromRemote(git('remote', 'get-url', 'origin')) ?? '';
  return { label, html: (await loadDurableFile('reports', sha, 'reports', 'compendium.html')) ?? (await make(sha, label)) };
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
console.log([files.html, output, ...(sheets.length > 0 ? [files.changed] : [])].map((file) => path.relative(process.cwd(), file)).join('\n'));
