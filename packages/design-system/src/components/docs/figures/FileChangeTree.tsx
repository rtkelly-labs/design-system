'use client';

import type { ReactNode } from 'react';
import type * as React from 'react';
import { useControllableState } from '../../../hooks/useControllableState';
import { FigureBody } from './FigureFrame';
import { cn } from '../../../lib/recipe';
import { useMessages } from '../../LocaleProvider';
import { fileChangeTree as fileChangeTreeMessages } from '../../../messages/en/figures';
import type { Labels } from '../../../messages/messages';

export type FileChange = 'add' | 'modify' | 'remove' | 'rename';
export type FileChangeView = 'before' | 'changes' | 'after';

export interface FileChangeNode {
  /** File or directory name. A node with `children` is drawn as a directory. */
  name: string;
  /** How the file changed. Omit for an unchanged file or a directory. */
  change?: FileChange;
  /** One line on what changed, drawn under the name. */
  note?: ReactNode;
  /** Entries inside a directory. */
  children?: FileChangeNode[];
}

export interface FileChangeTreeProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Accessible name; the enclosing frame owns the caption. */
  label?: string;
  /** Top-level entries. Each one becomes a column under the shared connector. */
  nodes: FileChangeNode[];
  /** Controlled view. `changes` marks every entry; `before` and `after` show the tree on one side of the change. */
  view?: FileChangeView;
  /** Initial view when uncontrolled. */
  defaultView?: FileChangeView;
  /** Called when the reader picks a view. */
  onViewChange?: (view: FileChangeView) => void;
  /** Hide the before / changes / after switch and the tallies. */
  hideFooter?: boolean;
  /** Accessible label for the view selection button group. */
  viewGroupLabel?: string;
  /** Replaces the switch's button text, for translated pages. */
  viewLabels?: Partial<Record<FileChangeView, string>>;
  /** Replaces the tally words, for translated pages. */
  changeLabels?: Partial<Record<FileChange, string>>;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'fileChangeTree'>;
  /** Additional classes for the root. */
  className?: string;
}

const VIEWS: readonly FileChangeView[] = ['before', 'changes', 'after'];
const CHANGES: readonly FileChange[] = ['add', 'modify', 'rename', 'remove'];

const GLYPH: Record<FileChange, string> = { add: '+', modify: '~', rename: '→', remove: '−' };

/**
 * A change is a change, so it is addressed through the `delta` roles — not `intent`, which would
 * call an added file a success and a removed one a danger, and not accents, which carry nothing.
 * A modification has no delta role of its own: it is neither an addition nor a removal, so it
 * takes the secondary ink and is told apart by its `~` mark. `delta.moved` is the same ink, so a
 * rename and a modification differ by mark alone, and the mark is never optional.
 */
const TONE: Record<FileChange, { text: string; fill: string }> = {
  add: { text: 'text-delta-added', fill: 'bg-delta-added' },
  modify: { text: 'text-content-secondary', fill: 'bg-content-secondary' },
  rename: { text: 'text-delta-moved', fill: 'bg-delta-moved' },
  remove: { text: 'text-delta-removed', fill: 'bg-delta-removed' },
};

function isDirectory(node: FileChangeNode): boolean {
  return node.children != null;
}

/** Drops what does not exist on one side of the change, and empty directories with it. */
function visible(nodes: FileChangeNode[], view: FileChangeView): FileChangeNode[] {
  return nodes.flatMap((node) => {
    if (view === 'before' && node.change === 'add') return [];
    if (view === 'after' && node.change === 'remove') return [];
    if (!isDirectory(node)) return [node];
    const children = visible(node.children ?? [], view);
    return children.length > 0 || view === 'changes' ? [{ ...node, children }] : [];
  });
}

function tally(nodes: FileChangeNode[], counts: Record<FileChange, number> = { add: 0, modify: 0, rename: 0, remove: 0 }): Record<FileChange, number> {
  for (const node of nodes) {
    if (node.change) counts[node.change] += 1;
    if (node.children) tally(node.children, counts);
  }
  return counts;
}

function ChangeMark({ change }: { change: FileChange }) {
  return (
    <span
      aria-hidden="true"
      data-slot="file-change-tree-mark"
      className={cn('inline-flex size-4 shrink-0 select-none items-center justify-center type-label leading-none text-content-inverse', TONE[change].fill)}
    >
      {GLYPH[change]}
    </span>
  );
}

