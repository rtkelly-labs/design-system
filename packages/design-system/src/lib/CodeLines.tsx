import { Fragment, type ReactNode } from 'react';
import { codeLines, codePieces, type CodeColumns, type CodeExcerpt } from './code';
import { cn } from './recipe';
import type { Syntax } from './theme';

/** `selected` is what the reader asked for. `finding` is something wrong. */
export type CodeMarkTone = 'selected' | 'finding';

interface CodeMarkPlace {
  /** The line it starts on. */
  line: number;
  /** The last line it covers. Default: the same line. */
  to?: number;
  /** The part of that one line it is about. Without it, the whole line. */
  columns?: CodeColumns;
}

/** A finding has to have a note, because a colour alone does not say what is wrong. */
export type CodeMark = CodeMarkPlace & (
  | { tone?: 'selected'; /** Said under the last line it covers. */ note?: ReactNode }
  | { tone: 'finding'; /** What is wrong, said under the last line it covers. */ note: ReactNode }
);

const ROLE: Record<Syntax, string> = {
  keyword: 'text-syntax-keyword',
  string: 'text-syntax-string',
  constant: 'text-syntax-constant',
  function: 'text-syntax-function',
  type: 'text-syntax-type',
  comment: 'text-syntax-comment',
  punctuation: 'text-syntax-punctuation',
};
const BAR: Record<CodeMarkTone, string> = { selected: 'border-l-accent-primary', finding: 'border-l-intent-danger' };
const PICK: Record<CodeMarkTone, string> = {
  selected: 'font-bold text-accent-primary underline decoration-2 underline-offset-4',
  finding: 'font-bold text-intent-danger underline decoration-2 underline-offset-4',
};

/** The path of a file, its folders quieter than its name. */
export function CodePath({ path }: { path: string }) {
  const cut = path.lastIndexOf('/');
  return (
    <span className="min-w-0 wrap-anywhere">
      {cut >= 0 ? <span className="font-normal text-content-muted">{path.slice(0, cut + 1)}</span> : null}
      {path.slice(cut + 1)}
    </span>
  );
}

export interface CodeLinesProps {
  label: string;
  excerpts: readonly CodeExcerpt[];
  marks?: readonly CodeMark[];
  wrap?: boolean;
  /** Every line is there because it was picked, so the gaps between them and the bar beside each are left out. */
  picksOnly?: boolean;
}

/** Numbered lines of one file, in a region that scrolls sideways. `CodeView` and `ReferenceList` draw it. */
export function CodeLines({ label, excerpts, marks = [], wrap = false, picksOnly = false }: CodeLinesProps) {
  const shown = excerpts.map(codeLines).filter((lines) => lines.length > 0);
  return (
    // It takes focus so that the keyboard can scroll a long line into view.
    <div role="region" aria-label={label} tabIndex={0} className="@container overflow-x-auto bg-code-ground">
      <table className="w-full border-collapse type-code [word-spacing:0]">
        <caption className="sr-only">{label}</caption>
        {shown.map((lines, index) => {
          const before = shown[index - 1]?.at(-1)?.number;
          const first = lines[0]!.number;
          return (
            <tbody key={`${first}-${index}`}>
              {!picksOnly && before !== undefined && first !== before + 1 ? (
                <tr data-part="gap">
                  <td className="border-y border-r border-edge-subtle bg-surface-raised px-2.5 text-right text-content-muted"><span aria-hidden="true">…</span></td>
                  <td className="border-y border-edge-subtle bg-surface-raised px-2.5 font-sans text-content-muted">
                    {first > before + 1 ? `${first - before - 1} ${first - before === 2 ? 'line' : 'lines'} not shown` : null}
                  </td>
                </tr>
              ) : null}
              {lines.map((line) => {
                const on = marks.filter((mark) => line.number >= mark.line && line.number <= Math.max(mark.line, mark.to ?? mark.line));
                const tone = on.some((mark) => mark.tone === 'finding') ? 'finding' : on.length && !picksOnly ? 'selected' : null;
                // Where two cover the same text the first one is drawn, so a finding goes before a selection.
                const picked = on.filter((mark) => mark.columns && line.number === mark.line)
                  .sort((a, b) => Number(b.tone === 'finding') - Number(a.tone === 'finding'));
                const notes = on.filter((mark) => mark.note != null && line.number === Math.max(mark.line, mark.to ?? mark.line));
                const ground = tone && 'bg-surface-sunken';
                return (
                  <Fragment key={line.number}>
                    <tr data-line={line.number} data-tone={tone ?? undefined}>
                      <td className={cn('w-px select-none whitespace-nowrap border-l-3 border-r border-l-transparent border-r-edge-subtle px-2.5 text-right align-top tabular-nums text-content-muted', ground, tone && BAR[tone])}>
                        {tone ? <span className="sr-only">{tone === 'finding' ? 'finding on ' : 'selected '}</span> : null}
                        <span className="sr-only">line </span>
                        {line.number}
                      </td>
                      <td className={cn('px-2.5 align-top text-content-primary', wrap ? 'whitespace-pre-wrap wrap-anywhere' : 'whitespace-pre', ground)}>
                        {line.text === '' ? ' ' : codePieces(line, picked.map((mark) => mark.columns!)).map((piece, at) => {
                          const pick = piece.pick === undefined ? undefined : picked[piece.pick]!;
                          if (pick) return <mark key={at} className={cn('bg-transparent', PICK[pick.tone ?? 'selected'])}>{piece.text}</mark>;
                          return piece.role ? <span key={at} className={ROLE[piece.role]}>{piece.text}</span> : piece.text;
                        })}
                      </td>
                    </tr>
                    {notes.map((mark, at) => (
                      <tr key={`note-${at}`} data-part="note" data-tone={mark.tone ?? 'selected'}>
                        <td colSpan={2} className={cn('border-l-3 bg-surface-sunken p-0', BAR[mark.tone ?? 'selected'])}>
                          {/* Held at the left edge, so a note can be read while the long lines beside it scroll. */}
                          <div className={cn('sticky left-0 w-[calc(100cqw-3px)] whitespace-normal px-2.5 py-1.5 type-note', mark.tone === 'finding' ? 'text-intent-danger' : 'text-content-secondary')}>{mark.note}</div>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
