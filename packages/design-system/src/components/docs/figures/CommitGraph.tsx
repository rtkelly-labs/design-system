import type { ReactNode } from 'react';
import * as React from 'react';
import { layoutCommitGraph, shortCommitId, type CommitGraphInput, type CommitGraphLine, type CommitGraphRow } from '../../../lib/commitGraph';
import { cn } from '../../../lib/recipe';
import { FigureBody } from './FigureFrame';
import { commitGraph as commitGraphMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels, MessagesOf } from '../../../messages/messages';

/**
 * How a commit's dot is drawn. `current` is the one the figure is about, `base` is what it is held
 * against, and `missing` is one that is in the history but has nothing to show.
 */
export type CommitGraphState = 'current' | 'base' | 'missing';

export interface CommitGraphCommit extends CommitGraphInput {
  /** What the commit says, or the pull request's title. Without one the id stands in for it. */
  subject?: string;
  /** Branches and tags that point at it, drawn as small labels. */
  refs?: readonly string[];
  /** Draws the dot differently. A dot cannot be read aloud, so say what it means in `note`. */
  state?: CommitGraphState;
  /** A line under the subject: who, when, a status mark, or why this commit matters here. */
  note?: ReactNode;
  /** Makes the subject a link. */
  href?: string;
}

export interface CommitGraphProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Accessible name for the list; the enclosing FigureFrame owns the caption. */
  label?: string;
  /**
   * Newest first, as `git log` prints them. A commit always comes above its parents, whatever order
   * they are given in. A parent that is not in the list is drawn as a dashed line off the end.
   */
  commits: readonly CommitGraphCommit[];
  /** Id of the newest commit on the main line, which then keeps the left-hand lane. */
  trunk?: string;
  /** Shown in place of an empty list. */
  emptyMessage?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'commitGraph'>;
  /** Additional classes for the root. */
  className?: string;
}

// Pixels: the drawing sits beside text whose first line is 20px high inside 6px of padding.
const LANE = 16;
const EDGE = 8;
const DOT_Y = 16;
const BEND = 16;
/** A row's height can be a fraction of a pixel, so each row's lines start inside the one above. */
const TOP = -1;
const RADIUS: Record<CommitGraphState | 'plain', number> = { plain: 4, current: 6, base: 5, missing: 4 };
const DOT: Record<CommitGraphState | 'plain', string> = {
  plain: 'fill-content-secondary',
  current: 'fill-accent-primary',
  base: 'fill-none stroke-content-primary',
  missing: 'fill-none stroke-content-muted',
};

const x = (lane: number) => EDGE + lane * LANE;
const dash = (line: CommitGraphLine) => (line.open ? '3 3' : undefined);

function Lines({ row, width }: { row: CommitGraphRow<CommitGraphCommit>; width: number }) {
  const state = row.commit.state ?? 'plain';
  const at = x(row.lane);
  // Lines stop at the edge of the dot, so a hollow one stays hollow on any ground.
  const gap = RADIUS[state] + 1;
  const beside = (lane: number) => {
    const away = x(lane) - at;
    const reach = gap / Math.hypot(away, BEND);
    return { x: at + away * reach, y: BEND * reach };
  };
  return (
    // No height of its own: the row's text sets it and the lines run the whole of it.
    <svg aria-hidden="true" data-slot="commit-graph-lines" width={width} className="h-0 min-h-full overflow-visible">
      <g className="stroke-edge-default" strokeWidth={2}>
        {row.through.map((line) => (
          <line key={`through-${line.lane}`} x1={x(line.lane)} x2={x(line.lane)} y1={TOP} y2="100%" strokeDasharray={dash(line)} />
        ))}
        {row.into.map((line) => {
          const end = beside(line.lane);
          return <line key={`into-${line.lane}`} x1={x(line.lane)} y1={TOP} x2={end.x} y2={DOT_Y - end.y} />;
        })}
        {row.out.map((line) => {
          const start = beside(line.lane);
          return (
            <React.Fragment key={`out-${line.lane}`}>
              <line x1={start.x} y1={DOT_Y + start.y} x2={x(line.lane)} y2={DOT_Y + BEND} strokeDasharray={dash(line)} />
              <line x1={x(line.lane)} y1={DOT_Y + BEND} x2={x(line.lane)} y2="100%" strokeDasharray={dash(line)} />
            </React.Fragment>
          );
        })}
      </g>
      <circle cx={at} cy={DOT_Y} r={RADIUS[state]} className={DOT[state]} strokeWidth={state === 'base' ? 2.5 : state === 'missing' ? 1.5 : undefined} strokeDasharray={state === 'missing' ? '2 2' : undefined} />
    </svg>
  );
}

