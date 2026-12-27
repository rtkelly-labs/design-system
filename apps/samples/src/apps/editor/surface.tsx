'use client';

import { memo, useMemo } from 'react';
import type { ReactNode, RefObject } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { diff, linesOf, tokenize } from './data';
import type { DiffRow, Note, NoteAction, TokenKind } from './data';

/**
 * Syntax by role, the same roles the code blocks use. An added line is green
 * like a string, but it has a sign and a ground to say so.
 */
const SYNTAX: Record<TokenKind, string> = {
  keyword: 'text-syntax-keyword',
  string: 'text-syntax-string',
  number: 'text-syntax-constant',
  comment: 'text-syntax-comment italic',
  function: 'text-syntax-function',
  type: 'text-syntax-type',
  punct: 'text-syntax-punctuation',
  plain: 'text-content-primary',
};

const WAVE = {
  error: 'underline decoration-intent-danger decoration-wavy decoration-from-font underline-offset-4',
  warning: 'underline decoration-intent-warning decoration-wavy decoration-from-font underline-offset-4',
};

/** A line's text in pieces, cut where the syntax changes, and where a search match or an underlined problem starts or ends. */
function Pieces({ text, path, find, note }: { text: string; path: string; find: string; note: Note | undefined }) {
  const lower = text.toLowerCase();
  const wave = note?.kind === 'error' || note?.kind === 'warning' ? WAVE[note.kind] : undefined;
  const isWaved = (at: number) => wave !== undefined && note?.span !== undefined && at >= note.span.from && at < note.span.to;
  const matched = new Set<number>();
  for (let at = find ? lower.indexOf(find) : -1; at !== -1; at = lower.indexOf(find, at + find.length)) {
    for (let i = at; i < at + find.length; i += 1) matched.add(i);
  }
  const out: ReactNode[] = [];
  let start = 0;
  for (const token of tokenize(text, path)) {
    let from = 0;
    while (from < token.text.length) {
      const match = matched.has(start + from);
      let to = from + 1;
      const waved = isWaved(start + from);
      while (to < token.text.length && matched.has(start + to) === match && isWaved(start + to) === waved) to += 1;
      out.push(
        <span key={start + from} className={cn(SYNTAX[token.kind], match && 'bg-content-primary text-surface-base', waved && wave)}>
          {token.text.slice(from, to)}
        </span>,
      );
      from = to;
    }
    start += token.text.length;
  }
  return out;
}

const MARK: Record<Note['kind'], { sign: string; ink: string }> = {
  error: { sign: '✕', ink: 'text-intent-danger' },
  warning: { sign: '!', ink: 'text-intent-warning' },
  review: { sign: '“', ink: 'text-accent-tertiary' },
  pass: { sign: '✓', ink: 'text-intent-success' },
};

/** The sign for a kind of note, the same in the gutter, the panel and the status bar. */
export function NoteMark({ kind, className }: { kind: Note['kind']; className?: string }) {
  const { sign, ink } = MARK[kind];
  return <span aria-hidden="true" className={cn('inline-block w-4 shrink-0 text-center font-sans font-bold', ink, className)}>{sign}</span>;
}

export interface SurfaceProps {
  path: string;
  source: string;
  before: string | undefined;
  /** `changes` puts removed lines back in their places, to read. `code` is to write in. */
  view: 'code' | 'changes';
  wrap: boolean;
  /** Mark every match of this. */
  find: string;
  caretLine: number;
  /** Marked in the gutter, underlined, and said at the end of their line. */
  notes: readonly Note[];
  onAction: (note: Note, action: NoteAction) => void;
  input: RefObject<HTMLTextAreaElement | null>;
  onChange: (source: string) => void;
  onCaret: (line: number, column: number) => void;
}

interface RowProps extends DiffRow, Pick<SurfaceProps, 'path' | 'wrap' | 'find'> {
  /** The classes the text area shares. */
  type: string;
  writing: boolean;
  /** Mark an added line in the gutter while writing. */
  marked: boolean;
  current: boolean;
  note: Note | undefined;
  onAction: SurfaceProps['onAction'] | undefined;
}

