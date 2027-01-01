/**
 * Styling here is Tailwind utilities on the markup, nothing else (AGENTS.md,
 * "Styling is Tailwind only"). This fails on any stylesheet file, on a `<style>`
 * element or a stylesheet built in script, and on a CSS rule written out in a
 * string. `src/app/globals.css` is the one stylesheet, and it holds only the packages' imports. What Tailwind cannot express is
 * listed in ALLOWED with its reason; an entry that no longer matches fails too,
 * so the list cannot outlive what it excuses.
 *
 * Inline `style` attributes and `el.style.x =` are not flagged: they carry
 * values computed at runtime (a pane's scale, a plate's height), not rules.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = path.join(import.meta.dirname, '..');

/** Generated, installed or local-only: not source. Paths from this folder; `node_modules` anywhere. */
const SKIP_DIRS = new Set(['.next', 'out', 'temp', 'compendium', 'storybook-static', 'results']);
const SOURCE = /\.(?:[cm]?[jt]sx?|html?)$/;
const STYLESHEET = /\.(?:css|scss|sass|less|pcss|styl)$/;
/** Where the packages' stylesheets are imported. A package beside the design system has a line of its own, which only a stylesheet can import. */
const IMPORTS = 'src/app/globals.css';

// Built by concatenation so this file does not match its own patterns.
const LT = '<';
const PATTERNS: ReadonlyArray<{ name: string; re: RegExp }> = [
  { name: 'a <style> element', re: new RegExp(`${LT}style\\b`, 'g') },
  {
    name: 'a stylesheet built in script',
    re: new RegExp(String.raw`createElement\(\s*['"]style['"]|\.insertRule\(|adoptedStyleSheets|new CSSStyleSheet|addStyleTag\(|\.cssText\b`, 'g'),
  },
  {
    // A selector (class, id, universal, pseudo, attribute, at-rule or a bare
    // element name) opening a block whose first entry is a declaration. A comma
    // before the brace is a call's next argument, `patch([id], { a: b })`: no selector ends in one.
    name: 'a CSS rule',
    re: new RegExp(
      String.raw`(?:^|[\s,}'"\x60>(])(?:[.#][A-Za-z_][\w-]*|\*(?=\s*[{,])|::?[a-z][\w-]*|\[[\w-]+[^\]]*\]|@(?:media|page|font-face|keyframes|supports|layer|container)\b[^{;]*|(?:html|body|main|header|footer|section|article|div|span|p|a|h[1-6]|button|input|textarea|select|label|fieldset|legend|form|table|thead|tbody|tr|th|td|img|ul|ol|li|code|pre)\b)[^{};()=\n'"]*(?<!,\s*)\{\s*[a-z-]+\s*:(?:[^;{}]|\$\{[^{}]*\})*[;}]`,
      'gm',
    ),
  },
];

/** What remains, and why. `match` is a substring of the flagged text. */
const ALLOWED: ReadonlyArray<{ file: string; match: string; why: string }> = [
  {
    file: 'harness/compendium/html.ts',
    match: `${LT}style`,
    why: 'the compendium is one self-contained file for the PDF; this element carries the Tailwind output compiled from its own markup',
  },
  {
    file: 'harness/compendium/html.ts',
    match: '@page',
    why: 'the printed page box (A4, no margin) has no utility; printCompendiumPdf prints with preferCSSPageSize',
  },
  {
    file: 'harness/compendium/skeleton.ts',
    match: 'addStyleTag(',
    why: 'the skeleton restyles a captured page under test for one screenshot and removes itself; utilities cannot reach into the page being measured',
  },
  {
    file: 'harness/compendium/skeleton.ts',
    match: '!important',
    why: 'the skeleton rules must override every utility on the captured page, pseudo-elements included, which inline styles cannot reach',
  },
  {
    file: 'src/stories/components/StatusPage.stories.tsx',
    match: "code: { control: 'text' }",
    why: "not a rule: the control of the story's `code` argument, a prop named as an element is",
  },
];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const rel = path.relative(ROOT, path.join(dir, entry.name));
      if (!SKIP_DIRS.has(rel) && entry.name !== 'node_modules' && !entry.name.startsWith('.')) walk(path.join(dir, entry.name), out);
    } else {
      out.push(path.relative(ROOT, path.join(dir, entry.name)).split(path.sep).join('/'));
    }
  }
  return out;
}

