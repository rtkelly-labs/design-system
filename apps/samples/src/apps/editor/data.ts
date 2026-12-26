/**
 * The project the editor has open, and what the editor works out from it.
 *
 * The sources are fixtures. Everything else (problems, test results, changes,
 * symbols) is a function of the text, so an edit changes them and a render is
 * the same on the server, on hydration and in a screenshot.
 */

export type Sources = Readonly<Record<string, string>>;

export const PROJECT = 'pagination-kit';
export const BRANCH = 'page-totals';

const PAGINATE_BEFORE = `import { clamp } from './math';

export interface Page<T> {
  items: T[];
  cursor: number;
}

// Returns one page of items, never past the end.
export function paginate<T>(items: T[], cursor: number, size = 25): Page<T> {
  const start = clamp(cursor, 0, items.length);
  const slice = items.slice(start, start + size);
  if (slice.length === 0) {
    return { items: [], cursor: start };
  }
  return {
    items: slice,
    cursor: start + slice.length,
  };
}
`;

const PAGINATE = `import { clamp } from './math';

export interface Page<T> {
  items: T[];
  cursor: number;
  total: number;
}

// Returns one page of items, never past the end.
export function paginate<T>(items: T[], cursor: number, size = 25): Page<T> {
  const start = clamp(cursor, 0, items.length);
  const slice = items.slice(start, start + size);
  const total = items.lenght;
  if (slice.length === 0) {
    return { items: [], cursor: start, total };
  }
  return {
    items: slice,
    cursor: start + slice.length,
    total,
  };
}

export const FIRST_PAGE = 0;
`;

const PAGINATE_TEST = `import { expect, test } from 'vitest';
import { paginate } from './paginate';

const items = Array.from({ length: 120 }, (_, i) => i);

test('clamps the cursor into range', () => {
  expect(paginate(items, 500).cursor).toBe(120);
});

test('returns an empty page past the end', () => {
  expect(paginate(items, 120).items).toEqual([]);
});

test('counts every item', () => {
  expect(paginate(items, 0).total).toBe(120);
});
`;

const MATH = `// Small numeric helpers.
export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export const EPSILON = 0.000001;
`;

const CURSOR = `// A cursor as it travels in a URL.
export function encodeCursor(cursor: number): string {
  return cursor.toString(36);
}

export function decodeCursor(text: string): number {
  const cursor = parseInt(text, 36);
  return Number.isNaN(cursor) ? 0 : cursor;
}
`;

const INDEX = `export { paginate } from './paginate';
export type { Page } from './paginate';
export { decodeCursor, encodeCursor } from './cursor';
`;

const PACKAGE = `{
  "name": "pagination-kit",
  "version": "1.4.0",
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  }
}
`;

const README = `# pagination-kit

One page of a list at a time, and a cursor to ask for the next.

    const page = paginate(items, 0);
    const next = paginate(items, page.cursor);
`;

/** What the branch started from. A file that is not here is new. */
export const COMMITTED: Sources = {
  'src/paginate.ts': PAGINATE_BEFORE,
  'src/math.ts': MATH,
  'src/cursor.ts': CURSOR,
  'src/index.ts': "export { paginate } from './paginate';\nexport { decodeCursor, encodeCursor } from './cursor';\n",
  'package.json': PACKAGE,
  'README.md': README,
};

export const WORKING: Sources = {
  'src/paginate.ts': PAGINATE,
  'src/paginate.test.ts': PAGINATE_TEST,
  'src/index.ts': INDEX,
  'src/cursor.ts': CURSOR,
  'src/math.ts': MATH,
  'package.json': PACKAGE,
  'README.md': README,
};

export const PATHS = Object.keys(WORKING);
export const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** The lines of a file. The newline it ends with is not one more. */
export const linesOf = (source: string) => source.replace(/\n$/, '').split('\n');

/* ── syntax ──────────────────────────────────────────────────────────────── */

export type TokenKind = 'keyword' | 'string' | 'number' | 'comment' | 'function' | 'type' | 'punct' | 'plain';
export interface Token {
  text: string;
  kind: TokenKind;
}

const KEYWORDS = new Set([
  'import', 'from', 'export', 'interface', 'function', 'const', 'let', 'return', 'if', 'else', 'new', 'type',
]);
const TYPES = new Set(['number', 'string', 'boolean', 'T', 'Page']);
const TOKEN = /(\/\/.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$\d])/g;

