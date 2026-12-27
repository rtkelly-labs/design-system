import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Copy is written in sentence case and the component decides on capitals.
 *
 * `caps.test.ts` counts the `uppercase` class. This one reads the words: a text
 * node or a string typed in capitals, and a value put through `toUpperCase()`.
 */
const NAMES = new Set([
  // Initialisms and proper names, which are spelled this way in a sentence too.
  'API', 'CSS', 'FIPS', 'HSM', 'IBM', 'RSS', 'SDK', 'SLA', 'SLO', 'SLOC', 'ELOC', 'DIT', 'SSO', 'SVG', 'TLDR', 'UTC',
  // An incident or change number, an HTTP method, and SQL.
  'INC', 'CHG', 'GET', 'POST', 'SELECT',
]);

/** Words that stay, by file, with the reason. */
const ALLOWED: Record<string, readonly [words: readonly string[], why: string]> = {
  'saas/SaasLandingPage.tsx': [['APPLIED'], 'terminal output'],
  'saas/ObservabilityConsole.tsx': [['OBSERVE'], 'the wordmark'],
  'docs/figures/DrawingSheet.tsx': [['ABCDEFGHJKLMNPQRSTUVWXYZ'], 'zone letters'],
  'review/samples.ts': [['PATH', 'RELATIVE'], 'code'],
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

function read(file: string): { words: string[]; calls: number } {
  const source = ts.createSourceFile(file, readFileSync(path.join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const words = new Set<string>();
  let calls = 0;
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) || ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      for (const word of node.text.match(/\b[A-Z][A-Z_]{2,}\b/g) ?? []) if (!NAMES.has(word)) words.add(word);
    }
    // `x.charAt(0).toUpperCase()` is how a word gets its one capital.
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'toUpperCase' && !/\.charAt\(0\)$/.test(node.expression.getText())) calls++;
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { words: [...words].sort(), calls };
}

describe('capitals typed into a component', () => {
  const found = files.map((file) => [file, read(file)] as const);

  it('are a name, code, or a wordmark', () => {
    const typed = found.flatMap(([file, { words }]) => words.filter((word) => !ALLOWED[file]?.[0].includes(word)).map((word) => `${file}: ${word}`));
    expect(typed, 'write it in sentence case, or add an initialism to NAMES').toEqual([]);
  });

  it('are not made with toUpperCase, except in a stamp', () => {
    const calling = found.filter(([file, { calls }]) => calls > 0 && !(file in ALLOWED_CALLS)).map(([file]) => file);
    expect(calling, 'show the word as it is written').toEqual([]);
  });
});