/** Every hand-written style in a file's text, as `pattern: text`. */
export function findStyles(text: string): Array<{ name: string; text: string }> {
  const found: Array<{ name: string; text: string }> = [];
  for (const { name, re } of PATTERNS) {
    for (const m of text.matchAll(re)) found.push({ name, text: m[0].trim() });
  }
  return found;
}

const files = walk(ROOT);

test('there is no stylesheet file', () => {
  const stray = files.filter((f) => STYLESHEET.test(f) && f !== IMPORTS);
  assert.deepEqual(stray, [], 'style with Tailwind utilities on the markup, not a stylesheet file (AGENTS.md)');
});

test('the one stylesheet only imports the packages', () => {
  const lines = readFileSync(path.join(ROOT, IMPORTS), 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((line) => line.trim());
  assert.deepEqual(lines.filter((line) => !/^@import "@umbound\/design-system(?:-[a-z-]+)?\/styles\.css";$/.test(line)), []);
});

test('no <style> element, script-built stylesheet or CSS rule in source, beyond the allowlist', () => {
  const used = new Set<number>();
  const offences: string[] = [];
  for (const file of files.filter((f) => SOURCE.test(f) && f !== 'harness/no-css.test.ts')) {
    for (const hit of findStyles(readFileSync(path.join(ROOT, file), 'utf8'))) {
      const allowed = ALLOWED.findIndex((a) => a.file === file && hit.text.includes(a.match));
      if (allowed === -1) offences.push(`${file}: ${hit.name}: ${hit.text.slice(0, 80)}`);
      else used.add(allowed);
    }
  }
  assert.deepEqual(offences, [], 'style with Tailwind utilities on the markup (AGENTS.md); runtime values may stay inline');
  const stale = ALLOWED.filter((_, i) => !used.has(i)).map((a) => `${a.file}: ${a.match}`);
  assert.deepEqual(stale, [], 'an allowlist entry no longer matches anything: remove it');
});

test('the patterns catch what they are for, and not runtime values', () => {
  const names = (text: string) => findStyles(text).map((h) => h.name);
  assert.deepEqual(names(`${LT}style>x</style>`), ['a <style> element']);
  assert.deepEqual(names(`const s = document.createElement('style');`), ['a stylesheet built in script']);
  assert.deepEqual(names('.plate {\n  border: 1pt solid;\n}'), ['a CSS rule']);
  assert.deepEqual(names('`html, body { margin: 0; }`'), ['a CSS rule']);
  assert.deepEqual(names('@media print {\n  .sheet { margin: 0; }\n}'), ['a CSS rule']);
  assert.deepEqual(names('button:disabled { opacity: 0.4; }'), ['a CSS rule']);
  assert.deepEqual(names('.a { color: red }'), ['a CSS rule']);
  assert.deepEqual(names('.sheet {\n  width: ${A4_WIDTH_MM}mm;\n}'), ['a CSS rule']);
  assert.deepEqual(names("iframe.style.width = `${w}px`;"), []);
  assert.deepEqual(names('<img style="max-height:12mm" />'), []);
  assert.deepEqual(names('export interface Facts {\n  title: string;\n}'), []);
  assert.deepEqual(names("fetch(url, { method: 'POST', headers: { a: 'b' } });"), []);
  assert.deepEqual(names('if (x) { y = 1; }'), []);
  assert.deepEqual(names('patch([row.id], { status: next })'), []);
  assert.deepEqual(names("page.getByRole('button', { name: 'Save' })"), []);
});