function Entries({ nodes, view, changeLabels }: { nodes: FileChangeNode[]; view: FileChangeView; changeLabels: Record<FileChange, string> }) {
  return (
    <ul className="flex flex-col gap-3" data-slot="file-change-tree-list">
      {nodes.map((node, index) => {
        const last = index === nodes.length - 1;
        const marked = view === 'changes' && node.change != null;
        const change = marked ? node.change : undefined;
        return (
          <li key={`${node.name}-${index}`} className="relative ps-6" data-slot="file-change-tree-entry">
            {/* The elbow: a stem down to this row, then a tick across to it. The last row's stem stops at its tick. */}
            <span aria-hidden="true" className={cn('absolute start-0 top-0 border-s strong:border-s-2 border-edge-default strong:border-edge-strong', last ? 'h-[0.8em]' : '-bottom-3')} />
            <span aria-hidden="true" className="absolute start-0 top-[0.8em] w-4 border-t strong:border-t-2 border-edge-default strong:border-edge-strong" />
            <div className="flex items-start gap-2">
              {/* On the first line of a name that wraps, where the elbow meets it. */}
              {change ? <span className="flex h-lh shrink-0 items-center"><ChangeMark change={change} /></span> : null}
              <span data-slot="file-change-tree-name" className={cn('min-w-0 wrap-anywhere', change ? TONE[change].text : 'text-content-primary', change === 'remove' && 'line-through')}>
                {node.name}
              </span>
              {change ? <span className="sr-only">({changeLabels[change]})</span> : null}
            </div>
            {node.note != null && !isDirectory(node) ? <p data-slot="file-change-tree-note" className="m-0 mt-1 text-pretty type-note text-content-secondary">{node.note}</p> : null}
            {isDirectory(node) && (node.children?.length ?? 0) > 0 ? (
              <div className="mt-3">
                <Entries nodes={node.children ?? []} view={view} changeLabels={changeLabels} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A changeset drawn as its directory layout, its names in the code face and its words in the text face: each top-level directory is a boxed column under
 * one connector, its files hang from a ruled tree with a change mark and a one-line note, and a
 * footer tallies the change and switches between the tree before, the change itself, and after.
 *
 * Stacks into one column below the `sm` breakpoint, where the connector is dropped.
 */
export function FileChangeTree(
  { ref, label, nodes, view: viewProp, defaultView = 'changes', onViewChange, hideFooter = false, viewGroupLabel, viewLabels, changeLabels, className, labels, ...rest }: FileChangeTreeProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('fileChangeTree', fileChangeTreeMessages, labels);
  const [view, pick] = useControllableState<FileChangeView>(viewProp, defaultView, onViewChange);
  const views: Record<FileChangeView, string> = { before: messages.viewBefore, changes: messages.viewChanges, after: messages.viewAfter, ...viewLabels };
  const changes: Record<FileChange, string> = { add: messages.added, modify: messages.modified, rename: messages.renamed, remove: messages.removed, ...changeLabels };
  const columns = visible(nodes, view);
  const counts = tally(nodes);
  const connected = columns.length > 1;

  return (
    <FigureBody ref={ref} {...rest} data-slot="file-change-tree" className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem] flex flex-col gap-6 type-code', className)}>
      <div role="list" aria-label={label ?? messages.label} className="flex flex-col gap-8 @xl:flex-row @xl:gap-6">
        {columns.map((column, index) => {
          const first = index === 0;
          const last = index === columns.length - 1;
          const marked = view === 'changes' && column.change != null;
          return (
            <div role="listitem" key={`${column.name}-${index}`} className="relative flex min-w-0 flex-1 flex-col" data-slot="file-change-tree-column">
              {connected ? (
                <span aria-hidden="true" className="relative hidden h-6 @xl:block">
                  {/* The shared bar, carried half a gap past each side so neighbours meet; the ends stop at the drop. */}
                  <span className={cn('absolute top-0 border-t strong:border-t-2 border-edge-default strong:border-edge-strong', first ? 'start-1/2' : '-start-3', last ? 'end-1/2' : '-end-3')} />
                  <span className="absolute start-1/2 top-0 h-full border-s strong:border-s-2 border-edge-default strong:border-edge-strong" />
                </span>
              ) : null}
              <div className="flex items-center justify-center gap-2 border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base px-3 py-2 type-strong text-content-primary" data-slot="file-change-tree-root">
                {marked && column.change ? <ChangeMark change={column.change} /> : null}
                <span className={cn('min-w-0 wrap-anywhere', marked && column.change ? TONE[column.change].text : undefined)}>{column.name}</span>
                {marked && column.change ? <span className="sr-only">({changes[column.change]})</span> : null}
              </div>
              {column.note != null ? <p data-slot="file-change-tree-note" className="m-0 mt-2 text-pretty type-note text-content-secondary">{column.note}</p> : null}
              {(column.children?.length ?? 0) > 0 ? (
                <div className="ms-4 mt-4">
                  <Entries nodes={column.children ?? []} view={view} changeLabels={changes} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {hideFooter ? null : (
        <div className="flex flex-wrap items-center justify-between gap-4 type-data" data-slot="file-change-tree-footer">
          <p className="m-0 flex flex-wrap gap-x-5 gap-y-1 tabular-nums" data-slot="file-change-tree-tally">
            {CHANGES.filter((change) => counts[change] > 0).map((change) => (
              <span key={change} className={TONE[change].text}>
                <span aria-hidden="true">{GLYPH[change]}</span>
                {messages.tally({ count: counts[change], word: changes[change], change })}
              </span>
            ))}
          </p>
          <div role="group" aria-label={viewGroupLabel ?? messages.viewGroup} className="flex flex-wrap pe-0.5 pb-0.5" data-slot="file-change-tree-views">
            {VIEWS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => pick(option)}
                className={cn(
                  // Each has its whole frame, over its neighbour's, so the lines are right when they wrap.
                  '-me-0.5 -mb-0.5 grow border-2 border-edge-default px-4 py-1.5 text-content-secondary hover:bg-surface-raised',
                  view === option && 'bg-content-primary type-strong text-content-inverse hover:bg-content-primary',
                )}
              >
                {views[option]}
              </button>
            ))}
          </div>
        </div>
      )}
    </FigureBody>
  );
}
