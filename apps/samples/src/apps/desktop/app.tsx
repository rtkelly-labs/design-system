'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import {
  AppsIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  Button,
  DesktopIcon,
  Menu,
  MenuItem,
  MenuSeparator,
  ShellPage,
  cn,
  useTheme,
} from '@rtkelly-labs/design-system';
import { post, readFromApp } from '../../samples/bridge';
import type { FromApp, FromDesktop } from '../../samples/bridge';
import { readAppLink } from '../../samples/links';
import { useWeight } from '../../samples/useWeight';
import { ActionCentre } from './ActionCentre';
import { APPS, APP_IDS, CLOCK, EARLIER, FIRST_OPEN, addressOf } from './data';
import type { DesktopApp } from './data';
import { Overview } from './Overview';
import { reduceNotifications } from './notifications';
import { Start } from './Start';
import { NOWHERE, lastIn, leave, name, recent, refuse, step, visit } from './trail';
import type { Place, Trail } from './trail';
import { Wallpaper, readWallpaper } from './Wallpaper';
import type { WallpaperName } from './Wallpaper';
import { Window, titleId } from './Window';
import { frontWindow, openAll, readOpen, reduceWindows, spreadOut, writeOpen } from './windows';
import type { Snap, Spread, WindowAction } from './windows';

