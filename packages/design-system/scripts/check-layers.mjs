#!/usr/bin/env node
/**
 * Does every import point the way ADR 0025 says?
 *
 * The rules and what each is for are in `.dependency-cruiser.mjs`. This runs them and holds the exceptions: the imports
 * that broke a rule on the day it was written, each with what would end it. One that is not listed fails, and so does a
 * line that no longer names a real import, so the list only gets shorter.
 *
 *   node scripts/check-layers.mjs            fail on an import that points the wrong way
 *   node scripts/check-layers.mjs --list     also print every exception, and why it is there
 *   node scripts/check-layers.mjs --graph    the folders and how many imports go between them, as Mermaid
 */

import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { cruise } from 'dependency-cruiser';
import extractTSConfig from 'dependency-cruiser/config-utl/extract-ts-config';

import config from '../.dependency-cruiser.mjs';
import { PACKAGE_ROOT } from './repo-root.mjs';

/** `rule: from -> to`, and what would end it. Delete a line in the commit that does. */
export const KNOWN = {
  'lib-knows-no-component: src/lib/between.ts -> src/components/BarChart.tsx':
    'A type. Move `BarChartDatum` into `lib` and re-export it from the chart, as `TimeSeriesChart` does with its own.',
  'hooks-know-no-component: src/hooks/useChartZoom.ts -> src/components/A11yProvider.tsx':
    'Calls `useReaderTextBoost`, a hook that lives in the provider’s file. It and its context could be a file of their own in `hooks`.',
  'hooks-know-no-component: src/hooks/usePolledResource.ts -> src/components/LocaleProvider.tsx':
    'Calls `useMessages` to put the error into words. It would not need to if it returned the error and the component said it.',
  'components-know-no-domain: src/components/DisplaySettings.tsx -> src/components/review/DiffView.tsx':
    'Shows the diff colours it is choosing between, with the real diff. Judged fine: a copy would drift.',
  'domains-are-separate: src/components/review/ComparisonPoint.tsx -> src/components/docs/figures/CommitGraph.tsx':
    'Judged fine as it is. A third user of `CommitGraph` is the sign to move it up.',
  'domains-are-separate: src/components/docs/figures/ChangeSummary.tsx -> src/components/review/DeltaValue.tsx':
    'Uses `deltaTrend`, `deltaSignificance` and `trendTone`, which draw nothing. Move them to `lib`.',
  'domains-are-separate: src/components/blog/LoremIpsumPost.tsx -> src/components/docs/CodeBlock.tsx':
    'A sample post. Ends when the sample moves out of the package, or `CodeBlock` moves up.',
  'no-cycles: src/components/A11ySettings.tsx -> src/components/AppShell.tsx':
    'The settings take one type, `AppShellSetting`, from the shell that draws them. Move the type to a file both import.',
  'no-cycles: src/stories/dataView/LoudPager.tsx -> src/stories/dataView/Pager.tsx':
    'One type, in a story that is never shipped.',
};

const keyOf = ({ rule, from, to }) => `${rule.name}: ${from} -> ${to}`;

/** The imports that break a rule in `baseDir`, which has a `src/` and a `tsconfig.json`. */
export async function violationsIn(baseDir) {
  const tsConfig = path.join(baseDir, 'tsconfig.json');
  const { output } = await cruise(
    ['src'],
    { ...config.options, baseDir, validate: true, ruleSet: { forbidden: config.forbidden }, tsConfig: { fileName: tsConfig } },
    config.options.enhancedResolveOptions,
    { tsConfig: extractTSConfig(tsConfig) },
  );
  return { modules: output.modules, count: output.summary.totalDependenciesCruised, found: output.summary.violations };
}

/** What is broken and not listed, and what is listed and no longer broken. */
export function compare(found, known = KNOWN) {
  const keys = new Set(found.map(keyOf));
  return { fresh: found.filter((each) => !(keyOf(each) in known)), stale: Object.keys(known).filter((key) => !keys.has(key)) };
}

/** `src/components/docs/figures/X.tsx` is in `components/docs`, and `src/components/X.tsx` in `components`. */
const folderOf = (file) => /^src\/(components\/[^/]+(?=\/)|[^/]+(?=\/))/.exec(file)?.[1];

function graph(modules) {
  const shipped = (file) => folderOf(file) && !/\.(test|preview)\.|^src\/(stories|slots|conformance)\//.test(file);
  const edges = new Map();
  for (const { source, dependencies } of modules.filter((each) => shipped(each.source))) {
    for (const { resolved } of dependencies.filter((each) => shipped(each.resolved))) {
      const [from, to] = [folderOf(source), folderOf(resolved)];
      if (from !== to) edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
    }
  }
  const id = (folder) => folder.replace(/\W/g, '_');
  return ['flowchart TD', ...[...edges].sort().map(([edge, count]) => {
    const [from, to] = edge.split('|');
    return `  ${id(from)}["${from}"] -->|${count}| ${id(to)}["${to}"]`;
  })].join('\n');
}

async function main() {
  const { modules, count, found } = await violationsIn(PACKAGE_ROOT);
  if (process.argv.includes('--graph')) return console.log(graph(modules));
  if (process.argv.includes('--list')) for (const [key, why] of Object.entries(KNOWN)) console.log(`  ${key}\n      ${why}`);

  const { fresh, stale } = compare(found);
  const why = new Map(config.forbidden.map((rule) => [rule.name, rule.comment]));
  for (const each of fresh) {
    const cycle = each.cycle?.length ? `\n      through ${each.cycle.map((step) => step.name ?? step).join(' -> ')}` : '';
    console.error(`  ${keyOf(each)}${cycle}\n      ${why.get(each.rule.name)}`);
  }
  for (const key of stale) console.error(`  ${key}\n      No longer there. Delete its line from KNOWN in scripts/check-layers.mjs.`);
  if (fresh.length || stale.length) {
    console.error(`\nImports that point the wrong way: ${fresh.length} new, ${stale.length} listed and gone. See docs/adr/0025-imports-point-one-way.md.`);
    process.exit(1);
  }
  console.log(`Layers OK: ${count} imports, ${Object.keys(KNOWN).length} known exceptions.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
