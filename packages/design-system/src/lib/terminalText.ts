/**
 * What a program printed, as lines to draw: how each one went, and the colours
 * the program asked for, as roles.
 *
 * Pure data and class names, no React. Two components are over it: `Terminal`
 * reads the output of a run, and `TerminalOutput` a transcript someone wrote,
 * where `$` and `#` mean something.
 */

/** What a line is. `output` is everything that says nothing about how it went. */
export type TerminalLineKind = 'command' | 'comment' | 'ok' | 'warning' | 'error' | 'output';

/** A run of a line's text in one style. `className` is empty where the line's own colour applies. */
export interface TerminalPiece {
  text: string;
  className: string;
}

export interface TerminalLine {
  kind: TerminalLineKind;
  pieces: TerminalPiece[];
  /** The program coloured it. Its own colours say how it went, so `kind` should add none. */
  coloured: boolean;
}

const ESC = '\u001b';
const BEL = '\u0007';

/** An SGR sequence (colour and weight), captured; or any other escape, which a transcript has no use for. */
const ESCAPES = new RegExp(
  `${ESC}\\[([\\d;:]*)m|${ESC}\\[[\\d;:?<=>]*[ -/]*[@-~]|${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)?|${ESC}[ -/]*[0-~]`,
  'g',
);

/** The eight ANSI colours, by what a program means by them: red is a failure, not a hue. */
const INK = [
  'text-content-muted',
  'text-intent-danger',
  'text-intent-success',
  'text-intent-warning',
  'text-accent-primary',
  'text-accent-tertiary',
  'text-accent-primary',
  'text-content-primary',
] as const;

const GROUND = [
  'bg-surface-raised text-content-primary',
  'bg-intent-danger text-content-inverse',
  'bg-intent-success text-content-inverse',
  'bg-status-ground-warning text-status-ink-warning',
  'bg-accent-primary text-content-inverse',
  'bg-accent-tertiary text-content-inverse',
  'bg-accent-primary text-content-inverse',
  'bg-content-primary text-surface-base',
] as const;

interface Style {
  ink?: number;
  ground?: number;
  bold?: boolean;
  dim?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  inverse?: boolean;
}

/** One SGR sequence applied to the style before it. Colours past the sixteen have no role, so they are left out. */
function restyle(before: Style, sequence: string): Style {
  let style = { ...before };
  const codes = sequence.split(';');
  for (let i = 0; i < codes.length; i += 1) {
    // What follows a colon belongs to its code: `4:3` is a wavy underline, not an underline and italics.
    const [code = 0, ...parts] = codes[i]!.split(':').map(Number);
    if (code === 0) style = {};
    else if (code === 1) style.bold = true;
    else if (code === 2) style.dim = true;
    else if (code === 3) style.italic = true;
    else if (code === 4) style.underline = parts[0] !== 0;
    else if (code === 7) style.inverse = true;
    else if (code === 9) style.strike = true;
    else if (code === 22) style = { ...style, bold: false, dim: false };
    else if (code === 23) style.italic = false;
    else if (code === 24) style.underline = false;
    else if (code === 27) style.inverse = false;
    else if (code === 29) style.strike = false;
    else if (code >= 30 && code <= 37) style.ink = code - 30;
    else if (code >= 90 && code <= 97) style.ink = code - 90;
    else if (code >= 40 && code <= 47) style.ground = code - 40;
    else if (code >= 100 && code <= 107) style.ground = code - 100;
    else if (code === 39) style.ink = undefined;
    else if (code === 49) style.ground = undefined;
    else if (code === 38 || code === 48 || code === 58) {
      // `5;n` is a palette entry, of which the first sixteen are the colours above; `2;r;g;b` is a colour outright.
      const colour = parts.length > 0 ? parts : codes.slice(i + 1, i + 3).map(Number);
      const palette = colour[0] === 5;
      const entry = palette ? colour[1] : undefined;
      const slot = entry !== undefined && entry < 16 ? entry % 8 : undefined;
      if (code === 38) style.ink = slot;
      else if (code === 48) style.ground = slot;
      // 58 colours the underline alone, which has no role.
      if (parts.length === 0) i += palette ? 2 : 4;
    }
  }
  return style;
}

function colourOf(style: Style): string | undefined {
  // Reversed text is the ink made a ground. White on black reversed is the default pair reversed.
  const ground = style.ground ?? (style.inverse ? (style.ink ?? 7) : undefined);
  return ground !== undefined ? GROUND[ground] : style.ink !== undefined ? INK[style.ink] : style.dim ? 'text-content-muted' : undefined;
}

function classesOf(style: Style): string {
  return [
    colourOf(style),
    style.bold && 'type-strong',
    style.italic && 'italic',
    style.underline && 'underline',
    style.strike && 'line-through',
  ].filter(Boolean).join(' ');
}