/** A deliberately small tokenizer: enough grammar for the fixtures, no more. */
export function tokenize(line: string, path: string): Token[] {
  if (path.endsWith('.md')) return [{ text: line, kind: line.startsWith('#') ? 'type' : 'plain' }];
  return [...line.matchAll(TOKEN)].map((m) => {
    const [text, comment, string, number, word, space] = m;
    if (comment) return { text, kind: 'comment' };
    if (string) return { text, kind: 'string' };
    if (number) return { text, kind: 'number' };
    if (space) return { text, kind: 'plain' };
    if (!word) return { text, kind: 'punct' };
    if (KEYWORDS.has(text)) return { text, kind: 'keyword' };
    if (TYPES.has(text)) return { text, kind: 'type' };
    return { text, kind: /^(\(|<\w+>\()/.test(line.slice(m.index + text.length)) ? 'function' : 'plain' };
  });
}

/* ── the change ──────────────────────────────────────────────────────────── */

export interface DiffRow {
  sign: 'added' | 'removed' | 'same';
  text: string;
  /** The line in the file as it is now. A removed line has none. */
  line?: number;
}

/** The file as it is, with the lines it lost put back where they were. */
export function diff(before: string | undefined, after: string): DiffRow[] {
  // An empty file has no lines, though there is one to type on.
  const [a, b] = [before, after].map((text) => (text ? linesOf(text) : [])) as [string[], string[]];
  // Longest common subsequence, from the ends. The fixtures are tens of lines.
  const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      common[i]![j] = a[i] === b[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
    }
  }
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      rows.push({ sign: 'same', text: b[j]!, line: j + 1 });
      i += 1;
      j += 1;
    } else if (j >= b.length || (i < a.length && common[i + 1]![j]! >= common[i]![j + 1]!)) {
      rows.push({ sign: 'removed', text: a[i]! });
      i += 1;
    } else {
      rows.push({ sign: 'added', text: b[j]!, line: j + 1 });
      j += 1;
    }
  }
  return rows;
}

export function countChange(rows: readonly DiffRow[]) {
  return {
    added: rows.filter((row) => row.sign === 'added').length,
    removed: rows.filter((row) => row.sign === 'removed').length,
  };
}

/* ── the tests ───────────────────────────────────────────────────────────── */

export interface TestResult {
  name: string;
  passed: boolean;
}

/** What `vitest` would say of these sources. */
export function runTests(sources: Sources): TestResult[] {
  const code = sources['src/paginate.ts'] ?? '';
  return [
    { name: 'clamps the cursor into range', passed: code.includes('clamp(cursor, 0, items.length)') },
    { name: 'returns an empty page past the end', passed: code.includes('items: []') },
    { name: 'counts every item', passed: /total(: number)? = items\.length\b/.test(code) },
  ];
}

/* ── the terminal ────────────────────────────────────────────────────────── */

export const TEST_COMMAND = 'pnpm test';

/** What a command printed, in the colours the program would send, and how it ended. */
export interface Outcome {
  output: string;
  exitCode: number;
}

const sgr = (code: number, text: string) => `\u001b[${code}m${text}\u001b[0m`;
const RED = 31;
const GREEN = 32;
const CYAN = 36;
const DIM = 2;
const ON_RED = 41;

export function testOutcome(results: readonly TestResult[]): Outcome {
  const failed = results.filter((result) => !result.passed);
  const passed = results.length - failed.length;
  return {
    output: [
      ...results.map((result) => (result.passed ? `${sgr(GREEN, '✓')} ${result.name}` : sgr(RED, `✕ ${result.name}`))),
      '',
      ...failed.flatMap((result) => [
        `${sgr(ON_RED, ' FAIL ')} src/paginate.test.ts ${sgr(DIM, '>')} ${result.name}`,
        sgr(RED, 'AssertionError: expected undefined to be 120'),
        '',
      ]),
      `${sgr(DIM, 'Tests')}  ${failed.length > 0 ? `${sgr(RED, `${failed.length} failed`)} ${sgr(DIM, '|')} ` : ''}${sgr(GREEN, `${passed} passed`)} ${sgr(DIM, `(${results.length})`)}`,
    ].join('\n'),
    exitCode: failed.length > 0 ? 1 : 0,
  };
}

export const isTests = (command: string) => /^(?:pnpm (?:run )?test|vitest)(?: |$)/.test(command);

/** Everything the terminal knows but the tests, which the page runs, and `clear`. */
export function outcomeOf(command: string, sources: Sources): Outcome {
  if (/^(?:pnpm (?:run )?typecheck|tsc)(?: |$)/.test(command)) {
    const errors = notesOn('src/paginate.ts', sources, []).filter((note) => note.kind === 'error');
    return {
      output: errors.length === 0 ? '' : [
        ...errors.map((note) => `${sgr(CYAN, note.path)}:${note.line}:${(note.span?.from ?? 0) + 1} - ${sgr(RED, 'error')} ${sgr(DIM, 'TS2551:')} ${note.text}`),
        '',
        `Found ${errors.length} ${errors.length === 1 ? 'error' : 'errors'}.`,
      ].join('\n'),
      exitCode: errors.length === 0 ? 0 : 2,
    };
  }
  if (command === 'help') return { output: 'pnpm test        run the tests\npnpm typecheck   check the types\nclear            start again', exitCode: 0 };
  return { output: `sh: ${command.split(' ')[0]}: command not found. Try help.`, exitCode: 127 };
}

/* ── notes: whatever has something to say about a line ───────────────────── */