/** A line. Kept while nothing about it changes, so a key redraws the line it is typed on and not the file. */
const Row = memo(function Row({ sign, text, line, path, type, writing, marked, wrap, find, current, note, onAction }: RowProps) {
  const indent = Math.floor((/^ */.exec(text)?.[0].length ?? 0) / 2);
  return (
    <div
      data-line={line}
      className={cn(
        'flex',
        type,
        // The sheet is the lightest surface on paper, so the line you are on is the page's own colour.
        current && 'bg-surface-base high-contrast:outline-2 high-contrast:-outline-offset-2 high-contrast:outline-edge-strong',
        !writing && sign === 'added' && 'bg-delta-ground-added',
        !writing && sign === 'removed' && 'bg-delta-ground-removed',
      )}
    >
      <span
        className={cn(
          'sticky left-0 z-raised flex w-18 shrink-0 justify-end bg-code-ground pr-4 text-content-muted tabular-nums select-none',
          current && 'bg-surface-base text-content-primary',
        )}
      >
        <span
          className={cn(
            'absolute inset-y-0 left-0 w-6 text-center font-bold',
            sign === 'removed' && 'text-delta-removed',
            sign === 'added' && 'text-delta-added',
            writing && marked && sign === 'added' && 'w-1.5 bg-delta-added',
          )}
        >
          {!writing && sign !== 'same' && (sign === 'added' ? '+' : '−')}
        </span>
        {note && <NoteMark kind={note.kind} className="absolute left-2.5" />}
        <span>{line}</span>
      </span>
      <code className={cn('relative block min-w-0 font-[inherit]', !wrap && 'shrink-0')}>
        {Array.from({ length: indent }, (_, level) => (
          <span key={level} className="absolute inset-y-0 border-l border-edge-subtle print:hidden" style={{ left: `${level * 2}ch` }} />
        ))}
        {!writing && sign !== 'same' && <span className="sr-only">{sign}: </span>}
        {text === '' ? '\u200b' : <Pieces text={text} path={path} find={find} note={note} />}
      </code>
      {/* What is wrong, where the line ends. It takes only the room that is left, so it never makes the page
          scroll. The keyboard has the same words and the same fix in the panel. */}
      {!wrap && note && note.kind !== 'pass' && (
        <span className="z-raised ml-6 flex w-0 min-w-0 flex-1 items-baseline gap-3 overflow-hidden pr-4 font-sans [word-spacing:var(--ds-word-text)] text-sm leading-6 max-sm:hidden print:hidden">
          {/* A program's words are output, and quote code. A person's are not. */}
          <span className={cn('truncate', !note.by && 'font-mono', note.kind === 'error' ? 'text-intent-danger' : 'text-content-muted')}>
            {note.by && <span className="font-semibold text-content-secondary">{note.by}: </span>}
            {note.text}
          </span>
          {note.action && (
            <button
              type="button"
              tabIndex={-1}
              // The code keeps the caret.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onAction?.(note, note.action!)}
              className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-accent-primary underline underline-offset-4 hover:text-content-primary"
            >
              {note.action.label}
            </button>
          )}
        </span>
      )}
    </div>
  );
});

/**
 * The code, and the place to type it: one text area laid exactly over its own
 * coloured text. The text area has the caret, the selection, undo and the name
 * a screen reader hears; what is under it only draws. The two agree because
 * they share a face, a size, a line height and a way of wrapping.
 */
export function Surface({
  path, source, before, view, wrap, find, caretLine, notes, input, onChange, onCaret, onAction,
}: SurfaceProps) {
  const rows = useMemo<DiffRow[]>(() => diff(before, source), [before, source]);
  const writing = view === 'code';
  // A new file is all added, and marking every line would mark nothing.
  const marked = before !== undefined;
  const type = cn(
    'font-mono text-sm leading-6 pointer-coarse:text-base pointer-coarse:leading-6 [tab-size:2]',
    wrap ? 'wrap-anywhere whitespace-pre-wrap' : 'whitespace-pre',
  );
  // An empty last line is there to type on, though it is not one of the file's.
  const last = source === '' ? 1 : source.endsWith('\n') ? linesOf(source).length + 1 : 0;
  const shown = writing ? rows.filter((row) => row.sign !== 'removed') : rows;
  return (
    // The text face's wider space is off out here, since a textarea takes its word spacing from round it, whatever its class.
    <div className={cn('relative flex-1 py-2 [word-spacing:0] print:py-0', wrap && 'min-w-0')}>
      <div aria-hidden={writing || undefined}>
        {[...shown, ...(writing && last > 0 ? [{ sign: 'same', text: '', line: last } satisfies DiffRow] : [])].map((row, i) => {
          const note = notes.find((one) => one.line === row.line);
          return (
            <Row
              key={i}
              {...row}
              path={path}
              type={type}
              writing={writing}
              marked={marked}
              wrap={wrap}
              find={find}
              current={writing && row.line === caretLine}
              note={writing ? note : undefined}
              // Only where it is used: it is new each time, and would redraw every line.
              onAction={note?.action && onAction}
            />
          );
        })}
      </div>
      {writing && (
        <textarea
          ref={input}
          aria-label={path}
          value={source}
          wrap={wrap ? 'soft' : 'off'}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
          onSelect={(event) => {
            const { value, selectionStart } = event.currentTarget;
            const above = value.slice(0, selectionStart).split('\n');
            onCaret(above.length, above.at(-1)!.length + 1);
          }}
          aria-keyshortcuts="Control+. Meta+."
          onKeyDown={(event) => {
            if (!(event.ctrlKey || event.metaKey) || event.key !== '.') return;
            const note = notes.find((one) => one.line === caretLine && one.action);
            if (!note) return;
            event.preventDefault();
            onAction(note, note.action!);
          }}
          className={cn(
            type,
            'absolute inset-y-0 right-0 left-18 m-0 block resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 py-2 text-transparent '
            + 'caret-accent-primary outline-none! selection:bg-accent-primary selection:text-content-inverse print:hidden',
          )}
        />
      )}
    </div>
  );
}