/** What the lines say, in words, where the order of the list does not already say it. */
function parentsInWords({ parents }: CommitGraphRow<CommitGraphCommit>, next: CommitGraphRow<CommitGraphCommit> | undefined, messages: MessagesOf<'commitGraph'>): string | null {
  if (parents.length === 0) return next ? messages.noParent : null;
  if (parents.length === 1 && parents[0] === next?.commit.id) return null;
  const ids = parents.map(shortCommitId);
  return parents.length > 1 ? messages.merges({ ids }) : messages.follows({ ids });
}

/**
 * Commits as a list with their branches and merges drawn beside it. It also draws anything else
 * that sits on a parent, such as a stack of pull requests.
 *
 * Every commit is a row of text, so the history can be read, searched and copied without the
 * drawing. The lines are one quiet colour: a branch is told apart by its lane, and colour is kept
 * for the commit the figure is about.
 *
 * @example
 * ```tsx
 * <CommitGraph
 *   commits={[
 *     { id: 'c3', parents: ['c2', 'f1'], subject: 'Merge the parser' },
 *     { id: 'f1', parents: ['c1'], subject: 'Read quoted values' },
 *     { id: 'c2', parents: ['c1'], subject: 'Pin the SDK' },
 *     { id: 'c1', subject: 'First commit', refs: ['v1.0.0'] },
 *   ]}
 * />
 * ```
 */
export function CommitGraph(
  { ref, label, commits, trunk, emptyMessage, className, labels, ...rest }: CommitGraphProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(commitGraphMessages, labels);
  const { rows, lanes } = layoutCommitGraph(commits, { trunk });
  const width = EDGE * 2 + Math.max(0, lanes - 1) * LANE;
  return (
    <FigureBody data-slot="commit-graph" ref={ref} {...rest} dir="ltr" className={cn('type-data text-content-primary', className)}>
      {rows.length === 0 ? (
        <p dir="auto" className="m-0 text-content-muted">{emptyMessage ?? messages.empty}</p>
      ) : (
        <ol aria-label={label ?? messages.label} className="m-0 list-none p-0">
          {rows.map((row, index) => {
            const { commit } = row;
            const id = shortCommitId(commit.id);
            const words = parentsInWords(row, rows[index + 1], messages);
            return (
              <li key={commit.id} data-slot="commit-graph-commit" data-state={commit.state} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
                <Lines row={row} width={width} />
                <div className="min-w-0 py-1.5">
                  <p className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 leading-5 [overflow-wrap:anywhere]">
                    <span dir="auto" className={cn('min-w-0', commit.state === 'missing' && 'text-content-muted', !commit.subject && 'type-code', commit.state === 'current' && 'type-strong')}>
                      {commit.href ? (
                        <a href={commit.href} className="text-inherit underline decoration-edge-default underline-offset-2 hover:decoration-current">{commit.subject || id}</a>
                      ) : (commit.subject || id)}
                    </span>
                    {commit.refs?.map((name) => (
                      <span key={name} data-slot="commit-graph-ref" className="border border-edge-default px-1 type-code leading-4 text-content-secondary">{name}</span>
                    ))}
                    {commit.subject ? <span className="type-code text-content-muted">{id}</span> : null}
                  </p>
                  {words ? <span className="sr-only">{words}</span> : null}
                  {commit.note != null ? <div dir="auto" data-slot="commit-graph-note" className="break-words text-pretty leading-5 text-content-secondary">{commit.note}</div> : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </FigureBody>
  );
}
