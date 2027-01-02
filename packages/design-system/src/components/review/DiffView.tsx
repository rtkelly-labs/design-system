import type * as React from 'react';
import { ChevronDownIcon, ChevronRightIcon } from '../../icons';
import { cn, recipe } from '../../lib/recipe';
import { ChangeBar } from './ChangeBar';
import { diffView as diffViewMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';
import { ChangeCount } from './ChangeCount';
import { countDiff, diffAnchor, type DiffHunk, type DiffLineKind } from './diff';

export interface DiffViewProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /** The file's path. The directory part is drawn muted; the anchor `id` is derived from it. */
  path: string;
  /** The hunks to draw. `parseUnifiedDiff` reads them from `git diff` output. */
  hunks: readonly DiffHunk[];
  /** Fold the file behind its summary row, as a `<details>`. Defaults to `true`. */
  collapsible?: boolean;
  /** Start unfolded. Printing prints only what is open. */
  defaultOpen?: boolean;
  /** Wrap long lines instead of scrolling them. */
  wrap?: boolean;
  /** The largest change beside this one, so the summary bars share a scale. */
  max?: number;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'diffView'>;
  /** Additional classes for the root. */
  className?: string;
}

const SIGN: Record<DiffLineKind, string> = { added: '+', removed: '−', context: ' ' };

const diffStyles = recipe({
  slots: {
    root: '@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem] border border-edge-default bg-surface-base scroll-mt-3',
    summary: 'grid cursor-pointer list-none grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 type-code @xl:grid-cols-[auto_minmax(0,1fr)_auto_auto] [&::-webkit-details-marker]:hidden group-open:border-b group-open:border-edge-subtle group-open:bg-surface-raised',
    // A container, so a comment can be as wide as what shows of the table.
    scroll: '@container overflow-x-auto bg-code-ground',
    table: 'w-full border-collapse type-code',
    gutter: 'w-px select-none whitespace-nowrap border-r border-edge-subtle px-2.5 text-right align-top tabular-nums text-content-muted',
    sign: 'w-px select-none px-2 align-top type-strong',
    text: 'px-2.5 align-top text-content-primary',
  },
  variants: {
    wrap: {
      true: { text: 'whitespace-pre-wrap [overflow-wrap:anywhere]' },
      false: { text: 'whitespace-pre' },
    },
  },
  defaultVariants: { wrap: false },
});

const ROW: Record<DiffLineKind, string> = {
  added: 'bg-delta-ground-added',
  removed: 'bg-delta-ground-removed',
  context: '',
};

const SIGN_TONE: Record<DiffLineKind, string> = {
  added: 'text-delta-added',
  removed: 'text-delta-removed',
  context: 'text-content-muted',
};

function PathLabel({ path }: { path: string }) {
  const cut = path.lastIndexOf('/');
  return (
    <span data-slot="diff-view-path" className="min-w-0 type-strong [overflow-wrap:anywhere]">
      {cut >= 0 ? <span className="type-normal text-content-muted">{path.slice(0, cut + 1)}</span> : null}
      {path.slice(cut + 1)}
    </span>
  );
}

/**
 * A line number that says which side it belongs to. The word is in the cell and not a column header,
 * because a hunk's header and a comment span the columns and would be read out under the wrong one.
 */
function LineNumber({ side, value }: { side: string; value?: number }) {
  if (value == null) return null;
  return <><span className="sr-only">{`${side} `}</span>{value}</>;
}

/**
 * One file's line diff: a summary row with the path, a change count and a bar, then each hunk's
 * header and its lines with baseline and candidate line numbers in two gutters.
 *
 * A changed row is told by its sign column as well as its ground, so the diff survives
 * greyscale printing. Folds as a `<details>` by default — the one disclosure a static report
 * has — with a chevron that points down when it is open. Colours are the `delta` roles: an added line is added,
 * not approved.
 */
