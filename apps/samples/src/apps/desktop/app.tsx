'use client';

import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import type { SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { LayoutGrid, Monitor } from 'lucide-react';
import {
  Button,
  Menu,
  MenuItem,
  MenuSeparator,
  ShellPage,
  cn,
} from '@rtkelly-labs/design-system';
import { LINKED } from '../../samples/useLinkedItem';
import { ActionCentre } from './ActionCentre';
import { APPS, APP_IDS, CLOCK, EARLIER, FIRST_OPEN } from './data';
import { listenForLinks } from './links';
import type { AppLink } from './links';
import { Overview } from './Overview';
import { listenForToasts, reduceNotifications } from './notifications';
import type { Said } from './notifications';
import { Start } from './Start';
import { Wallpaper, readWallpaper } from './Wallpaper';
import type { WallpaperName } from './Wallpaper';
import { Window, titleId } from './Window';
import { frontWindow, openAll, readOpen, reduceWindows, spreadOut, writeOpen } from './windows';
import type { Snap, Spread, WindowAction } from './windows';

const never = () => () => {};
const taskId = (id: string) => `task-${id}`;
const iconId = (id: string) => `icon-${id}`;
const frameId = (id: string) => `frame-${id}`;
const focus = (id: string) => document.getElementById(id)?.focus();

/**
 * Every sample as a window on one desktop.
 *
 * Each window is an iframe of a sample with `?embed=1`, because the samples
 * are pages: their breakpoints, their `vh` and their dialogs all measure the
 * browser window. In an iframe the window is that browser window, so a narrow
 * one gets the phone's layout and a dialog dims only its own app. Rendered
 * straight into the desktop, a narrow window would keep the wide layout.
 *
 * What it costs: the desktop does not hear keys pressed inside an app, and a
 * dialog cannot be larger than its window. The theme crosses over in
 * `useParentLook`.
 */
export default function DesktopSample() {
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  return <Desktop key={String(hydrated)} hydrated={hydrated} />;
}

function Desktop({ hydrated }: { hydrated: boolean }) {
  const area = useRef<HTMLDivElement>(null);
  const [windows, send] = useWindows(hydrated);
  const [notifications, notify] = useReducer(reduceNotifications, EARLIER);
  const [wallpaper, setWallpaper] = useState(() => readWallpaper(hydrated ? new URLSearchParams(location.search).get('wallpaper') : null));
  // Every window at once, or `null`.
  const [spread, setSpread] = useState<readonly Spread[] | null>(null);
  const leaveSpread = useCallback(() => setSpread(null), []);
  const front = frontWindow(windows);

  // Focus follows what the person did, and goes nowhere when a link opens the windows.
  const open = useCallback((id: string, item?: string) => {
    flushSync(() => {
      setSpread(null);
      send({ type: 'open', id });
    });
    focus(titleId(id));
    if (item) {
      // The app is not loaded again, so it keeps its filters and its drafts. One that has yet to start reads the frame when it does.
      const frame = document.getElementById(frameId(id)) as HTMLIFrameElement;
      frame.dataset.item = item;
      frame.contentWindow!.dispatchEvent(new Event(LINKED));
    }
  }, [send]);
  const minimise = (id: string) => {
    flushSync(() => send({ type: 'minimise', id }));
    focus(taskId(id));
  };
  const close = (id: string) => {
    const next = frontWindow(windows.filter((w) => w.id !== id));
    flushSync(() => send({ type: 'close', id }));
    focus(next ? titleId(next.id) : iconId(id));
  };
  const hang = (name: WallpaperName) => {
    setWallpaper(name);
    const url = new URL(location.href);
    url.searchParams.set('wallpaper', name);
    history.replaceState(null, '', url);
  };
  const measure = () => ({ width: area.current!.clientWidth, height: area.current!.clientHeight });
  /** The overview shows the windows as they were placed when it was opened, so it goes first. */
  const arrange = (action: WindowAction) => {
    setSpread(null);
    send(action);
  };
  const tile = () => arrange({ type: 'tile', area: measure() });
  const toggleSpread = () => setSpread(spread ? null : spreadOut(windows, measure(), !matchMedia('(min-width: 48rem)').matches));
  const snapItem = (label: string, snap: Snap | null) => (
    <MenuItem disabled={!front} onClick={() => front && arrange({ type: 'snap', id: front.id, snap })}>{label}</MenuItem>
  );

  return (
    <ShellPage
      title="Desktop"
      layout="panes"
      context={(
        <nav aria-label="Open windows" data-control-size="sm" className="flex items-center gap-control">
          <Button size="icon" variant="quiet" aria-label="Show the desktop" disabled={!front} onClick={() => {
            setSpread(null);
            send({ type: 'show-desktop' });
          }}>
            <Monitor aria-hidden="true" className="size-4" />
          </Button>
          <Button size="icon" variant="quiet" aria-label="Show all windows" aria-pressed={spread !== null} disabled={windows.length === 0} onClick={toggleSpread}>
            <LayoutGrid aria-hidden="true" className="size-4" />
          </Button>
          {windows.map((w) => {
            const { name, Icon } = APPS.find((one) => one.id === w.id)!;
            return (
              <Button
                key={w.id}
                id={taskId(w.id)}
                size="sm"
                variant={w === front ? 'primary' : 'quiet'}
                aria-pressed={w === front}
                onClick={() => (w === front && !spread ? minimise(w.id) : open(w.id))}
              >
                <Icon aria-hidden="true" className="size-4" />
                {name}
              </Button>
            );
          })}
        </nav>
      )}
      actions={(
        <>
        <Menu align="end" trigger={<Button size="sm" variant="quiet" className="max-md:hidden">Window</Button>}>
          {snapItem('Left half', 'left')}
          {snapItem('Right half', 'right')}
          {snapItem('Full size', 'full')}
          {snapItem('Own size', null)}
          <MenuSeparator />
          <MenuItem disabled={!front} onClick={tile}>Tile all</MenuItem>
        </Menu>
        <ActionCentre wallpaper={wallpaper} onWallpaper={hang} notifications={notifications} onAction={notify} onOpenApp={open} />
        </>
      )}
      // With no site around it there is no corner control to leave room for.
      className="bg-surface-base [[data-embed]_&]:[&>header]:pl-4 [&>header]:pr-4"
    >
      <Start running={windows.map((w) => w.id)} onOpen={open} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* `isolate`: however many windows have been raised, a menu opened over them is still on top. */}
        <div ref={area} className="relative isolate min-h-0 flex-1 overflow-hidden">
          <Wallpaper name={wallpaper} />
          <nav aria-label="Apps" className={cn('relative h-full overflow-y-auto p-3', spread && 'invisible')}>
            <ul className="m-0 grid list-none grid-cols-3 gap-1 p-0 md:w-24 md:grid-cols-1">
              {APPS.map(({ id, name, Icon }) => (
                <li key={id}>
                  <button
                    type="button"
                    id={iconId(id)}
                    onClick={() => open(id)}
                    className="flex w-full cursor-pointer flex-col items-center gap-1 border-0 bg-transparent py-1 text-sm text-content-primary hover:bg-surface-raised"
                  >
                    <span className="flex size-9 items-center justify-center border-2 border-edge-strong bg-surface-raised">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    {/* On its own ground, so that no line of the wallpaper runs through it. */}
                    <span className="bg-surface-base px-1">{name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {spread && <div aria-hidden="true" className="absolute inset-0 bg-surface-sunken opacity-90" />}
          {windows.map((w) => {
            const app = APPS.find((one) => one.id === w.id)!;
            return (
              <Window
                key={w.id}
                window={w}
                title={app.name}
                Icon={app.Icon}
                active={w === front}
                transform={spread?.find((one) => one.id === w.id)?.transform}
                onAction={send}
                onMinimise={() => minimise(w.id)}
                onClose={() => close(w.id)}
              >
                <Sample slug={w.id} title={app.name} onToast={(said) => notify({ type: 'add', app: w.id, at: CLOCK, ...said })} onLink={(link) => open(link.app, link.item)} />
              </Window>
            );
          })}
          {spread && <Overview spread={spread} frontId={front?.id} onPick={open} onLeave={leaveSpread} />}
        </div>
      </div>
    </ShellPage>
  );
}

/** Long enough that a drag, which sends on every frame, writes once: browsers limit how often an address may change. */
const SETTLE = 200;

/**
 * The windows, kept in `?open=` as they are, so that a desktop can be linked to and comes back on a reload.
 * None on the server, which knows neither the address nor the theme they are drawn in.
 */
function useWindows(hydrated: boolean) {
  const [windows, setWindows] = useState(() => (hydrated ? fromAddress() : []));
  // The newest state, for a drag that sends again before React has drawn the last.
  const latest = useRef(windows);
  const settling = useRef(0);

  // Left before it settled, the next page keeps its own address.
  useEffect(() => () => window.clearTimeout(settling.current), []);

  const send = useCallback((action: WindowAction) => {
    const next = reduceWindows(latest.current, action);
    latest.current = next;
    setWindows(next);
    window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => {
      const url = new URL(location.href);
      url.searchParams.set('open', writeOpen(latest.current));
      history.replaceState(null, '', url);
    }, SETTLE);
  }, []);

  return [windows, send] as const;
}

const fromAddress = () => readOpen(new URLSearchParams(location.search).get('open'), APP_IDS) ?? openAll(FIRST_OPEN);

interface SampleProps {
  slug: string;
  title: string;
  onToast: (said: Said) => void;
  onLink: (link: AppLink) => void;
}

/** One sample, on its own. */
function Sample({ slug, title, onToast, onLink }: SampleProps) {
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  // Kept from the first render: a new `src` would load the app again and lose what is in it.
  const [src] = useState(() => {
    const { theme, weight } = document.documentElement.dataset;
    const query = new URLSearchParams({ embed: '1', ...(theme && { level: theme }), ...(weight && { weight }) });
    return `/${slug}/?${query}`;
  });
  // On every load, because an app that is reloaded is a new page.
  const listen = (event: SyntheticEvent<HTMLIFrameElement>) => {
    const page = event.currentTarget.contentDocument!;
    stop.current?.();
    const stops = [listenForToasts(page, onToast), listenForLinks(page, APP_IDS, onLink)];
    stop.current = () => stops.forEach((end) => end());
  };
  return <iframe id={frameId(slug)} src={src} title={title} onLoad={listen} className="block size-full border-0" />;
}
