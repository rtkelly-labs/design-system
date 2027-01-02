/**
 * Presses, types, clicks and points at random on the built stories, and checks what must hold after
 * every action: `tests/exploration/page.ts` for any page, `focus.ts` for the keyboard, and `controls.ts`
 * for what is typed in and picked from. Bombadil does the exploring, in a real browser. There is no
 * model in the loop: actions are drawn from a weighted generator.
 *
 * An instrument, not a gate. A run is random, so a clean one says "nothing found in this long". A
 * violation is worth reading, so the story is explored twice more: that says whether it comes back, and
 * photographs it. `exploration.yml` does this each night, to one area after another.
 *
 *   pnpm build-storybook && pnpm test:explore
 *   pnpm test:explore --seconds 120
 *   pnpm test:explore components-data-runtree--replay     any story, by id
 *   pnpm test:explore --every --as ltr,phone,narrow       one story of every component, in each view
 *   pnpm test:explore --every --turn 3                    another story of each: a turn moves on by one
 *   pnpm test:explore --every --shard 1/4                 a quarter of them
 *   pnpm test:explore --area overlays                     every story of an area or a component
 *   pnpm test:explore --nightly --turn 3                  a night: the turn's area, and a little of everything else
 *   pnpm test:explore --storybook <dir>                   another build, to compare
 *   pnpm test:explore --merge <dir>                       one report from the shards' findings
 *
 * `temp/exploration/` at the repo root gets `report.md`, `findings.json`, and each run's log and trace.
 * Read a trace with `pnpm exec bombadil browser inspect <trace>`. What is known and accepted is in
 * `tests/exploration/known.json`, with the reason.
 */

import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { preview } from 'vite';
import { group, knownAs, nights, pick, readTrace, report, title, VIEWS, walked } from './exploration-report.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AT_ONCE = 2;
/** What a night does to the components outside its area, so a new fault in one of them does not wait for its turn. */
const SWEEP = { views: ['ltr', 'phone'], seconds: 20 };

/**
 * Composites that move their own focus, and stories whose items come and go on their own. Not one
 * with a play function, or that opens something as it loads: that reads as focus being taken.
 */
const STORIES = [
  'components-data-alertlist--selectable',
  'components-data-runtree--replay',
  'components-data-tracewaterfall--replay',
  'saas-observabilityconsole--service-map-view',
  'saas-observabilityconsole--traces',
  'components-layout-appshell--default',
  'components-layout-appshell--dock',
];

/** Controls that are typed in and picked from, which have an answer to keep as well as focus. */
const CONTROLS = [
  'components-actions-forms-combobox--default',
  'components-actions-forms-combobox--fetched-as-you-type',
  'components-actions-forms-combobox--several',
  'components-actions-forms-datepicker--limited',
  'components-actions-forms-datepicker--with-a-time',
  'components-actions-forms-daterangepicker--default',
  'components-data-treeview--checkable',
  'components-data-treeview--fetched-on-opening',
];
const isControl = (story) => CONTROLS.includes(story) || /-(combobox|datepicker|daterangepicker|treeview)--/.test(story);

const { values, positionals } = parseArgs({
  // pnpm passes a `--` through, and everything after it would read as a story.
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  allowPositionals: true,
  options: {
    seconds: { type: 'string', default: '30' },
    storybook: { type: 'string', default: 'storybook-static' },
    every: { type: 'boolean', default: false },
    area: { type: 'string' },
    nightly: { type: 'boolean', default: false },
    as: { type: 'string', default: 'ltr' },
    shard: { type: 'string', default: '1/1' },
    turn: { type: 'string', default: '0' },
    /** Finding something is the point of a nightly run, so only a run that could not be made fails it. */
    'report-only': { type: 'boolean', default: false },
    merge: { type: 'string' },
    out: { type: 'string', default: path.join(ROOT, '../../temp/exploration') },
  },
});

const OUT = path.resolve(values.out);
const known = JSON.parse(readFileSync(path.join(ROOT, 'tests/exploration/known.json'), 'utf8'));
const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
const context = {
  commit: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
  ...(GITHUB_RUN_ID ? { run: `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` } : {}),
};
mkdirSync(OUT, { recursive: true });

function finish(met, runs, area) {
  const findings = group(met);
  writeFileSync(path.join(OUT, 'findings.json'), `${JSON.stringify({ ...context, area, met, runs, findings }, null, 2)}\n`);
  writeFileSync(path.join(OUT, 'report.md'), report({ findings, runs, known, area, ...context }));
  const fresh = findings.filter((finding) => !knownAs(finding, known));
  console.log(`\n${fresh.length} to follow up:\n${fresh.map((one) => `  ${title(one)}  (${one.again} of ${one.tries} again)`).join('\n')}\n\n${path.relative(process.cwd(), path.join(OUT, 'report.md'))}`);
  return fresh;
}

