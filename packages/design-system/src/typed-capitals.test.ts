import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Copy is written in sentence case and the component decides on capitals.
 *
 * `caps.test.ts` counts the `uppercase` class. This one reads the words a component can show: JSX
 * text, and a string that is an attribute, a property or a default. It also finds a value put
 * through `toUpperCase()` or `toLocaleUpperCase()`.
 *
 * A string that is compared, passed to a function or held in a plain constant may be a key or a tag
 * name (`tagName === 'TEXTAREA'`), so it is not read. Nor are words of one or two letters: `ON` and
 * `OK` look the same as `ID` and `UI`, and telling them apart would need a long list.
 */
const NAMES = new Set([
  // Initialisms and proper names, which are spelled this way in a sentence too.
  'API', 'CSS', 'FIPS', 'HSM', 'IBM', 'RSS', 'SDK', 'SLA', 'SLO', 'SLOC', 'ELOC', 'DIT', 'SSO', 'SVG', 'TLDR', 'UTC',
  // An incident or change number, an HTTP method, and SQL.
  'INC', 'CHG', 'GET', 'POST', 'SELECT',
]);

/** Words that stay, by file, with the reason. */
const ALLOWED: Record<string, readonly [words: readonly string[], why: string]> = {
  'saas/ObservabilityConsole.tsx': [['OBSERVE'], 'the wordmark'],
  // Beside lines #561 changes, so these go once it lands.
  'ColophonCard.tsx': [['DISTRIBUTED', 'ENGINEER', 'STAFF', 'SYSTEMS', 'TOOLING'], 'waits for #561'],
  'NoteBlock.tsx': [['IMPORTANT', 'NOTE', 'PRO', 'TIP', 'WARNING'], 'waits for #561'],
  'TickerTape.tsx': [['LATEST_DISPATCHES', 'TERMINAL'], 'waits for #561'],
  'experiments/DesignSandbox.tsx': [['MET', 'PASSED'], 'waits for #561'],
};

const ALLOWED_CALLS: Record<string, string> = {
  'MetadataGrid.tsx': 'stamp: a tag',
  'blog/author.ts': 'stamp: initials',
};

const ROOT = path.join(import.meta.dirname, 'components');
const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
  .map((file) => file.split(path.sep).join('/'));

const COMPARE = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken,
]);
const isCompared = (node: ts.Node) => ts.isBinaryExpression(node.parent) && COMPARE.has(node.parent.operatorToken.kind);

/** Whether a string's value goes into an attribute, a property, a default or an element. */
function isShown(node: ts.Node): boolean {
  const { parent } = node;
  if (ts.isJsxAttribute(parent) || ts.isJsxExpression(parent)) return true;
  if (ts.isPropertyAssignment(parent)) return parent.initializer === node && !/^(key|id)$/.test(parent.name.getText());
  if (ts.isBindingElement(parent)) return parent.initializer === node;
  if (ts.isConditionalExpression(parent)) return parent.condition !== node && isShown(parent);
  if (ts.isBinaryExpression(parent)) return !isCompared(node) && isShown(parent);
  const passes = ts.isTemplateSpan(parent) || ts.isTemplateExpression(parent) || ts.isArrayLiteralExpression(parent) || ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent);
  return passes && isShown(parent);
}

function read(name: string, text: string): { words: string[]; calls: number } {
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const words = new Set<string>();
  let calls = 0;
  const visit = (node: ts.Node) => {
    const isString = ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node);
    if (ts.isJsxText(node) || (isString && isShown(node))) {
      for (const word of node.text.match(/\b[A-Z][A-Z_]{2,}\b/g) ?? []) if (!NAMES.has(word)) words.add(word);
    }
    // `x.charAt(0).toUpperCase()` is how a word gets its one capital.
    if (
      ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^to(Locale)?UpperCase$/.test(node.expression.name.text)
      && !isCompared(node) && !/\.charAt\(0\)$/.test(node.expression.expression.getText())
    ) calls++;
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { words: [...words].sort(), calls };
}

describe('capitals typed into a component', () => {
  const found = files.map((file) => [file, read(file, readFileSync(path.join(ROOT, file), 'utf8'))] as const);

  it('are a name, code, or a wordmark', () => {
    const typed = found.flatMap(([file, { words }]) => words.filter((word) => !ALLOWED[file]?.[0].includes(word)).map((word) => `${file}: ${word}`));
    expect(typed, 'write it in sentence case, or add an initialism to NAMES').toEqual([]);
  });

  it('are not made with toUpperCase, except in a stamp', () => {
    const calling = found.filter(([file, { calls }]) => calls > 0 && !(file in ALLOWED_CALLS)).map(([file]) => file);
    expect(calling, 'show the word as it is written').toEqual([]);
  });

  it.each([
    '<b>SAVE</b>', '<Tag text="SAVE" />', "<b>{label ?? 'SAVE'}</b>", "<b>{on ? 'SAVE' : ''}</b>", '<b>{`SAVE ${n}`}</b>',
    "[{ header: 'STATUS' }]", "({ title = 'LATEST' }) => title", 'name.toUpperCase()', 'name.toLocaleUpperCase()',
  ])('finds %s', (code) => {
    const { words, calls } = read('x.tsx', `const a = ${code};`);
    expect(words.length + calls).toBe(1);
  });

  it.each([
    "tagName === 'TEXTAREA'", "<b>{key === 'ESC' ? 'Close' : 'Open'}</b>", "['INPUT', 'TEXTAREA'].includes(tagName)", "<b onClick={() => go('ESC')} />",
    "tagName.toUpperCase() === 'INPUT'", '<b>{name.charAt(0).toUpperCase()}</b>',
  ])('passes %s', (code) => {
    expect(read('x.tsx', `const a = ${code};`)).toEqual({ words: [], calls: 0 });
  });
});
