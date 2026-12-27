'use client';

import { ChevronDown } from 'lucide-react';
import { InlineAction, Tabs, TabsList, TabsPanel, TabsTab, Terminal } from '@rtkelly-labs/design-system';
import type { TerminalRun } from '@rtkelly-labs/design-system';
import { nameOf } from './data';
import type { Note, NoteAction } from './data';
import { NoteMark } from './surface';

export type PanelView = 'problems' | 'review' | 'terminal';

export interface PanelProps {
  view: PanelView;
  onView: (view: PanelView) => void;
  onHide: () => void;
  problems: readonly Note[];
  review: readonly Note[];
  runs: readonly TerminalRun[];
  onCommand: (command: string) => void;
  wrap: boolean;
  onGoTo: (path: string, line: number) => void;
  onAction: (note: Note, action: NoteAction) => void;
}

const TAB = 'mb-0 flex h-9 items-center gap-2 border-b-2 px-0 py-0 not-last:mr-6 font-normal pointer-coarse:h-11';

/** Under the code: everything to look through, whichever file it is in. */
export function Panel({ view, onView, onHide, problems, review, runs, onCommand, wrap, onGoTo, onAction }: PanelProps) {
  const count = (many: number) => many > 0 && <span className="text-xs text-content-muted tabular-nums">{many}</span>;
  return (
    <section aria-label="Panel" className="isolate flex h-full flex-col bg-surface-base">
      <Tabs value={view} onValueChange={(next) => onView(next as PanelView)} variant="underline" className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between pr-2 pl-4">
          <TabsList label="Panel" className="border-0 bg-transparent p-0">
            <TabsTab value="problems" className={TAB}>Problems{count(problems.length)}</TabsTab>
            <TabsTab value="review" className={TAB}>Review{count(review.length)}</TabsTab>
            <TabsTab value="terminal" className={TAB}>Terminal</TabsTab>
          </TabsList>
          <button type="button" aria-label="Hide the panel" onClick={onHide} className="flex size-7 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-content-secondary hover:bg-surface-raised hover:text-content-primary pointer-coarse:size-11">
            <ChevronDown aria-hidden="true" className="size-4" />
          </button>
        </div>
        <TabsPanel value="problems" className="min-h-0 flex-1 overflow-y-auto pb-2">
          <Notes notes={problems} none="No problems in this project." onGoTo={onGoTo} onAction={onAction} />
        </TabsPanel>
        <TabsPanel value="review" className="min-h-0 flex-1 overflow-y-auto pb-2">
          <Notes notes={review} none="No comments to answer." onGoTo={onGoTo} onAction={onAction} />
        </TabsPanel>
        {/* Kept, with whatever is half typed in it. */}
        <TabsPanel value="terminal" keepMounted className="min-h-0 flex-1">
          <Terminal runs={runs} onCommand={onCommand} wrap={wrap} />
        </TabsPanel>
      </Tabs>
    </section>
  );
}

function Notes({ notes, none, onGoTo, onAction }: Pick<PanelProps, 'onGoTo' | 'onAction'> & { notes: readonly Note[]; none: string }) {
  if (notes.length === 0) return <p className="m-0 px-4 py-1 text-sm text-content-secondary">{none}</p>;
  return (
    <ul className="m-0 list-none p-0">
      {notes.map((note) => (
        <li key={note.id} className="flex items-baseline gap-4 px-4 text-sm hover:bg-surface-raised max-sm:flex-wrap max-sm:gap-y-0 max-sm:pb-2">
          <button
            type="button"
            onClick={() => onGoTo(note.path, note.line)}
            className="flex min-h-7 min-w-0 cursor-pointer items-baseline gap-2 border-0 bg-transparent p-0 py-1 text-left text-content-primary focus-visible:outline-2 focus-visible:outline-accent-primary"
          >
            <NoteMark kind={note.kind} />
            <span className="min-w-0 sm:truncate">
              <span className="sr-only">{note.kind === 'error' ? 'Error: ' : note.kind === 'warning' ? 'Warning: ' : ''}</span>
              {note.by && <span className="font-semibold">{note.by}: </span>}
              <span className={note.by ? undefined : 'font-mono'}>{note.text}</span>
              <span className="ml-3 text-content-muted">{nameOf(note.path)}, line {note.line}</span>
            </span>
          </button>
          {note.action && <InlineAction className="shrink-0 max-sm:ml-6 pointer-coarse:min-h-11" onClick={() => onAction(note, note.action!)}>{note.action.label}</InlineAction>}
        </li>
      ))}
    </ul>
  );
}
