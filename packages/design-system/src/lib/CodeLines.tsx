import { Fragment } from 'react';
import { codeLines, codePieces, type CodeExcerpt, type CodeMark, type CodeMarkTone, type CodeToken } from './code';
import { codeLines as codeLinesMessages } from '../messages/en/review';
import { withLabels, type Labels } from '../messages/messages';
import { cn } from './recipe';
import type { Syntax } from './theme';

const ROLE: Record<Syntax, string> = {
  keyword: 'text-syntax-keyword',
  string: 'text-syntax-string',
  constant: 'text-syntax-constant',
  function: 'text-syntax-function',
  type: 'text-syntax-type',
  comment: 'text-syntax-comment',
  punctuation: 'text-syntax-punctuation',
};
type DrawnTone = Exclude<CodeMarkTone, 'plain'>;
const BAR: Record<DrawnTone, string> = { selected: 'border-l-accent-primary', finding: 'border-l-intent-danger' };
const ORDER: Record<CodeMarkTone, number> = { finding: 0, selected: 1, plain: 2 };
const PICK: Record<DrawnTone, string> = {
  selected: 'type-strong text-accent-primary underline decoration-2 underline-offset-4',
  finding: 'type-strong text-intent-danger underline decoration-2 underline-offset-4',
};

/** The path of a file, its folders quieter than its name. */
export function CodePath({ path }: { path: string }) {
  const cut = path.lastIndexOf('/');
  return (
    <span className="min-w-0 wrap-anywhere">
      {cut >= 0 ? <span className="type-normal text-content-muted">{path.slice(0, cut + 1)}</span> : null}
      {path.slice(cut + 1)}
    </span>
  );
}

/** Code as a highlighter cut it up, without line numbers. `CodeBlock` draws it. */
export function CodeText({ text, tokens }: { text: string; tokens: readonly (readonly CodeToken[])[] }) {
  return (
    <>
      {codeLines({ from: 1, text, tokens }).map((line) => (
        <Fragment key={line.number}>
          {line.number > 1 ? '\n' : null}
          {codePieces(line).map((piece, at) => (piece.role ? <span key={at} className={ROLE[piece.role]}>{piece.text}</span> : piece.text))}
        </Fragment>
      ))}
      {/* `codeLines` leaves out the empty line after it, and this is copied as it was written. */}
      {text.endsWith('\n') ? '\n' : null}
    </>
  );
}

export interface CodeLinesProps {
  label: string;
  excerpts: readonly CodeExcerpt[];
  marks?: readonly CodeMark[];
  wrap?: boolean;
  /** Every line is there because it was picked, so the gaps between them and the bar beside each are left out. */
  picksOnly?: boolean;
  /** Words to use instead of its own (ADR 0024). The component that draws it passes its own on. */
  labels?: Labels<'codeLines'>;
}

/** Numbered lines of one file, in a region that scrolls sideways. `CodeView` and `ReferenceList` draw it. */
export function CodeLines({ label, excerpts, marks = [], wrap = false, picksOnly = false, labels }: CodeLinesProps) {
  const messages = withLabels(codeLinesMessages, labels);
  const shown = excerpts.map(codeLines).filter((lines) => lines.length > 0);
  return (
    // It takes focus so that the keyboard can scroll a long line into view.
    <div dir="ltr" role="region" aria-label={label} tabIndex={0} className="@container overflow-x-auto bg-code-ground">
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
                  <td className="border-y border-edge-subtle bg-surface-raised px-2.5 type-data text-content-muted">
                    {first > before + 1 ? <bdi>{messages.notShown({ count: first - before - 1 })}</bdi> : null}
                  </td>
                </tr>
              ) : null}
              {lines.map((line) => {
                const on = marks.filter((mark) => line.number >= mark.line && line.number <= Math.max(mark.line, mark.to ?? mark.line));
                const tone = on.some((mark) => mark.tone === 'finding') ? 'finding' : on.some((mark) => mark.tone !== 'plain') && !picksOnly ? 'selected' : null;
                // Where two cover the same text the first one is drawn, so a finding goes before a selection and a plain mark last.
                // One about whole lines is only here to render them, behind any that is about a part.
                const picked = on.filter((mark) => (mark.columns ? line.number === mark.line : mark.render))
                  .sort((a, b) => Number(!a.columns) - Number(!b.columns) || ORDER[a.tone ?? 'selected'] - ORDER[b.tone ?? 'selected']);
                const notes = on.filter((mark) => mark.note != null && line.number === Math.max(mark.line, mark.to ?? mark.line));
                const ground = tone && 'bg-surface-sunken';
                return (
                  <Fragment key={line.number}>
                    <tr data-line={line.number} data-tone={tone ?? undefined}>
                      <td className={cn('w-px select-none whitespace-nowrap border-l-3 border-r border-l-transparent border-r-edge-subtle px-2.5 text-right align-top tabular-nums text-content-muted', ground, tone && BAR[tone])}>
                        {tone ? <span className="sr-only">{`${tone === 'finding' ? messages.finding : messages.selected} `}</span> : null}
                        <span className="sr-only">{`${messages.line} `}</span>
                        {line.number}
                      </td>
                      <td className={cn('px-2.5 align-top text-content-primary', wrap ? 'whitespace-pre-wrap wrap-anywhere' : 'whitespace-pre', ground)}>
                        {line.text === '' ? ' ' : codePieces(line, picked.map((mark) => mark.columns ?? [0, line.text.length])).map((piece, at) => {
                          const pick = piece.pick === undefined ? undefined : picked[piece.pick]!;
                          const text = pick?.render ? pick.render(piece.text) : piece.text;
                          if (pick?.columns && pick.tone !== 'plain') return <mark key={at} className={cn('bg-transparent', PICK[pick.tone ?? 'selected'])}>{text}</mark>;
                          return piece.role ? <span key={at} className={ROLE[piece.role]}>{text}</span> : <Fragment key={at}>{text}</Fragment>;
                        })}
                      </td>
                    </tr>
                    {notes.map((mark, at) => (
                      <tr key={`note-${at}`} data-part="note" data-tone={mark.tone ?? 'selected'}>
                        <td colSpan={2} className={cn('border-l-3 bg-surface-sunken p-0', mark.tone === 'plain' ? 'border-l-transparent' : BAR[mark.tone ?? 'selected'])}>
                          {/* Held at the left edge, so a note can be read while the long lines beside it scroll. */}
                          <div dir="auto" className={cn('sticky left-0 w-[calc(100cqw-3px)] whitespace-normal px-2.5 py-1.5 type-note', mark.tone === 'finding' ? 'text-intent-danger' : 'text-content-secondary')}>{mark.note}</div>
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
