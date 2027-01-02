#!/usr/bin/env node
/**
 * Enforce that the package follows the reading direction (ADR 0025).
 *
 * Six things are held, each of them a syntactic question:
 *
 *   1. utilities   A layout utility is logical: `ps-`, `me-`, `border-s`,
 *                  `text-start`, `start-0`. A physical one (`pl-`, `mr-`,
 *                  `border-l`, `text-left`, `left-0`) names a side of the
 *                  screen, and is on the wrong one right to left.
 *   2. styles      An inline style is logical too: `paddingInlineStart`, not
 *                  `paddingLeft`.
 *   3. transforms  A `translate-x-` or an `origin-left` has an `rtl:` beside
 *                  it, because a transform has no logical form.
 *   4. keys        A file that names `ArrowLeft` or `ArrowRight` reads the
 *                  direction, through `lib/direction`.
 *   5. pointers    A file that measures from a rectangle's `left` or from
 *                  `clientX` reads the direction too.
 *   6. css         A stylesheet declares `margin-inline-start`, not
 *                  `margin-left`.
 *
 * Tests and stories are held to rule 1 only: they press keys, move the pointer
 * and name classes, and what answers them is the component.
 *
 * Two kinds of file are exempt, and each is exempt for a reason:
 *
 *   ISLANDS  A chart, code, a log or a diff stays left to right on a
 *            right-to-left page. Its file is free of rules 1 to 5, and in
 *            exchange it must pin `dir="ltr"`, or name the file that pins it.
 *   SIDED    A line that means a side of the screen whichever way the text
 *            runs. Each is a count and its reason. The count is exact: CI
 *            fails if it rises, and if it drops, so the line is lowered in
 *            the commit that removes the use and deleted at zero.
 *
 * Centring (`left-1/2` followed by `-translate-x-1/2`) is the same in both
 * directions and is not counted. A `left-1/2` alone is.
 *
 *   node scripts/check-direction.mjs           fail if anything is off
 *   node scripts/check-direction.mjs --list    show every line counted
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIST = process.argv.includes('--list');

/** On an element, or on an `<svg>`, which has the property and not the attribute. */
const PINNED = /\bdir(?:ection)?="ltr"/;

/**
 * Files that stay left to right. `true` is a file that pins `dir="ltr"` on
 * what it draws. A path is a file drawn only inside that one, which pins it.
 */
const ISLANDS = {
  // Charts: an axis runs left to right in every language.
  'src/components/BarChart.tsx': true,
  'src/components/BoxPlot.tsx': 'src/lib/RowChart.tsx',
  'src/components/BulletChart.tsx': true,
  'src/components/ChartTooltip.tsx': true,
  'src/components/DependencyCircle.tsx': true,
  'src/components/DumbbellChart.tsx': 'src/lib/RowChart.tsx',
  'src/components/FunnelChart.tsx': 'src/lib/RowChart.tsx',
  'src/components/Gauge.tsx': true,
  'src/components/LatencyHeatmap.tsx': true,
  'src/components/LatencyHistogram.tsx': true,
  'src/components/RankChart.tsx': true,
  'src/components/SankeyChart.tsx': true,
  'src/components/ScatterChart.tsx': true,
  'src/components/ServiceMap.tsx': true,
  'src/components/SlopeChart.tsx': true,
  'src/components/Sparkline.tsx': true,
  'src/components/TelemetryGauge.tsx': true,
  'src/components/TimeSeriesChart.tsx': true,
  'src/components/TraceWaterfall.tsx': true,
  'src/components/Treemap.tsx': true,
  'src/components/WaterfallChart.tsx': 'src/lib/RowChart.tsx',
  'src/lib/RowChart.tsx': true,
  'src/lib/treemap.ts': 'src/components/Treemap.tsx',
  'src/components/docs/figures/ActivityGrid.tsx': true,
  'src/components/docs/figures/CommitGraph.tsx': true,
  'src/components/docs/figures/GanttChart.tsx': true,
  // Code, logs and diffs: a programming language is written left to right.
  'src/components/LogViewer.tsx': true,
  'src/components/Terminal.tsx': true,
  'src/components/code/FileStrips.tsx': true,
  'src/components/docs/CodeBlock.tsx': true,
  'src/components/review/DiffView.tsx': true,
  'src/components/review/KeyedDiff.tsx': true,
  'src/lib/CodeLines.tsx': true,
  'src/lib/TerminalPieces.tsx': 'src/components/Terminal.tsx',
  'src/code-ground.test.ts': 'src/lib/CodeLines.tsx',
};