export interface NoteAction {
  label: string;
  /** Replace these characters of the file, … */
  replace?: { from: number; to: number; text: string };
  /** … or go to a line, … */
  goTo?: { path: string; line: number };
  /** … or put the note away. */
  dismiss?: true;
}

export interface Span {
  from: number;
  to: number;
}

export interface Note {
  id: string;
  path: string;
  line: number;
  /** The characters of the line it is about, to underline. */
  span?: Span;
  /** `error` breaks something, `warning` does not, `review` is a person's, `pass` is only good to know. */
  kind: 'error' | 'warning' | 'review' | 'pass';
  /** Who said it, when that was a person. */
  by?: string;
  text: string;
  action?: NoteAction;
}

const lineAt = (source: string, index: number) => source.slice(0, index).split('\n').length;
const columnAt = (source: string, index: number) => index - (source.lastIndexOf('\n', index - 1) + 1);
const spanAt = (source: string, index: number, length: number) => ({ from: columnAt(source, index), to: columnAt(source, index) + length });

/** Everything the type checker, the tests and a reviewer have to say about a file, by line. */
export function notesOn(path: string, sources: Sources, results: readonly TestResult[]): Note[] {
  const source = sources[path] ?? '';
  const notes: Note[] = [];
  if (path === 'src/paginate.ts') {
    for (const match of source.matchAll(/\blenght\b/g)) {
      notes.push({
        id: `typo-${match.index}`,
        path,
        line: lineAt(source, match.index),
        span: spanAt(source, match.index, match[0].length),
        kind: 'error',
        text: 'Property ‘lenght’ does not exist on type ‘T[]’',
        action: { label: 'Change to length', replace: { from: match.index, to: match.index + match[0].length, text: 'length' } },
      });
    }
    const empty = source.indexOf('items: [],');
    if (empty !== -1) {
      notes.push({
        id: 'review-1',
        path,
        line: lineAt(source, empty),
        kind: 'review',
        by: 'Marlow',
        text: 'An empty page keeps its cursor. Does the table expect that?',
        action: { label: 'Resolve', dismiss: true },
      });
    }
    const unused = /\n*export const (FIRST_PAGE) = 0;/.exec(source);
    if (unused) {
      const name = source.indexOf('FIRST_PAGE', unused.index);
      notes.push({
        id: 'unused',
        path,
        line: lineAt(source, name),
        span: spanAt(source, name, 'FIRST_PAGE'.length),
        kind: 'warning',
        text: '‘FIRST_PAGE’ is exported but never imported',
        action: { label: 'Delete the line', replace: { from: unused.index, to: unused.index + unused[0].length, text: '' } },
      });
    }
  }
  if (path === 'src/paginate.test.ts') {
    const culprit = (sources['src/paginate.ts'] ?? '').indexOf('lenght');
    for (const result of results) {
      const at = source.indexOf(`test('${result.name}'`);
      if (at === -1) continue;
      const line = lineAt(source, at);
      notes.push(result.passed
        ? { id: result.name, path, line, kind: 'pass', text: 'Passed' }
        : {
          id: result.name,
          path,
          line,
          kind: 'error',
          text: 'Expected 120, got undefined',
          ...(culprit !== -1 && {
            action: { label: 'Go to the cause', goTo: { path: 'src/paginate.ts', line: lineAt(sources['src/paginate.ts']!, culprit) } },
          }),
        });
    }
  }
  return notes.sort((a, b) => a.line - b.line);
}

/** The top-level declaration a line is in, for the path bar. */
export function symbolAt(source: string, line: number): string | undefined {
  const lines = linesOf(source);
  for (let i = Math.min(line, lines.length) - 1; i >= 0; i -= 1) {
    const text = lines[i]!;
    if (i !== line - 1 && /^\}/.test(text)) return undefined;
    const found = /^(?:export )?(?:function|interface|const) (\w+)|^test\('([^']+)'/.exec(text);
    if (found) return found[1] ?? found[2];
  }
  return undefined;
}

const LANGUAGES: Record<string, string> = { ts: 'TypeScript', json: 'JSON', md: 'Markdown' };
export const languageOf = (path: string) => LANGUAGES[path.slice(path.lastIndexOf('.') + 1)] ?? 'Plain text';

/* ── search ──────────────────────────────────────────────────────────────── */

export interface Found {
  id: string;
  path: string;
  line: number;
  /** What matched: the file's name, or the line. */
  text: string;
  kind: 'file' | 'line';
}

const MOST = 9;

/** Files by name first, then lines by what is in them. */
export function search(sources: Sources, query: string): Found[] {
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return [];
  const files = PATHS.filter((path) => path.toLowerCase().includes(wanted))
    .map((path): Found => ({ id: path, path, line: 1, text: path, kind: 'file' }));
  const lines = PATHS.flatMap((path) => linesOf(sources[path] ?? '').flatMap((text, i): Found[] => (
    text.toLowerCase().includes(wanted) ? [{ id: `${path}-${i + 1}`, path, line: i + 1, text: text.trim(), kind: 'line' }] : []
  )));
  return [...files, ...lines].slice(0, MOST);
}
