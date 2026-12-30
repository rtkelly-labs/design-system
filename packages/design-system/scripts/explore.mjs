/**
 * Presses, types, clicks and points at random on the stories that own the keyboard, and checks what
 * must hold after every action (`tests/exploration/focus.ts`, and `controls.ts` for the controls that
 * are typed in and picked from). Bombadil does the exploring, in a real
 * browser. There is no model in the loop: actions are drawn from a weighted generator.
 *
 * An instrument, not a gate. A run is random, so a clean one says "nothing found in this long",
 * and a violation is worth reading. `experiments.yml` runs it on request.
 *
 *   pnpm build-storybook && pnpm test:explore
 *   pnpm test:explore --seconds 120
 *   pnpm test:explore components-data-runtree--replay     any story, by id
 *   pnpm test:explore --storybook <dir>                   another build, to compare
 *
 * Each story's log and trace go to `temp/exploration/` at the repo root. Read a trace with
 * `pnpm exec bombadil browser inspect <trace>`.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { preview } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(ROOT, '../../temp/exploration');
const AT_ONCE = 2;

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
  'components-layout-indexshell--default',
  'components-layout-indexshell--dock',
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
  options: { seconds: { type: 'string', default: '30' }, storybook: { type: 'string', default: 'storybook-static' } },
});
const outDir = path.resolve(values.storybook);
const missing = ['index.json', 'iframe.html'].filter((file) => !existsSync(path.join(outDir, file)));
if (missing.length) {
  console.error(`No ${missing.join(' or ')} in ${outDir}. Run \`pnpm build-storybook\` first.`);
  process.exit(1);
}
const stories = positionals.length ? positionals : [...STORIES, ...CONTROLS];
const { entries } = JSON.parse(readFileSync(path.join(outDir, 'index.json'), 'utf8'));
const unknown = stories.filter((story) => !entries[story]);
if (unknown.length) {
  console.error(`No such story: ${unknown.join(', ')}`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
// `mpa`, or a page that is not there is answered with Storybook's own.
const server = await preview({ root: ROOT, appType: 'mpa', configFile: false, logLevel: 'silent', build: { outDir }, preview: { port: 8104 } });
const origin = server.resolvedUrls.local[0];

/** Bombadil exits 0 when nothing was found, 2 on a violation, and 1 when it could not run. */
function explore(story) {
  const trace = path.join(OUT, `${story}.bin`);
  const args = [
    'exec', 'bombadil', 'browser', 'test', '--headless', '--no-sandbox', '--no-screenshots', '--exit-on-violation',
    '--time-limit', `${values.seconds}s`, '--output-path-overwrite', '--output-path', trace,
    `${origin}iframe.html?id=${story}&viewMode=story`, `tests/exploration/${isControl(story) ? 'controls' : 'focus'}.ts`,
  ];
  return new Promise((resolve) => {
    let log = '';
    const child = spawn('pnpm', args, { cwd: ROOT });
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { log += chunk; });
    child.on('close', (code) => {
      writeFileSync(path.join(OUT, `${story}.log`), log);
      const actions = log.match(/^\d\d:\d\d\.\d+ /gm)?.length ?? 0;
      const found = [...log.matchAll(/^(\w+) was violated:/gm)].map((match) => match[1]);
      const state = [...log.matchAll(/^however at (.*)$/gm)].map((match) => match[1]);
      console.log(`${code === 0 ? 'clean' : code === 2 ? 'FOUND' : 'ERROR'}  ${story}  ${actions} actions${found.map((name, index) => `\n       ${name}: ${state[index] ?? ''}`).join('')}`);
      if (code !== 0) console.log(`       ${path.relative(process.cwd(), trace)}`);
      if (code !== 0 && code !== 2) console.log(log.split('\n').slice(-15).join('\n'));
      resolve(code);
    });
  });
}

const queue = [...stories];
const codes = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let story = queue.shift(); story; story = queue.shift()) codes.push(await explore(story));
}));
await server.close();
process.exit(codes.some((code) => code !== 0) ? 1 : 0);
