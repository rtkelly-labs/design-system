import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { globSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { MISTAKES } from './mistakes.ts';
import type { Mistake } from './mistakes.ts';

const ROOT = path.join(import.meta.dirname, '..');
// The command as an app has it, from the built package.
const DS_LINT = path.join(ROOT, 'node_modules/@umbound/design-system/dist/cli/dsLint.js');
const AS_IT_IS = 'as-it-is';
/** A comparison with another commit's package, which has that commit's rules and not these. */
const planting = process.env.SAMPLES_PACKAGE_SHA ? test.skip : test;

function dsLint(cwd: string, ...args: string[]): string {
  const run = spawnSync(process.execPath, [DS_LINT, ...args], { cwd, encoding: 'utf8', maxBuffer: 2 ** 28 });
  assert.ok(run.status === 0 || run.status === 1, run.stderr || String(run.error));
  return run.stdout + run.stderr;
}

const planted = (m: Mistake) => ('cls' in m ? m.cls : 'attr' in m ? m.attr : 'code' in m ? m.code : m.css);

/** An element of the page's own, up to its class. A class on a component is another kind of mistake, and a comment is none. */
const ELEMENT = /^(?!\s*(?:\*|\/\/)).*?<[a-z][\w-]*(?: [^<>\n]*?)? className="/gm;

/** The page with the mistake on an element in the middle of it, or after it. */
function plant(source: string, mistake: Mistake): string {
  if ('code' in mistake) return `${source}\nexport const Planted = () => ${mistake.code};\n`;
  const elements = [...source.matchAll(ELEMENT)];
  const { index, 0: line } = elements[Math.floor(elements.length / 2)];
  const at = index + line.length;
  if ('cls' in mistake) return `${source.slice(0, at)}${mistake.cls} ${source.slice(at)}`;
  assert.ok('attr' in mistake);
  const before = at - 'className="'.length;
  return `${source.slice(0, before)}${mistake.attr} ${source.slice(before)}`;
}

const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'samples-mistakes-')));
after(() => rmSync(dir, { recursive: true }));

function write(folder: string, page: string, source: string) {
  const file = path.join(dir, folder, page);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, source);
}

const pages = globSync('src/**/*.tsx', { cwd: ROOT })
  .map((page) => ({ page, source: readFileSync(path.join(ROOT, page), 'utf8') }))
  .filter(({ source }) => source.search(ELEMENT) >= 0);

for (const { page, source } of pages) write(AS_IT_IS, page, source);
MISTAKES.forEach((mistake, index) => {
  if ('css' in mistake) write(String(index), 'planted.css', `${mistake.css}\n`);
  else for (const { page, source } of pages) write(String(index), page, plant(source, mistake));
});

/** The rules that found something in each file, one for each finding. */
const found = new Map<string, string[]>();
for (const [, file, rule] of (planting === test ? dsLint(dir, '.') : '').matchAll(/^(\S+):\d+ {2}.* {2}\[\w+\/(\w+)\]$/gm)) {
  found.set(file, [...(found.get(file) ?? []), rule]);
}

/** What is found in a page with the mistake and not in the page as it is. */
function extra(index: number, page: string): string[] {
  const before = [...(found.get(`${AS_IT_IS}/${page}`) ?? [])];
  return (found.get(`${index}/${page}`) ?? []).filter((rule) => {
    const at = before.indexOf(rule);
    if (at >= 0) before.splice(at, 1);
    return at < 0;
  });
}

test('there are sample pages to plant in', () => assert.ok(pages.length > 20, `${pages.length} pages`));

MISTAKES.forEach((mistake, index) => {
  const where = 'css' in mistake ? ['planted.css'] : pages.map(({ page }) => page);
  planting(`${mistake.state}: ${planted(mistake).replace(/\s+/g, ' ')}`, () => {
    if (mistake.state === 'held') {
      const missed = where.filter((page) => !extra(index, page).includes(mistake.rule));
      assert.deepEqual(missed, [], `${mistake.rule} does not find it in these pages`);
      return;
    }
    const caught = where.flatMap((page) => extra(index, page).map((rule) => `${page}: ${rule}`));
    assert.deepEqual(caught, [], mistake.state === 'open' ? 'it is found now: mark it held, with the rule' : 'this is not a mistake');
  });
});

planting('every rule has a mistake that it finds', () => {
  const list = dsLint(ROOT, '--rules').split(/\n(?=\S)/).filter((group) => !group.startsWith('type, with --roles-only'));
  const rules = list.flatMap((group) => [...group.matchAll(/^ {2}(\w+): /gm)].map(([, id]) => id));
  const held = new Set(MISTAKES.flatMap((m) => (m.state === 'held' ? [m.rule] : [])));
  assert.ok(rules.length > 0);
  assert.deepEqual(rules.filter((id) => !held.has(id)), []);
});