/** Story-only charts. Every component file under it is an island, and pins itself. */
const ISLAND_DIRECTORIES = ['src/stories/smallCharts/'];

/** Lines that mean a side of the screen in both directions. `rule file: count`. */
const SIDED = {
  utilities: {
    // The quarter that steps round the box starts in the corner its keyframes
    // are written from. A spinner turns the same way in every language.
    'src/components/Spinner.tsx': 1,
    // An input can be right to left in a field that is not. The room in it is
    // for the buttons, which are on the field's side: one line for each count.
    'src/components/fieldGroup.ts': 2,
  },
  transforms: {
    // A press moves a control onto its hard shadow, and a hover lifts a card
    // off it. The shadow falls down and to the right in both directions.
    'src/components/Button.tsx': 2,
    'src/components/ColophonCard.tsx': 1,
    'src/components/experiments/ExperimentsView.tsx': 1,
  },
  keys: {
    // Where the two arrows are told apart.
    'src/lib/direction.ts': 1,
    // A deck's slides follow one another in time. A presenter's remote sends
    // the right arrow for the next one in every language.
    'src/components/slides/SlideDeck.tsx': 1,
  },
  pointers: {
    // Where one box is inside another, as a share of it. Mirrored, both move.
    'src/lib/shape.ts': 1,
    'src/components/backgroundMotion.tsx': 1,
  },
};