const OK = /^\s*(?:[✓✔√]|PASS\b)/;
const WARNING = /^\s*(?:⚠|(?:WARN(?:ING)?|[Ww]arn(?:ing)?)\b\s*[:[!]|WARN\b)|:\s*warning\b|^\s*\d+:\d+\s+warning\b/;
const ERROR = new RegExp([
  // A failure's sign, first on the line. A pattern, like OK's: these are matched, and `✖` and `✘` are in no shipped face.
  /^\s*[✕✗✘✖×]/.source,
  // … or its word, …
  '^\\s*(?:FAIL(?:ED|URE)?\\b|ERR!|(?:npm )?ERR(?:OR)?\\b|(?:error|fatal)\\b(?:\\s*[:[]|\\s+[A-Z]+\\d))',
  // … a thrown error's name, …
  '^\\s*(?:Uncaught )?[A-Z]\\w*Error\\b\\s*[:[]',
  // … or where a compiler or a linter puts it.
  ':\\s*(?:fatal )?error\\b',
  '^\\s*\\d+:\\d+\\s+error\\b',
  // A count of failures, when there are any.
  '\\b[1-9]\\d* (?:failed|failing|errors?)\\b',
].join('|'));

function kindOf(text: string): TerminalLineKind {
  if (OK.test(text)) return 'ok';
  if (ERROR.test(text)) return 'error';
  if (WARNING.test(text)) return 'warning';
  return 'output';
}

/** The colour of a line that brought none of its own. */
export const TERMINAL_LINE_INK: Record<TerminalLineKind, string> = {
  command: 'type-strong text-content-primary',
  comment: 'text-content-muted',
  ok: 'text-content-secondary',
  warning: 'text-intent-warning',
  error: 'text-intent-danger',
  output: 'text-content-secondary',
};

/** A line's own way of saying how it went, for a program that sent no colours. */
function signed(pieces: readonly TerminalPiece[], text: string, kind: TerminalLineKind): TerminalPiece[] {
  // Only the sign: a screen of passing tests is not news, and the one that failed is.
  const sign = (kind === 'ok' && OK.exec(text)?.[0].length) || 0;
  let at = 0;
  return pieces.flatMap((piece) => {
    const cut = Math.max(sign - at, 0);
    at += piece.text.length;
    return [
      { text: piece.text.slice(0, cut), className: `${piece.className} text-intent-success`.trim() },
      { text: piece.text.slice(cut), className: piece.className },
    ].filter((part) => part.text !== '');
  });
}

/**
 * Reads what a program printed.
 *
 * - ANSI colours are kept, as roles. Such a line is drawn as the program asked, and `kind` still says how it went.
 * - Everything else is read for its first sign or word: `✓`, `✕`, `FAIL`, `error:`, `warning:`.
 * - Of a line redrawn with a carriage return, a progress bar, only the last drawing is kept.
 */
export function readOutput(source: string): TerminalLine[] {
  const rows = source.replace(/\r+\n/g, '\n').split('\n').map((row) => row.replace(/\r+$/, ''));
  const plain = (row: string) => row.replace(ESCAPES, '');
  // A colour lasts until it is changed, over the ends of lines too, and over the blank ones dropped here.
  let style: Style = {};
  while (rows.length > 0 && plain(rows[0]!).trim() === '') {
    for (const [, codes] of rows.shift()!.matchAll(ESCAPES)) if (codes !== undefined) style = restyle(style, codes);
  }
  while (rows.length > 0 && plain(rows[rows.length - 1]!).trim() === '') rows.pop();

  return rows.map((row) => {
    let coloured = false;
    let pieces: TerminalPiece[] = [];
    let from = 0;
    const take = (text: string) => {
      const redrawn = text.lastIndexOf('\r');
      if (redrawn !== -1) {
        pieces = [];
        coloured = false;
      }
      const kept = text.slice(redrawn + 1);
      if (kept === '') return;
      pieces.push({ text: kept, className: classesOf(style) });
      coloured ||= colourOf(style) !== undefined;
    };
    for (const match of row.matchAll(ESCAPES)) {
      take(row.slice(from, match.index));
      from = match.index + match[0].length;
      if (match[1] !== undefined) style = restyle(style, match[1]);
    }
    take(row.slice(from));

    const text = textOfLine({ pieces }).replace(/\s+$/, '');
    const kind = kindOf(text);
    return { kind, pieces: coloured ? pieces : signed(pieces, text, kind), coloured };
  });
}

/** A line's text, without its colours. */
export const textOfLine = (line: Pick<TerminalLine, 'pieces'>) => line.pieces.map((piece) => piece.text).join('');

/** Reads a transcript: output in which a line that starts with `prompt` is a command, and one that starts with `#` a comment. */
export function readTranscript(source: string, prompt = '$'): TerminalLine[] {
  return readOutput(source).map((line) => {
    const text = textOfLine(line);
    if (text === prompt || text.startsWith(`${prompt} `)) {
      return { kind: 'command', pieces: [{ text: text.slice(prompt.length).trim(), className: '' }], coloured: false };
    }
    if (!line.coloured && text.startsWith('#')) return { kind: 'comment', pieces: [{ text, className: '' }], coloured: false };
    return line;
  });
}
