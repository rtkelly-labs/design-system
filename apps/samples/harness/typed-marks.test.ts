/**
 * Words on a page are words. A sample draws no terminal marks around its text: no
 * brackets (`[ Inbox ]`, `All [60]`), no leading `>`, and no typed `X`, `<` or `>` for a control.
 * The package's components stopped drawing them, so a sample that types them disagrees with
 * the components beside it.
 *
 * It reads the words JSX renders and not the code around them: an array index, a class, an address
 * or a string given to a handler passes. A key's name in a longer line (`X select`) is that key,
 * and passes.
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

/** Attributes and properties that hold code, an address or a key, not words. */
const NOT_WORDS = /^(class(Name)?|\w+ClassName|id|key|value|variant|role|name|type|href|src|pattern|style|code|data-.*)$/;
/** Elements whose text is code, or the name of a key. */
const CODE = /^(code|pre|kbd|style)$/i;

const isMark = (text: string): boolean => /[[\]]/.test(text) || /^\s*>/.test(text) || /^\s*[X<]\s*$/.test(text);
/** Marks that are only sure when the text is all there is: between two values, `x` and `>` are maths. */
const isWholeMark = (text: string): boolean => /^\s*(x|<\s+[A-Za-z].*|.*[A-Za-z]\s+>)\s*$/s.test(text);

/** Whether a string is rendered as words: it reaches an element or a word attribute without a call or a function between. */
function isShown(node: ts.Node): boolean {
  const { parent } = node;
  if (ts.isJsxAttribute(parent)) return !NOT_WORDS.test(parent.name.getText());
  if (ts.isJsxExpression(parent)) return ts.isJsxAttribute(parent.parent) ? isShown(parent) : !inCode(parent);
  if (ts.isPropertyAssignment(parent)) return parent.initializer === node && !NOT_WORDS.test(parent.name.getText()) && isShown(parent.parent);
  if (ts.isConditionalExpression(parent)) return parent.condition !== node && isShown(parent);
  if (ts.isBinaryExpression(parent)) return /^(&&|\|\||\?\?|\+)$/.test(parent.operatorToken.getText()) && isShown(parent);
  const passes = ts.isTemplateSpan(parent) || ts.isTemplateExpression(parent) || ts.isArrayLiteralExpression(parent) || ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent);
  return passes && isShown(parent);
}
const inCode = (node: ts.Node): boolean => ts.isJsxElement(node.parent) && CODE.test(node.parent.openingElement.tagName.getText());

/** Every typed mark in a file's rendered text, and every ` > ` a template writes between two values. */
function typedMarks(name: string, source: string): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, name.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    let marked = false;
    if (ts.isJsxText(node)) {
      const text = node.text.replaceAll('&gt;', '>').replaceAll('&lt;', '<');
      const isWhole = ts.isJsxElement(node.parent) && node.parent.children.length === 1;
      marked = !inCode(node) && (isMark(text) || (isWhole && isWholeMark(text)));
    } else if (ts.isStringLiteralLike(node)) marked = (isMark(node.text) || isWholeMark(node.text)) && isShown(node);
    else if (ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) marked = /^ > $/.test(node.text) || (isMark(node.text) && isShown(node));
    if (marked) found.push((node as ts.LiteralLikeNode).text.replaceAll('&gt;', '>').replaceAll('&lt;', '<').trim().replace(/\s+/g, ' '));
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

test('the samples type no terminal marks', () => {
  const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file));
  assert.ok(files.length > 10, 'found the samples');
  const typed = files.flatMap((file) => {
    const name = file.split(path.sep).join('/');
    return typedMarks(name, readFileSync(path.join(ROOT, file), 'utf8'))
      .filter((mark) => !ALLOWED[name]?.includes(mark))
      .map((mark) => `${name}: ${mark}`);
  });
  assert.deepEqual(typed, []);
});

test('the detector finds each mark, and passes code', () => {
  const marks = (code: string) => typedMarks('x.tsx', `const a = ${code};`).length > 0;
  for (const bad of [
    '<h2>[ Inbox ]</h2>', '<b>All [{n}]</b>', '<p>&gt; nothing yet</p>',
    '<button>X</button>', '<button>x</button>', '<a>&lt; Prev</a>',
    '<a>Next &gt;</a>', "<button>{'<'}</button>", "<i>{late ? '[LATE] ' : ''}</i>",
    '<b>{`[${n}]`}</b>', "<A items={[{ label: '[ Go ]' }]} />", '<A title="[ Go ]" />',
    '`${from} > ${to}`',
  ]) assert.ok(marks(bad), bad);
  for (const good of [
    '<p>J/K move · X select</p>', '<b>All {counts[0]}</b>', '<b>{w} x {h}</b>',
    '<b>under &lt; 5 ms</b>', '<code>rows[0]</code>', '<div className="[&>*]:p-1" />',
    '<input pattern="[0-9]+" />', '<a href="/docs/[slug]">Docs</a>', '<b onClick={() => go("[x]")} />',
    '<b onClick={() => { go("[x]"); }} />', "<b>{key === '[' ? 'Back' : 'On'}</b>",
  ]) assert.ok(!marks(good), good);
});