if (values.merge) {
  const parts = readdirSync(values.merge, { recursive: true }).filter((file) => path.basename(file) === 'findings.json').map((file) => JSON.parse(readFileSync(path.join(values.merge, file), 'utf8')));
  if (!parts.length) {
    console.error(`No findings.json under ${values.merge}.`);
    process.exit(1);
  }
  const fresh = finish(parts.flatMap((part) => part.met), parts.flatMap((part) => part.runs), parts[0].area);
  // The pictures and traces the report names, beside it.
  const all = new Map(readdirSync(values.merge, { recursive: true }).map((file) => [path.basename(file), path.join(values.merge, file)]));
  for (const file of fresh.flatMap((one) => one.files)) if (all.has(file)) copyFileSync(all.get(file), path.join(OUT, file));
  process.exit(0);
}

const outDir = path.resolve(values.storybook);
const missing = ['index.json', 'iframe.html'].filter((file) => !existsSync(path.join(outDir, file)));
if (missing.length) {
  console.error(`No ${missing.join(' or ')} in ${outDir}. Run \`pnpm build-storybook\` first.`);
  process.exit(1);
}
const { entries } = JSON.parse(readFileSync(path.join(outDir, 'index.json'), 'utf8'));

const stories = positionals.length ? positionals : [...STORIES, ...CONTROLS];
// The other ways to choose take their stories from the build.
const unknown = values.every || values.nightly || values.area ? [] : stories.filter((story) => !entries[story]);
if (unknown.length) {
  console.error(`No such story: ${unknown.join(', ')}`);
  process.exit(1);
}

let views = values.as.split(',');
const noView = views.filter((view) => !VIEWS[view]);
if (noView.length) {
  console.error(`No such view: ${noView.join(', ')}. There are ${Object.keys(VIEWS).join(', ')}.`);
  process.exit(1);
}
// Without its switch in the toolbar a view's query does nothing, and a run would pass for one it was not.
const switches = readFileSync(path.join(ROOT, '.storybook/preview.ts'), 'utf8');
views = views.filter((view) => {
  const missing = (VIEWS[view].globals?.split(';') ?? []).map((one) => one.split(':')[0]).filter((name) => !new RegExp(`^ {4}${name}: \\{`, 'm').test(switches));
  if (missing.length) console.log(`Storybook has no ${missing.join(' or ')} switch here, so nothing is explored as ${view}.`);
  return missing.length === 0;
});
const [shard, shards] = values.shard.split('/').map(Number);
const turn = Number(values.turn);
if (!/^\d+\/\d+$/.test(values.shard) || shard < 1 || shard > shards || !Number.isInteger(turn) || turn < 0) {
  console.error(`--shard ${values.shard} --turn ${values.turn}: a shard is 1/4 to 4/4, and a turn a whole number.`);
  process.exit(1);
}
const all = Object.values(entries);
let area;
if (values.nightly) area = nights(all).at(turn % nights(all).length);
else if (values.area) area = { name: values.area, stories: all.filter((entry) => walked(entry) && entry.title.toLowerCase().includes(values.area.toLowerCase())) };
const seconds = Number(values.seconds);
const inEach = (ids) => ids.flatMap((story) => views.map((as) => ({ story, as, seconds })));
const chosen = () => {
  if (!area) return values.every ? pick(all, views, turn).map((job) => ({ ...job, seconds })) : inEach(stories);
  const jobs = inEach(area.stories.map(({ id }) => id));
  const inArea = new Set(area.stories.map(({ title: component }) => component));
  return values.nightly ? [...jobs, ...pick(all.filter((entry) => !inArea.has(entry.title)), SWEEP.views, turn).map((job) => ({ ...job, seconds: SWEEP.seconds }))] : jobs;
};
const wanted = chosen();
const jobs = wanted.filter((_, index) => index % shards === shard - 1);
if (area) console.log(`${area.name}: ${area.stories.length} stories.`);
// A component with one story has less than every shard could do, and that is no failure.
if (wanted.length === 0) {
  console.error(`${values.area ? `--area ${values.area}` : 'This build'}: nothing to explore.`);
  process.exit(1);
}

// `mpa`, or a page that is not there is answered with Storybook's own.
const server = await preview({ root: ROOT, appType: 'mpa', configFile: false, logLevel: 'silent', build: { outDir }, preview: { port: 8104 } });
const origin = server.resolvedUrls.local[0];
const bombadil = (args) => new Promise((resolve) => {
  let log = '';
  const child = spawn('pnpm', ['exec', 'bombadil', ...args], { cwd: ROOT });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { log += chunk; });
  child.on('close', (code) => resolve({ code, log }));
});

