'use client';

import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Button, CloseIcon, ShellPanel, Sparkline, cn, useAppShell } from '@umbound/design-system';
import { DEFAULT_PULL_REQUEST } from '../../data/review';
import type { BarItem } from '../../samples/bridge';
import { LATEST } from '../blog/posts';
import { MIN_DAY, TODAY, hhmm } from '../calendar/model';
import { ISSUES } from '../inbox/data';
import { COLUMNS, INITIAL_ORDER } from '../kanban/data';
import { APPS, NEXT_EVENT } from './data';
import type { Place } from './trail';
import type { DesktopWindow } from './windows';

interface Tile {
  id: string;
  wide?: boolean;
  /** The one figure to read from across the room. */
  figure?: ReactNode;
  /** What the figure is of, or the newest thing in the app. */
  line: ReactNode;
  /** What `line` is about, which the tile opens in the app. */
  item?: string;
  /** In need of somebody. The figure takes the colour, never the tile. */
  urgent?: boolean;
  chart?: ReactNode;
}

const unread = ISSUES.filter((issue) => issue.unread);
const doing = COLUMNS.find((column) => column.id === 'doing')!;
const started = INITIAL_ORDER.doing.length;
const requested = DEFAULT_PULL_REQUEST.reviewers!.filter((reviewer) => reviewer.state === 'changes-requested').length;

/** What each app has to say, read from the fixtures the app itself opens with. An app with nothing to say has no tile. */
const TILES: readonly Tile[] = [
  { id: 'inbox', wide: true, figure: unread.length, line: unread[0]!.title, item: unread[0]!.id },
  { id: 'calendar', figure: hhmm(NEXT_EVENT.s - TODAY * MIN_DAY), line: NEXT_EVENT.title, item: NEXT_EVENT.id },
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

/** What an app has in a bar of its own. */
export interface AppBar {
  title: string;
  items: readonly BarItem[];
  pick: (id: string) => void;
}

export interface StartProps {
  /** On a phone this is the dock too, so it starts with what is open, and has what the bar has no room for. */
  phone: boolean;
  windows: readonly DesktopWindow[];
  front?: DesktopWindow;
  /** What the app in front has, for a phone, where its own bar is not drawn. Must keep its identity. */
  bar?: AppBar | null;
  /** Things opened before, newest first. Must keep its identity, as `onOpen` must. */
  recent: readonly Place[];
  /** Must keep its identity: the index lists the apps again whenever it changes. */
  onOpen: (id: string, item?: string) => void;
  /** Files on the clipboard that have yet to be sent. */
  files: number;
  onClose: (id: string) => void;
  /** These two must keep their identity as well. */
  onClipboard: () => void;
  onDesktop: () => void;
}

/** The tab of an open app, in the menu of a phone. */
export const tabId = (id: string) => `tab-${id}`;

/**
 * The desktop's part of the site's index, which makes that index a Start screen.
 *
 * Tiles for what each app has to say, then what was opened
 * lately and every app, each as an entry the search
 * finds: Ctrl or Command and K, "cal", Enter opens the calendar's window. Below
 * them the site's own pages still lead away from the desktop.
 */
export function Start({ phone, windows, front, bar, recent, files, onOpen, onClose, onClipboard, onDesktop }: StartProps) {
  const shell = useAppShell();
  const items = useMemo(
    // A step later: the index calls this from an effect, where React cannot draw the window at once for focus to go to.
    () => APPS.map(({ id, name }) => ({ id: `open-${id}`, label: name, onSelect: () => queueMicrotask(() => onOpen(id)) })),
    [onOpen],
  );
  const places = useMemo(
    () => recent.map(({ app, item, title }) => ({
      id: `recent-${app}-${item}`,
      label: title ?? item!,
      description: APPS.find((one) => one.id === app)!.name,
      onSelect: () => queueMicrotask(() => onOpen(app, item)),
    })),
    [recent, onOpen],
  );
  const more = useMemo(
    () => [
      { id: 'clipboard', label: 'Clipboard', note: files || undefined, onSelect: () => queueMicrotask(onClipboard) },
      { id: 'show-desktop', label: 'Show the desktop', onSelect: () => queueMicrotask(onDesktop) },
    ],
    [files, onClipboard, onDesktop],
  );
  const inApp = useMemo(
    () => (bar?.items ?? []).map(({ id, label, current }) => ({ id: `in-app-${id}`, label, note: current ? 'Here' : undefined, onSelect: () => queueMicrotask(() => bar!.pick(id)) })),
    [bar],
  );
  const choose = (id: string, item?: string) => {
    // First, so that the desktop is no longer `inert` when the window takes focus.
    flushSync(() => shell?.setOpen(false));
    onOpen(id, item);
  };
  if (phone) {
    return (
      <>
        {/* Each is here from the start and hidden while it is empty, since the menu has them in the order they came. */}
        <ShellPanel label="Open">
          {windows.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {windows.map((w) => {
                const { name, Icon } = APPS.find((app) => app.id === w.id)!;
                const active = w === front;
                return (
                  <li key={w.id} className="flex gap-1">
                    <button
                      type="button"
                      id={tabId(w.id)}
                      aria-current={active ? 'true' : undefined}
                      onClick={() => choose(w.id)}
                      className={cn(
                        'flex h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 border-0 px-3 text-left font-bold',
                        active ? 'bg-accent-primary text-content-inverse' : 'bg-surface-raised text-content-primary',
                      )}
                    >
                      <Icon size="md" />
                      <span className="truncate">{name}</span>
                    </button>
                    <Button size="icon-lg" variant="quiet" aria-label={`Close ${name}`} onClick={() => onClose(w.id)}>
                      <CloseIcon size="sm" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </ShellPanel>
        <ShellPanel label={APPS.find((app) => app.id === front?.id)?.name ?? ''} items={inApp} />
        <ShellPanel label="Apps" items={items} />
        <ShellPanel label="Recent" items={places} />
        <ShellPanel label="Desktop" items={more} />
      </>
    );
  }
  return (
    <>
      <ShellPanel label="Start">
        <ul className="m-0 grid list-none auto-rows-32 grid-cols-2 gap-2 p-0">
          {TILES.map(({ id, wide, figure, line, item, urgent, chart }) => {
            const { name, Icon } = APPS.find((app) => app.id === id)!;
            const open = windows.some((w) => w.id === id);
            return (
              <li key={id} className={cn(wide && 'col-span-2')}>
                <button
                  type="button"
                  onClick={() => choose(id, item)}
                  className={cn(
                    'relative flex size-full cursor-pointer flex-col justify-between gap-1 border strong:border-2 border-edge-default bg-surface-raised p-3 text-left text-content-primary hover:border-edge-strong',
                    open && 'border-b-accent-primary hover:border-b-accent-primary',
                  )}
                >
                  <span className="flex w-full items-center gap-2 text-sm font-bold">
                    <Icon size="sm" />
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
      {places.length > 0 && <ShellPanel label="Recent" items={places} />}
      <ShellPanel label="Apps" items={items} />
    </>
  );
}
