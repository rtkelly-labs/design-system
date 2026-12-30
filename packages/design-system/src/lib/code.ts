/**
 * Source code as data: excerpts of a file, what each piece of a line is, and what to point at.
 *
 * Line numbers count from 1, as an editor shows them. Columns count from 0 and stop before the
 * end, as `String.slice` and the language server protocol count them.
 */
import type { ReactNode } from 'react';
import type { Syntax } from './theme';

/** One piece of a line, from a highlighter. */
export interface CodeToken {
  text: string;
  /** What it is. Without one it is plain text. */
  role?: Syntax;
}

/** Some consecutive lines of a file. */
export interface CodeExcerpt {
  /** The number of its first line. */
  from: number;
  /** The lines, as they are in the file. */
  text: string;
  /** The same lines as a highlighter cut them up, one list for each. A line whose pieces do not add up to its text is drawn plain. */
  tokens?: readonly (readonly CodeToken[])[];
}

/** From one column to just before another. */
export type CodeColumns = readonly [start: number, end: number];

export interface CodeLine {
  number: number;
  text: string;
  tokens?: readonly CodeToken[];
}

/** One run of a line that is drawn the same way throughout. */
export interface CodePiece {
  text: string;
  role?: Syntax;
  /** The index in `picks` of the columns it is inside. */
  pick?: number;
}

/** An excerpt's lines, numbered. A line break at the very end does not add an empty line. */
export function codeLines({ from, text, tokens }: CodeExcerpt): CodeLine[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  return lines.map((line, index) => {
    const pieces = tokens?.[index];
    const whole = pieces?.map((piece) => piece.text).join('') === line;
    return { number: from + index, text: line, ...(whole ? { tokens: pieces } : {}) };
  });
}

/**
 * A line cut where its highlighting changes and where a picked-out range starts or ends. The pieces
 * always add up to the line. Where two picks overlap, the first in the list has the overlap.
 */
export function codePieces({ text, tokens }: Pick<CodeLine, 'text' | 'tokens'>, picks: readonly CodeColumns[] = []): CodePiece[] {
  const cuts = new Set([0, text.length]);
  const spans: { start: number; end: number; role?: Syntax }[] = [];
  let at = 0;
  for (const token of tokens ?? [{ text }]) {
    spans.push({ start: at, end: at + token.text.length, role: token.role });
    at += token.text.length;
    cuts.add(Math.min(at, text.length));
  }
  for (const [start, end] of picks) {
    if (end <= start) continue;
    cuts.add(Math.max(0, Math.min(start, text.length))).add(Math.max(0, Math.min(end, text.length)));
  }
  const edges = [...cuts].sort((a, b) => a - b);
  const pieces: CodePiece[] = [];
  for (let i = 0; i < edges.length - 1; i += 1) {
    const start = edges[i]!;
    const end = edges[i + 1]!;
    const role = spans.find((span) => start >= span.start && start < span.end)?.role;
    const pick = picks.findIndex(([from, to]) => start >= from && start < to);
    const last = pieces.at(-1);
    if (last && last.role === role && (last.pick ?? -1) === pick) last.text += text.slice(start, end);
    else pieces.push({ text: text.slice(start, end), ...(role ? { role } : {}), ...(pick >= 0 ? { pick } : {}) });
  }
  return pieces;
}

/** `selected` is what the reader asked for. `finding` is something wrong. `plain` draws nothing of its own, for a mark with a `render`. */
export type CodeMarkTone = 'selected' | 'finding' | 'plain';

interface CodeMarkPlace {
  /** The line it starts on. */
  line: number;
  /** The last line it covers. Default: the same line. */
  to?: number;
  /** The part of that one line it is about. Without it, the whole line. */
  columns?: CodeColumns;
  /** Draws that part of the line, or without `columns` each line it covers, such as a `SymbolPopover` of it. Called once for each piece where highlighting cuts it. */
  render?: (text: string) => ReactNode;
}

/** A finding has to have a note, because a colour alone does not say what is wrong. */
export type CodeMark = CodeMarkPlace & (
  | { tone?: 'selected' | 'plain'; /** Said under the last line it covers. */ note?: ReactNode }
  | { tone: 'finding'; /** What is wrong, said under the last line it covers. */ note: ReactNode }
);

/** One place a name is used. */
export interface CodeReference {
  path: string;
  line: number;
  /** The line's text. The space at its start is left out when it is shown in a list. */
  text: string;
  /** The line as a highlighter cut it up. */
  tokens?: readonly CodeToken[];
  /** Where the name is in the line. */
  columns?: CodeColumns;
}

/** The references in one file. */
export interface CodeReferenceGroup {
  path: string;
  /** How many references there are, which is more than the lines when one line has two. */
  count: number;
  /** One line each, first to last, without the space at its start. */
  lines: { number: number; text: string; tokens?: readonly CodeToken[]; columns: CodeColumns[] }[];
}

/** References by file, the files in the order they first appear. */
export function groupReferences(references: readonly CodeReference[]): CodeReferenceGroup[] {
  const files = new Map<string, Map<number, CodeReference[]>>();
  for (const reference of references) {
    const lines = files.get(reference.path) ?? new Map<number, CodeReference[]>();
    files.set(reference.path, lines);
    lines.set(reference.line, [...(lines.get(reference.line) ?? []), reference]);
  }
  return [...files].map(([path, byLine]) => ({
    path,
    count: [...byLine.values()].reduce((sum, on) => sum + on.length, 0),
    lines: [...byLine].sort(([a], [b]) => a - b).map(([number, on]) => {
      const { text, tokens } = on.find((reference) => reference.tokens) ?? on[0]!;
      const indent = text.length - text.trimStart().length;
      return {
        number,
        text: text.slice(indent),
        ...(tokens ? { tokens: withoutStart(tokens, indent) } : {}),
        columns: on.flatMap(({ columns }) => (columns ? [[columns[0] - indent, columns[1] - indent] as const] : [])).sort((a, b) => a[0] - b[0]),
      };
    }),
  }));
}

function withoutStart(tokens: readonly CodeToken[], length: number): CodeToken[] {
  let left = length;
  return tokens.flatMap((token) => {
    const cut = Math.min(left, token.text.length);
    left -= cut;
    return cut === token.text.length ? [] : [cut ? { ...token, text: token.text.slice(cut) } : token];
  });
}

/** A thing that code gives a name to: a class, a function, a type. */
export interface CodeSymbol {
  name: string;
  /** What kind of thing it is, in the words of its language, such as `class` or `method`. */
  kind: string;
  /** What it is inside: a namespace, a module or a class. */
  container?: string;
  /** How it is declared, on one line or several. */
  signature?: string;
  /** What it is for, from its documentation. */
  summary?: string;
  /** The file that declares it. */
  path?: string;
  /** The line of that file. */
  line?: number;
  /** Where the declaration is, such as its line on GitHub. */
  href?: string;
  /** How much uses it. */
  uses?: { count: number; files?: number };
}
