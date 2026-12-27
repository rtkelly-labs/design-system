/**
 * Words on a page are words. A sample draws no terminal marks around its text: no
 * brackets (`[ Inbox ]`, `All [60]`), no leading `>`, and no typed `X`, `<` or `>` for a control.
 * The package's components stopped drawing them, so a sample that types them disagrees with
 * the components beside it.
 *
 * It reads the text a component renders (JSX text and the strings written as JSX children or as
 * attributes) and not the code around it, so an array index is no bracket. A key's name in a
 * longer line (`X select`) is that key, and passes.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

const ROOT = path.join(import.meta.dirname, '../src/apps');

/** Marks that stay, by file. Remove an entry when its marks go. */
const ALLOWED: Record<string, readonly string[]> = {
  // The previous, next and continues-over controls wait for icons (#561). `[WK]` is a calendar's key.
  'calendar/app.tsx': ['<', '>', '[', ']'],
};

/** Attributes that hold classes, ids or keys, not words. */
const NOT_WORDS = new Set(['className', 'containerClassName', 'id', 'key', 'value', 'variant', 'role']);

const isMark = (text: string): boolean => /[[\]]/.test(text) || /^\s*>/.test(text) || /^\s*[X<]\s*$/.test(text);

/** Every typed mark in a file's rendered text, as `line: text`. */
function typedMarks(name: string, source: string): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const report = (node: ts.Node, text: string) => {
    if (isMark(text)) found.push(`${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${text.trim()}`);
  };
  const visit = (node: ts.Node, inJsx: boolean): void => {
    if (ts.isJsxAttribute(node) && NOT_WORDS.has(node.name.getText())) return;
    if (ts.isJsxText(node)) report(node, node.text.replaceAll('&gt;', '>').replaceAll('&lt;', '<'));
    else if (inJsx && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) report(node, node.text);
    else if (inJsx && (ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node))) report(node, node.text);
    // A handler or a nested component body is code again until it returns markup of its own.
    const next = ts.isJsxAttribute(node) || ts.isJsxExpression(node) || (inJsx && !ts.isBlock(node));
    ts.forEachChild(node, (child) => visit(child, next));
  };
  visit(file, false);
  return found;
}

test('the samples type no terminal marks', () => {
  const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
  assert.ok(files.length > 10, 'found the samples');
  const typed = files.flatMap((file) => {
    const name = file.split(path.sep).join('/');
    return typedMarks(name, readFileSync(path.join(ROOT, file), 'utf8'))
      .filter((mark) => !ALLOWED[name]?.includes(mark.replace(/^\d+: /, '')))
      .map((mark) => `${name}:${mark}`);
  });
  assert.deepEqual(typed, []);
});

test('the detector finds each mark, and passes a key name and an index', () => {
  const marks = (jsx: string) => typedMarks('x.tsx', `const a = ${jsx};`).length > 0;
  for (const bad of ['<h2>[ Inbox ]</h2>', '<b>All [{n}]</b>', '<p>&gt; nothing yet</p>', '<button>X</button>', "<button>{'<'}</button>", "<i>{late ? '[LATE] ' : ''}</i>", '<A title="[ Go ]" />']) {
    assert.ok(marks(bad), bad);
  }
  for (const good of ['<p>J/K move · X select</p>', '<b>All {counts[0]}</b>', '<div className="[&>*]:p-1" />', '<b onClick={() => { go("[x]"); }}>Go</b>']) {
    assert.ok(!marks(good), good);
  }
});