export function DiffView(
  { ref, path, hunks, collapsible = true, defaultOpen = false, wrap = false, max, id, className, labels, ...rest }: DiffViewProps & React.RefAttributes<HTMLElement>,
) {
  const messages = withLabels(diffViewMessages, labels);
  const styles = diffStyles({ wrap });
  const { added, removed } = countDiff(hunks);
  const anchor = id ?? diffAnchor(path);

  const body =
    hunks.length === 0 ? (
      <p dir="auto" className="m-0 px-3 py-3 type-data text-content-muted">{messages.empty}</p>
    ) : (
      // A long line scrolls sideways; the region takes focus so the keyboard can scroll it too.
      <div className={styles.scroll()} tabIndex={0} role="region" aria-label={messages.region({ path })}>
        <table data-slot="diff-view-table" className={styles.table()}>
          <caption className="sr-only">{messages.caption({ path, added, removed })}</caption>
          {hunks.map((hunk, h) => (
            <tbody key={`${hunk.header}-${h}`} data-slot="diff-view-hunk">
              <tr className="bg-delta-ground-hunk">
                <td className={cn(styles.gutter(), 'border-r-0')} colSpan={3}><span className="sr-only">{messages.hunk}</span></td>
                <th scope="rowgroup" className="px-2.5 py-0.5 text-left type-normal text-content-secondary whitespace-pre-wrap [overflow-wrap:anywhere]">{hunk.header}</th>
              </tr>
              {hunk.lines.flatMap((line, l) => [
                <tr key={l} data-kind={line.kind} className={ROW[line.kind]}>
                  <td className={styles.gutter()}><LineNumber side={messages.baselineLine} value={line.oldNumber} /></td>
                  <td className={styles.gutter()}><LineNumber side={messages.candidateLine} value={line.newNumber} /></td>
                  <td className={cn(styles.sign(), SIGN_TONE[line.kind])}>
                    <span aria-hidden="true">{SIGN[line.kind]}</span>
                    {line.kind !== 'context' ? <span className="sr-only">{line.kind === 'added' ? messages.added : messages.removed}</span> : null}
                  </td>
                  <td className={styles.text()}>{line.text}</td>
                </tr>,
                ...(line.comments ?? []).map((comment, c) => (
                  <tr key={`${l}-comment-${c}`} data-slot="diff-view-comment">
                    <td colSpan={4} className="p-0 type-body">
                      {/* As wide as the scroller and held at its left edge, so a comment stays readable
                          while the long lines beside it scroll. */}
                      <div className="sticky left-0 w-[100cqw] px-2.5 py-2">
                        <div className="flex max-w-3xl flex-col gap-1.5 whitespace-normal border-l-2 border-accent-primary bg-surface-raised px-3 py-2.5">
                          <p className="m-0 flex flex-wrap items-baseline gap-x-2 type-note">
                            <span className="type-strong text-content-primary"><bdi>{comment.author}</bdi></span>
                            {comment.meta ? <bdi className="text-content-muted">{comment.meta}</bdi> : null}
                            <span className="sr-only">{messages.commented({ removed: line.kind === 'removed', line: line.newNumber ?? line.oldNumber })}</span>
                          </p>
                          <div dir="auto" className="type-body text-content-primary [overflow-wrap:anywhere]">{comment.body}</div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )),
              ])}
            </tbody>
          ))}
        </table>
      </div>
    );

  const summary = (
    <>
      {collapsible ? (
        <span aria-hidden="true" className="text-content-muted">
          <ChevronRightIcon className="group-open:hidden" />
          <ChevronDownIcon className="hidden group-open:inline-block" />
        </span>
      ) : (
        <span aria-hidden="true" />
      )}
      <PathLabel path={path} />
      <ChangeCount added={added} removed={removed} labels={{ spoken: messages.lines }} />
      <ChangeBar added={added} removed={removed} max={max} className="hidden @xl:inline-block" />
    </>
  );

  if (!collapsible) {
    return (
      <section ref={ref} id={anchor} aria-label={path} data-slot="diff-view" {...rest} dir="ltr" className={cn(styles.root(), className)}>
        <div className={cn(styles.summary(), 'cursor-auto border-b border-edge-subtle bg-surface-raised')}>{summary}</div>
        {body}
      </section>
    );
  }
  return (
    <details
      ref={ref as React.Ref<HTMLDetailsElement>}
      id={anchor}
      open={defaultOpen}
      data-slot="diff-view"
      {...(rest as React.HTMLAttributes<HTMLDetailsElement>)}
      dir="ltr"
      className={cn('group', styles.root(), className)}
    >
      <summary className={styles.summary()}>{summary}</summary>
      {body}
    </details>
  );
}