/** A class name starts after a quote, a space or a variant's colon, and may be negative or important. */
const START = String.raw`(?<![\w-])[-!]?`;
const RULES = {
  utilities: new RegExp(
    `${START}(?:border-[lr](?![\\w])|[pm][lr]-[\\d\\[(a-z]|scroll-[pm][lr]-|rounded-(?:[lr]|tl|tr|bl|br)(?![\\w])|text-(?:left|right)(?![\\w-])|(?:float|clear)-(?:left|right)(?![\\w-])|(?:left|right)-(?:[\\d\\[(]|px|full|auto))`,
  ),
  styles: /\b(?:margin|padding|border)(?:Left|Right)\w*\s*:|\btextAlign:\s*['"](?:left|right)['"]|\bstyle=\{\{[^}]*(?<![\w-])(?:left|right)\s*:/,
  transforms: new RegExp(`${START}(?:translate-x-|origin-(?:top-|bottom-)?(?:left|right)(?![\\w-]))`),
  keys: /\bArrow(?:Left|Right)\b/,
  pointers: /\bclientX\b|\b(?:rect|box|bounds|at|from|origin)\w*\.(?:left|right)\b|getBoundingClientRect\(\)\.(?:left|right)\b|\bscrollLeft\b/,
};

/** Half way across and back by half its own width: the middle, from either side. */
const CENTRED = /(?<![\w-])left-1\/2(?=[^'"`]*-translate-(?:x-)?1\/2)/g;

/** The other half of that pair. */
const CENTRED_BACK = /(?<=(?<![\w-])left-1\/2[^'"`]*)-translate-x-1\/2/g;

/** A transform is answered by an `rtl:` on the same line, or on the next when a class list wraps. */
const ANSWERED = /\brtl:/;
/** Reading the direction is importing the one module that does. */
const READS_DIRECTION = /from '(?:\.\.?\/)+(?:lib\/)?direction'/;

const CSS_FILES = ['src/styles.css', 'src/prose.css'];
const CSS_PHYSICAL =
  /(?:^|[\s;{])(?:(?:margin|padding|border)-(?:left|right)(?:-[a-z]+)?|left|right)\s*:|(?:text-align|float|clear)\s*:\s*(?:left|right)\b/;

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.tsx?$/.test(name) ? [full] : [];
  });
}

/** The file a test or a story belongs to: an island's tests assert the island's classes. */
const owner = (file) => file.replace(/\.(?:model\.|mutants\.)?test(?=\.tsx?$)/, '');

function island(file) {
  if (file in ISLANDS || owner(file) in ISLANDS) return true;
  return ISLAND_DIRECTORIES.some((dir) => file.startsWith(dir));
}

const found = { utilities: [], styles: [], transforms: [], keys: [], pointers: [], css: [] };
const problems = [];

for (const full of sources(path.join(ROOT, 'src'))) {
  const file = path.relative(ROOT, full).split(path.sep).join('/');
  if (island(file)) continue;
  const text = readFileSync(full, 'utf8');
  const lines = text.split('\n');
  const reads = READS_DIRECTION.test(text);
  const isTest = /\.test\.tsx?$/.test(file);
  lines.forEach((line, index) => {
    const at = { file, line: index + 1, text: line.trim() };
    // Prose in a comment says "left" and "right" freely.
    if (/^\s*(?:\/\/|\*|\/\*)/.test(line)) return;
    if (RULES.utilities.test(line.replace(CENTRED, ''))) found.utilities.push(at);
    // A test and a story press keys, move the pointer and name a class. What answers is the component.
    if (isTest || file.startsWith('src/stories/')) return;
    if (RULES.styles.test(line)) found.styles.push(at);
    if (RULES.transforms.test(line.replace(CENTRED_BACK, '')) && !ANSWERED.test(line) && !ANSWERED.test(lines[index + 1] ?? '')) found.transforms.push(at);
    // An icon is named for the way it points.
    if (reads || file.startsWith('src/icons/')) return;
    if (RULES.keys.test(line)) found.keys.push(at);
    if (RULES.pointers.test(line)) found.pointers.push(at);
  });
}

for (const file of CSS_FILES) {
  const css = readFileSync(path.join(ROOT, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  css.split('\n').forEach((line, index) => {
    if (CSS_PHYSICAL.test(line)) found.css.push({ file, line: index + 1, text: line.trim() });
  });
}

// Keys and pointers are counted by file: one handler names both arrows.
const byFile = (hits) => hits.reduce((counts, hit) => ({ ...counts, [hit.file]: (counts[hit.file] ?? 0) + 1 }), {});

for (const rule of Object.keys(found)) {
  const perLine = rule !== 'keys' && rule !== 'pointers';
  const counts = byFile(found[rule]);
  const allowed = SIDED[rule] ?? {};
  for (const file of new Set([...Object.keys(counts), ...Object.keys(allowed)])) {
    const have = perLine ? (counts[file] ?? 0) : Math.min(counts[file] ?? 0, 1);
    const may = allowed[file] ?? 0;
    if (have > may) problems.push(`${rule}: ${file} has ${have}, and ${may} are allowed.`);
    if (have < may) problems.push(`${rule}: ${file} has ${have}, below the ${may} in SIDED. Lower the line.`);
  }
}

const inDirectories = ISLAND_DIRECTORIES.flatMap((dir) => sources(path.join(ROOT, dir)))
  .map((full) => path.relative(ROOT, full).split(path.sep).join('/'))
  .filter((file) => /(?<!\.test)\.tsx$/.test(file));
for (const [file, pin] of [...Object.entries(ISLANDS), ...inDirectories.map((file) => [file, true])]) {
  const text = readFileSync(path.join(ROOT, pin === true ? file : pin), 'utf8');
  if (!PINNED.test(text)) problems.push(`islands: ${pin === true ? file : pin} stays left to right and does not pin dir="ltr".`);
}

if (LIST) {
  for (const [rule, hits] of Object.entries(found)) {
    if (!hits.length) continue;
    console.log(`\n${rule}`);
    for (const hit of hits) console.log(`  ${hit.file}:${hit.line}  ${hit.text.slice(0, 140)}`);
  }
  console.log('');
}

const total = Object.values(found).reduce((sum, hits) => sum + hits.length, 0);
if (problems.length) {
  console.error(`check:direction failed.\n\n${problems.map((problem) => `  ${problem}`).join('\n')}\n\nRun \`pnpm check:direction:list\` for the lines.`);
  process.exit(1);
}
console.log(`check:direction passed. ${Object.keys(ISLANDS).length} files stay left to right, and ${total} lines name a side on purpose.`);
