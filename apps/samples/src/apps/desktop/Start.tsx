'use client';

import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { DEFAULT_PULL_REQUEST, ShellPanel, Sparkline, cn, useIndexShell } from '@rtkelly-labs/design-system';
import { LATEST } from '../blog/posts';
import { MIN_DAY, NOW_MIN, SEED_EVENTS, TODAY, hhmm } from '../calendar/model';
import { ISSUES } from '../inbox/data';
import { COLUMNS, INITIAL_ORDER } from '../kanban/data';
import { APPS } from './data';

interface Tile {
  id: string;
  wide?: boolean;
  /** The one figure to read from across the room. */
  figure?: ReactNode;
  /** What the figure is of, or the newest thing in the app. */
  line: ReactNode;
  /** In need of somebody. The figure takes the colour, never the tile. */
  urgent?: boolean;
  chart?: ReactNode;
}

const unread = ISSUES.filter((issue) => issue.unread);
const next = SEED_EVENTS.filter((event) => !event.allDay && event.s >= NOW_MIN).sort((a, b) => a.s - b.s)[0]!;
const doing = COLUMNS.find((column) => column.id === 'doing')!;
const started = INITIAL_ORDER.doing.length;
const requested = DEFAULT_PULL_REQUEST.reviewers!.filter((reviewer) => reviewer.state === 'changes-requested').length;

/** What each app has to say, read from the fixtures the app itself opens with. An app with nothing to say has no tile. */
const TILES: readonly Tile[] = [
  { id: 'inbox', wide: true, figure: unread.length, line: unread[0]!.title },
  { id: 'calendar', figure: hhmm(next.s - TODAY * MIN_DAY), line: next.title },
  {
    id: 'kanban',
    figure: `${started}/${doing.wip}`,
    line: 'in progress, over the limit',
    urgent: started > doing.wip!,
  },
  {
    // The console's own fixtures are private to the package; this is its one firing alert.
    id: 'observability',
    wide: true,
    figure: '14m',
    line: 'Inventory sync, limit 10m',
    urgent: true,
    chart: <Sparkline data={[3, 4, 6, 7, 9, 11, 12, 14]} accent="warning" aria-hidden="true" className="h-10 w-28" />,
  },
  { id: 'pull-request', wide: true, figure: `#${DEFAULT_PULL_REQUEST.number}`, line: `${requested} reviewer asked for changes` },
  { id: 'blog-post', wide: true, line: LATEST.title },
  { id: 'editor', line: 'pagination-kit' },
  { id: 'settings', line: 'Workspace' },
];

export interface StartProps {
  /** The apps with a window, front or not. */
  running: readonly string[];
  /** Must keep its identity: the index lists the apps again whenever it changes. */
  onOpen: (id: string) => void;
}

/**
 * The desktop's part of the site's index, which makes that index a Start screen.
 *
 * Tiles for what each app has to say, then every app as an entry the search
 * finds: Ctrl or Command and K, "cal", Enter opens the calendar's window. Below
 * them the site's own pages still lead away from the desktop.
 */
export function Start({ running, onOpen }: StartProps) {
  const shell = useIndexShell();
  const items = useMemo(
    // A step later: the index calls this from an effect, where React cannot draw the window at once for focus to go to.
    () => APPS.map(({ id, name }) => ({ id: `open-${id}`, label: name, onSelect: () => queueMicrotask(() => onOpen(id)) })),
    [onOpen],
  );
  const choose = (id: string) => {
    // First, so that the desktop is no longer `inert` when the window takes focus.
    flushSync(() => shell?.setOpen(false));
    onOpen(id);
  };
  return (
    <>
      <ShellPanel label="Start">
        <ul className="m-0 grid list-none auto-rows-32 grid-cols-2 gap-2 p-0 sm:grid-cols-4">
          {TILES.map(({ id, wide, figure, line, urgent, chart }) => {
            const { name, Icon } = APPS.find((app) => app.id === id)!;
            const open = running.includes(id);
            return (
              <li key={id} className={cn(wide && 'col-span-2')}>
                <button
                  type="button"
                  onClick={() => choose(id)}
                  className={cn(
                    'relative flex size-full cursor-pointer flex-col justify-between gap-1 border-2 border-edge-default bg-surface-raised p-3 text-left text-content-primary hover:border-edge-strong',
                    open && 'border-b-accent-primary hover:border-b-accent-primary',
                  )}
                >
                  <span className="flex w-full items-center gap-2 text-sm font-bold">
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    {name}
                    {open && <span className="sr-only">, open</span>}
                  </span>
                  <span className="flex w-full items-end justify-between gap-3">
                    <span className="min-w-0">
                      {figure !== undefined && (
                        <span className={cn('block font-display text-3xl leading-none font-bold tabular-nums', urgent && 'text-intent-warning')}>{figure}</span>
                      )}
                      <span className="mt-1 line-clamp-2 text-sm leading-tight text-content-secondary">{line}</span>
                    </span>
                    {chart}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </ShellPanel>
      <ShellPanel label="Apps" items={items} />
    </>
  );
}