const never = () => () => {};
const taskId = (id: string) => `task-${id}`;
const iconId = (id: string) => `icon-${id}`;
const nameOf = ({ app, item, title }: Place) => title ?? item ?? APPS.find((one) => one.id === app)!.name;
const SHOW_ALL = 'show-all';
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
 * dialog cannot be larger than its window. What crosses over is messages, so
 * an app can be on another site: `src/samples/bridge.ts` is all of them.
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
  // Left with nothing picked, so focus goes back to what opened it and not to the page.
  const leaveSpread = useCallback(() => {
    setSpread(null);
    focus(SHOW_ALL);
  }, []);
  const front = frontWindow(windows);
  const [trail, setTrail] = useState(NOWHERE);
  /** What each app was asked to show last, as an object of its own each time, since the same thing can be asked for twice. */
  const [asked, setAsked] = useState<Readonly<Record<string, Asked | undefined>>>({});

  // Focus follows what the person did, and goes nowhere when a link opens the windows.
  const show = useCallback((id: string, item?: string) => {
    flushSync(() => {
      setSpread(null);
      send({ type: 'open', id });
      // The app is not loaded again, so it keeps its filters and its drafts.
      if (item) setAsked((all) => ({ ...all, [id]: { item, before: trail } }));
    });
    focus(titleId(id));
  }, [send, trail]);
  const open = useCallback((id: string, item?: string) => {
    show(id, item);
    setTrail((now) => visit(now, item ? { app: id, item } : lastIn(now, id)));
  }, [show, setTrail]);
  const go = (by: -1 | 1) => {
    const next = step(trail, by);
    const place = next.places[next.at]!;
    show(place.app, place.item);
    setTrail(next);
  };
  const goButton = (by: -1 | 1, label: string, Icon: typeof ArrowLeftIcon) => {
    const to = trail.places[trail.at + by];
    return (
      <Button size="icon" variant="quiet" className="max-md:hidden" aria-label={to ? `${label} to ${nameOf(to)}` : label} disabled={!to} onClick={() => go(by)}>
        <Icon size="sm" />
      </Button>
    );
  };
  const minimise = (id: string) => {
    flushSync(() => send({ type: 'minimise', id }));
    focus(taskId(id));
  };
  const close = (id: string) => {
    const next = frontWindow(windows.filter((w) => w.id !== id));
    flushSync(() => {
      // It was laid out with this window in it.
      setSpread(null);
      send({ type: 'close', id });
      // Opened again it is a new page, which has not been asked for anything.
      setAsked((all) => ({ ...all, [id]: undefined }));
      setTrail((now) => leave(now, id));
    });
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

  const recentPlaces = useMemo(() => recent(trail), [trail]);

  return (
    <ShellPage
      title="Desktop"
      layout="panes"
      context={(
        <nav aria-label="Open windows" data-control-size="sm" className="flex items-center gap-control">
          {goButton(-1, 'Back', ArrowLeftIcon)}
          {goButton(1, 'Forward', ArrowRightIcon)}
          <Button size="icon" variant="quiet" aria-label="Show the desktop" disabled={!front} onClick={() => {
            setSpread(null);
            send({ type: 'show-desktop' });
          }}>
            <DesktopIcon size="sm" />
          </Button>
          <Button id={SHOW_ALL} size="icon" variant="quiet" aria-label="Show all windows" aria-pressed={spread !== null} disabled={windows.length === 0} onClick={toggleSpread}>
            <AppsIcon size="sm" />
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
                <Icon size="sm" />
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
      <Start running={windows.map((w) => w.id)} recent={recentPlaces} onOpen={open} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* `isolate`: however many windows have been raised, a menu opened over them is still on top. */}
        <div ref={area} className="relative isolate min-h-0 flex-1 overflow-clip">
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
                      <Icon size="md" />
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
                <App
                  app={app}
                  asked={asked[w.id]}
                  onSaid={(said) => notify({ ...said, type: 'add', app: w.id, at: CLOCK })}
                  onOpen={open}
                  onRefused={({ item, before }) => setTrail((now) => refuse(now, before, { app: w.id, item }))}
                  onPlace={(place, answer) => setTrail((now) => (answer ? name(now, place) : visit(now, place)))}
                />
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

interface Asked {
  item: string;
  /** Where everything was then, to go back to if the app will not. */
  before: Trail;
}

interface AppProps {
  app: DesktopApp;
  asked?: Asked;
  onSaid: (said: Extract<FromApp, { type: 'notify' }>) => void;
  onOpen: (id: string, item?: string) => void;
  onRefused: (asked: Asked) => void;
  /** What the app has gone to, and whether that is only what it was asked for. */
  onPlace: (place: Place, answer: boolean) => void;
}

/** One app, on its own. */
function App({ app, asked, onSaid, onOpen, onRefused, onPlace }: AppProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const started = useRef(false);
  const { level } = useTheme();
  const [weight] = useWeight();
  // What the app has yet to answer, oldest first. An answer is not somewhere new.
  const awaited = useRef<Asked[]>([]);
  // Kept from the first render: a new `src` would load the app again and lose what is in it.
  const [src] = useState(() => {
    const { theme, weight: drawn } = document.documentElement.dataset;
    const url = new URL(addressOf(app));
    for (const [name, value] of Object.entries({ embed: '1', level: theme, weight: drawn })) if (value) url.searchParams.set(name, value);
    return url.href;
  });

  const tell = useEffectEvent((message: FromDesktop) => post(frame.current!.contentWindow!, new URL(src).origin, message));
  const ask = useEffectEvent(() => {
    if (!asked) return;
    awaited.current.push(asked);
    tell({ type: 'item', item: asked.item });
  });
  const hear = useEffectEvent((message: FromApp) => {
    switch (message.type) {
      case 'ready':
        // Every time, because an app that is loaded again is a new page.
        started.current = true;
        awaited.current = [];
        tell({ type: 'apps', hrefs: APPS.map(addressOf) });
        tell({ type: 'look', theme: level, weight });
        return ask();
      case 'notify':
        return onSaid(message);
      case 'refused': {
        const question = awaited.current.find((one) => one.item === message.item);
        return question && onRefused(question);
      }
      case 'done':
        // It answers in the order it was asked.
        awaited.current.splice(0, awaited.current.findIndex((one) => one.item === message.item) + 1);
        return;
      case 'at': {
        const { item, title } = message;
        const answer = awaited.current.some((one) => one.item === item);
        // Gone to by hand, so an answer still to come takes the app somewhere new again.
        if (!answer) awaited.current = [];
        return onPlace({ app: app.id, item, title }, answer);
      }
      case 'open': {
        const link = readAppLink(message.href, APPS.map(addressOf));
        if (link) onOpen(APPS.find((one) => addressOf(one) === link.app)!.id, link.item);
      }
    }
  });
  useEffect(() => {
    const { origin } = new URL(src);
    const listen = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== origin) return;
      const message = readFromApp(event.data);
      if (message) hear(message);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [src]);
  // Before it has started there is nobody to tell.
  useEffect(() => {
    if (started.current) tell({ type: 'look', theme: level, weight });
  }, [level, weight]);
  useEffect(() => {
    if (started.current) ask();
  }, [asked]);

  return <iframe ref={frame} src={src} title={app.name} className="block size-full border-0" />;
}
