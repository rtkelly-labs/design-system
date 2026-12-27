'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight, FileCode, FileJson, FileText } from 'lucide-react';
import { Button, ChangeCount, cn } from '@rtkelly-labs/design-system';
import { BRANCH, PATHS, countChange, diff, nameOf } from './data';
import type { Sources } from './data';

const ROW = 'flex min-h-7 w-full cursor-pointer items-center gap-2 border-0 bg-transparent py-0.5 pr-3 text-left text-sm text-content-secondary '
  + 'hover:bg-surface-raised hover:text-content-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary pointer-coarse:min-h-11';

const iconOf = (path: string) => (path.endsWith('.json') ? FileJson : path.endsWith('.md') ? FileText : FileCode);

export type Side = 'files' | 'changes';

/** The column beside the code: one thing at a time, chosen from the rail. */
export function SideBar({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <aside aria-label={label} className={cn('isolate flex h-full flex-col overflow-y-auto bg-surface-sunken print:hidden', className)}>
      <h2 className="m-0 px-4 pt-3 pb-2 font-sans text-sm font-semibold text-content-primary">{label}</h2>
      {children}
    </aside>
  );
}

export interface FilesProps {
  path: string;
  sources: Sources;
  committed: Sources;
  /** How many errors a file has. */
  errorsIn: (path: string) => number;
  onOpen: (path: string) => void;
}

/** The project's files, as a tree. */
export function Files({ path, sources, committed, errorsIn, onOpen }: FilesProps) {
  const [expanded, setExpanded] = useState(true);
  const Chevron = expanded ? ChevronDown : ChevronRight;
  const file = (one: string, nested: boolean) => {
    const Icon = iconOf(one);
    const errors = errorsIn(one);
    const changed = sources[one] !== committed[one];
    return (
      <li key={one}>
        <button
          type="button"
          aria-current={one === path || undefined}
          onClick={() => onOpen(one)}
          className={cn(ROW, nested ? 'pl-9' : 'pl-4', one === path && 'bg-surface-raised text-content-primary shadow-[inset_2px_0_0_var(--color-accent-primary)]')}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          <span className={cn('min-w-0 flex-1 truncate', errors > 0 && 'text-intent-danger')}>{nameOf(one)}</span>
          {errors > 0 && <span className="text-xs text-intent-danger">{errors}<span className="sr-only"> to fix</span></span>}
          {changed && (
            <span className="w-3 text-center text-xs text-content-muted">
              <span aria-hidden="true">{committed[one] === undefined ? 'A' : 'M'}</span>
              <span className="sr-only">{committed[one] === undefined ? 'New' : 'Changed'}</span>
            </span>
          )}
        </button>
      </li>
    );
  };
  return (
    <ul className="m-0 list-none p-0">
      <li>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((now) => !now)} className={cn(ROW, 'pl-3')}>
          <Chevron aria-hidden="true" className="size-4 shrink-0" />
          src
        </button>
        {expanded && <ul className="m-0 list-none p-0">{PATHS.filter((one) => one.startsWith('src/')).map((one) => file(one, true))}</ul>}
      </li>
      {PATHS.filter((one) => !one.includes('/')).map((one) => file(one, false))}
    </ul>
  );
}

export interface ChangesProps {
  changed: readonly string[];
  sources: Sources;
  committed: Sources;
  /** The tests pass on what is here and nothing is broken. */
  ready: boolean;
  /** Why not, when it is not. */
  waiting: string;
  /** The commit message, kept by the page so that it outlasts this side bar. */
  message: string;
  onMessage: (message: string) => void;
  onOpen: (path: string) => void;
  onCommit: () => void;
}

/** What the branch changes, and the commit it is going into. */
export function Changes({ changed, sources, committed, ready, waiting, message, onMessage, onOpen, onCommit }: ChangesProps) {
  if (changed.length === 0) return <p role="status" className="m-0 px-4 text-sm text-content-secondary">Nothing to commit on {BRANCH}.</p>;
  return (
    <>
      <form
        className="flex flex-col gap-2 px-4 pb-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) onCommit();
        }}
      >
        <textarea
          aria-label="Commit message"
          rows={2}
          required
          value={message}
          onChange={(event) => onMessage(event.target.value)}
          className="block w-full resize-none border-2 border-edge-default bg-surface-base p-2 font-sans text-sm leading-5 text-content-primary pointer-coarse:text-base"
        />
        <Button type="submit" size="sm" variant="primary" disabled={!ready} aria-describedby={ready ? undefined : 'commit-waiting'}>Commit</Button>
        {!ready && <p id="commit-waiting" className="m-0 text-sm text-content-secondary">{waiting}</p>}
      </form>
      <ul className="m-0 list-none p-0">
        {changed.map((one) => {
          const count = countChange(diff(committed[one], sources[one] ?? ''));
          const Icon = iconOf(one);
          return (
            <li key={one}>
              <button type="button" onClick={() => onOpen(one)} className={cn(ROW, 'pl-4')}>
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{nameOf(one)}</span>
                <ChangeCount added={count.added} removed={count.removed} noun={['line', 'lines']} className="text-xs" />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
