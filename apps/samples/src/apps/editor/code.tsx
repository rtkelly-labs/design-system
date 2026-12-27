'use client';

import type { RefObject } from 'react';
import { ChevronRight } from 'lucide-react';
import { ChangeCount, Tabs, TabsList, TabsPanel, TabsTab, cn } from '@rtkelly-labs/design-system';
import { countChange, diff, nameOf, symbolAt } from './data';
import type { Note, NoteAction } from './data';
import { Surface } from './surface';

export type View = 'code' | 'changes';

export interface CodeProps {
  tabs: readonly string[];
  path: string;
  onOpen: (path: string) => void;
  onClose: (path: string) => void;
  /** How many errors a file has. */
  errorsIn: (path: string) => number;
  source: string;
  before: string | undefined;
  view: View;
  onView: (view: View) => void;
  wrap: boolean;
  /** Mark every match of this. */
  find: string;
  caretLine: number;
  /** The open file's. */
  notes: readonly Note[];
  input: RefObject<HTMLTextAreaElement | null>;
  onChange: (source: string) => void;
  onCaret: (line: number, column: number) => void;
  onAction: (note: Note, action: NoteAction) => void;
}

/** The open files as tabs, over the one being worked on. */
export function Code({ tabs, path, onOpen, onClose, errorsIn, source, before, view, onView, wrap, find, caretLine, notes, input, onChange, onCaret, onAction }: CodeProps) {
  const symbol = view === 'code' ? symbolAt(source, caretLine) : undefined;
  return (
    <Tabs value={path} onValueChange={(next) => onOpen(next)} variant="editor" className="isolate flex h-full flex-col">
      <TabsList label="Open files" data-control-size="sm" className="shrink-0 [scrollbar-width:none] print:hidden">
        {tabs.map((one) => {
          const count = errorsIn(one);
          return (
            <TabsTab key={one} value={one} {...(tabs.length > 1 && { onClose: () => onClose(one) })} className="pointer-coarse:h-11">
              <span className={cn(count > 0 && 'text-intent-danger')}>{nameOf(one)}</span>
              {count > 0 && <span className="sr-only">, {count} to fix</span>}
            </TabsTab>
          );
        })}
      </TabsList>

      {tabs.map((one) => (
        <TabsPanel key={one} value={one} className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-8 shrink-0 items-center gap-1 pr-2 pl-4 text-sm text-content-muted pointer-coarse:h-11 print:hidden">
            <p className="m-0 flex min-w-0 items-center gap-1 truncate">
              {[...path.split('/'), ...(symbol ? [symbol] : [])].map((part, i) => (
                <span key={part} className="flex min-w-0 items-center gap-1">
                  {i > 0 && <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />}
                  <span className="truncate">{part}</span>
                </span>
              ))}
            </p>
            {source !== before && <ShowChanges source={source} before={before} view={view} onView={onView} />}
          </div>
          <div
            data-scroller
            // There is nothing to type in here, so the region itself is what the keyboard scrolls.
            {...(view === 'changes' && { role: 'region', 'aria-label': `What changed in ${path}`, tabIndex: 0 })}
            className="min-h-0 flex-1 overflow-auto -outline-offset-2 print:overflow-visible"
          >
            <div className={cn('flex min-h-full', !wrap && 'w-max min-w-full')}>
              <Surface
                path={path}
                source={source}
                before={before}
                view={view}
                wrap={wrap}
                find={find}
                caretLine={caretLine}
                notes={notes}
                input={input}
                onChange={onChange}
                onCaret={onCaret}
                onAction={onAction}
              />
            </div>
          </div>
        </TabsPanel>
      ))}
    </Tabs>
  );
}

function ShowChanges({ source, before, view, onView }: Pick<CodeProps, 'source' | 'before' | 'view' | 'onView'>) {
  const change = countChange(diff(before, source));
  return (
    <button
      type="button"
      aria-pressed={view === 'changes'}
      onClick={() => onView(view === 'changes' ? 'code' : 'changes')}
      className="ml-auto flex h-7 shrink-0 cursor-pointer items-center gap-2 border-0 bg-transparent px-2 text-content-secondary hover:bg-surface-raised hover:text-content-primary focus-visible:outline-2 focus-visible:outline-accent-primary aria-pressed:bg-content-primary aria-pressed:text-surface-base pointer-coarse:h-11"
    >
      Show changes
      {view === 'code' && <ChangeCount added={change.added} removed={change.removed} noun={['line', 'lines']} className="text-xs" />}
    </button>
  );
}