/** One walk. Bombadil exits 0 when nothing was found, 2 on a violation, and anything else when it could not run: then there is an `error`. */
async function walk({ story, as, seconds }, { name, pictures, stop }) {
  const trace = path.join(OUT, `${name}.bin`);
  const { code, log } = await bombadil([
    'browser', 'test', '--headless', '--no-sandbox', ...(pictures ? [] : ['--no-screenshots']), ...(stop ? ['--exit-on-violation'] : []),
    '--time-limit', `${seconds}s`, '--output-path-overwrite', '--output-path', trace, ...(VIEWS[as].size ? ['--width', `${VIEWS[as].size[0]}`, '--height', `${VIEWS[as].size[1]}`] : []),
    `${origin}iframe.html?id=${story}&viewMode=story${VIEWS[as].globals ? `&globals=${VIEWS[as].globals}` : ''}`, `tests/exploration/${isControl(story) ? 'controls' : 'focus'}.ts`,
  ]);
  writeFileSync(path.join(OUT, `${name}.log`), log);
  const actions = log.match(/^\d\d:\d\d\.\d+ /gm)?.length ?? 0;
  const why = (text) => text.match(/^Error: .*$/m)?.[0] ?? (text.trim().split('\n').at(-1) || 'no output');
  if (code !== 2) return { code, actions, found: [], trace, error: code === 0 ? undefined : why(log) };
  const read = await bombadil(['trace', '--json', trace]);
  const found = read.code === 0 ? readTrace(read.log.split('\n').filter((line) => line.startsWith('{"index"')).map((line) => JSON.parse(line))) : [];
  return { code, actions, found, trace, error: found.length ? undefined : `It broke a rule, and its trace could not be read: ${why(read.log)}` };
}

/** The page as the rule broke, from the trace of a walk that took pictures. */
async function photograph(trace, state, name) {
  const dir = path.join(OUT, `${name}-states`);
  await bombadil(['trace', '--state', `${state}..${state + 1}`, '--screenshots', dir, trace]);
  const [picture] = existsSync(dir) ? readdirSync(dir) : [];
  if (picture) copyFileSync(path.join(dir, picture), path.join(OUT, `${name}${path.extname(picture)}`));
  rmSync(dir, { recursive: true, force: true });
  return picture ? `${name}${path.extname(picture)}` : null;
}

const met = [];
const runs = [];
async function explore(job) {
  const { story, as } = job;
  const { title: component, componentPath: source, importPath } = entries[story];
  const name = as === 'ltr' ? story : `${story}--${as}`;
  // A known finding would end every walk before it got to a new one.
  const stop = !known.some((one) => one.component === component);
  const first = await walk(job, { name, stop });
  const { error } = first;
  runs.push({ story, as, component, code: first.code, actions: first.actions, error });
  console.log(`${error ? 'ERROR' : first.code === 0 ? 'clean' : 'FOUND'}  ${name}  ${first.actions} actions${first.found.map(({ rule }) => `\n       ${rule}`).join('')}${error ? `\n       ${error}` : ''}`);
  if (first.code === 0 && (values.every || area)) for (const kind of ['bin', 'log']) rmSync(path.join(OUT, `${name}.${kind}`));
  if (!first.found.length) return;
  const more = [];
  for (const time of [1, 2]) more.push({ name: `${name}.again-${time}`, ...await walk(job, { name: `${name}.again-${time}`, pictures: true, stop }) });
  // One that could not run says nothing about whether the finding comes back.
  const ran = more.filter((run) => !run.error);
  for (const run of more) if (run.error) runs.push({ story, as, component, code: run.code, actions: run.actions, error: `Exploring it again: ${run.error}` });
  for (const one of first.found) {
    const again = ran.flatMap((run) => run.found.filter(({ rule }) => rule === one.rule).map((found) => ({ ...found, name: run.name, trace: run.trace })));
    const shortest = [{ ...one, name }, ...again].sort((a, b) => a.actions - b.actions)[0];
    const picture = again[0] ? await photograph(again[0].trace, again[0].state, `${name}.${one.rule}`) : null;
    met.push({ ...shortest, trace: undefined, name: undefined, story, as, seconds: job.seconds, component, source: source?.replace(/^\.\//, ''), stories: importPath.replace(/^\.\//, ''), again: again.length, tries: ran.length, files: [`${shortest.name}.bin`, `${shortest.name}.log`, ...(picture ? [picture] : [])] });
  }
}

const queue = [...jobs];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) await explore(job);
}));
await server.close();
const fresh = finish(met, runs, area?.name);
const broken = runs.some((run) => run.error);
process.exit(broken || (fresh.length && !values['report-only']) ? 1 : 0);
