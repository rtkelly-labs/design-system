/**
 * Source code as data: excerpts of a file, what each piece of a line is, and what to point at.
 *
 * Line numbers count from 1, as an editor shows them. Columns count from 0 and stop before the
 * end, as `String.slice` and the language server protocol count them.
 */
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
