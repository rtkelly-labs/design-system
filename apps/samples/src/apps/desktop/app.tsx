'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import {
  AppsIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  Button,
  ClipboardIcon,
  CommandPalette,
  ContextMenu,
  DesktopIcon,
  LEVELS,
  Menu,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  ShellPage,
  cn,
  useFileDrop,
  useIndexShell,
  useTheme,
} from '@rtkelly-labs/design-system';
import type { Command, ThemeLevel } from '@rtkelly-labs/design-system';
import { formatForDisplay, useHotkeys } from '@tanstack/react-hotkeys';
import { post, readFromApp } from '../../samples/bridge';
import type { FromApp, FromDesktop } from '../../samples/bridge';
import { listenForFiles } from '../../samples/files';
import { givesWay } from '../../samples/keys';
import { readAppLink } from '../../samples/links';
import { useEmbedded } from '../../samples/useEmbedded';
import { useWeight } from '../../samples/useWeight';
import { ActionCentre } from './ActionCentre';
import { APPS, APP_IDS, CLOCK, EARLIER, FIRST_OPEN, addressOf } from './data';
import type { DesktopApp } from './data';
import { Clipboard } from './Clipboard';
import type { ClipboardTab, Taker, Takes } from './Clipboard';
import { drop, keep, raise } from './copies';
import type { Copy } from './copies';
import { Dock, dockId } from './Dock';
import { KEYS } from './keys';
import { Overview } from './Overview';
import { reduceNotifications } from './notifications';
import { Start } from './Start';
import { NOWHERE, lastIn, leave, name, recent, refuse, step, visit } from './trail';
import type { Place, Trail } from './trail';
import { reduceTray, waiting } from './tray';
import { WALLPAPERS, Wallpaper, readWallpaper } from './Wallpaper';
import type { WallpaperName } from './Wallpaper';
import { Window, titleId } from './Window';
import { WindowItems } from './WindowItems';
import { frontWindow, openAll, readOpen, spreadOut, writeOpen } from './windows';
import type { Snap, Spread, WindowAction } from './windows';
import { asPlaced, isTiled, neighbour, readWorkspaces, reduceDesktop, startWith, tilesOf, windowsHere, workspaceOf, writeWorkspaces } from './workspaces';
import type { Desktop as Everything, DesktopAction, Direction } from './workspaces';

const never = () => () => {};
const taskId = (id: string) => `task-${id}`;
const iconId = (id: string) => `icon-${id}`;
const nameOf = ({ app, item, title }: Place) => title ?? item ?? APPS.find((one) => one.id === app)!.name;
const SHOW_ALL = 'show-all';
const frameId = (id: string) => `frame-${id}`;
const workspaceId = (at: number) => `workspace-${at + 1}`;
/** The first of these that is on the screen: the dock and the icons stand in for each other by width. */
const focus = (...ids: string[]) => ids.map((id) => document.getElementById(id)).find((one) => one?.checkVisibility())?.focus();
/** One step of the first tile's width. */
const WIDER = 0.05;
const PLACE: Record<Direction, Snap | null> = { left: 'left', right: 'right', up: 'full', down: null };

/**
 * Every sample as a window on one desktop.
 *
 * Each window is an iframe of a sample with `?embed=1`, because the samples
 * are pages: their breakpoints, their `vh` and their dialogs all measure the
 * browser window. In an iframe the window is that browser window, so a narrow
 * one gets the phone's layout and a dialog dims only its own app. Rendered
 * straight into the desktop, a narrow window would keep the wide layout.
 *
 * What it costs: a dialog cannot be larger than its window, and the desktop
 * does not hear keys pressed inside an app, so an app sends on the ones that
 * are the desktop's. What crosses over is messages, so an app can be on
 * another site: `src/samples/bridge.ts` is all of them.
 */
export default function DesktopSample({ pageOf = addressOf }: DesktopProps) {
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  return <Desktop key={String(hydrated)} hydrated={hydrated} pageOf={pageOf} />;
}

interface DesktopProps {
  /** What a window loads for an app, where that is not the address links to it have. */
  pageOf?: (app: DesktopApp) => string;
}

function Desktop({ hydrated, pageOf }: Required<DesktopProps> & { hydrated: boolean }) {
  const [area, setArea] = useState<HTMLDivElement | null>(null);
  const [desktop, send] = useEverything(hydrated);
  const { windows, workspaces, at } = desktop;
  const here = windowsHere(desktop);
  const tiles = tilesOf(desktop);
  const tiled = isTiled(desktop);
  // With no site around it there is no index to open.
  const embedded = useEmbedded();
  const site = useIndexShell();
  const shell = embedded ? null : site;
  const theme = useTheme();
  const [palette, setPalette] = useState(false);
  const [notifications, notify] = useReducer(reduceNotifications, EARLIER);
  const [wallpaper, setWallpaper] = useState(() => readWallpaper(hydrated ? new URLSearchParams(location.search).get('wallpaper') : null));
  // Every window at once, or `null`.
  const [spread, setSpread] = useState<readonly Spread[] | null>(null);
  // Left with nothing picked, so focus goes back to what opened it and not to the page.
  const leaveSpread = useCallback(() => {
    setSpread(null);
    focus(SHOW_ALL);
  }, []);
  const front = frontWindow(here);
  const [trail, setTrail] = useState(NOWHERE);
  /** What each app was asked to show last, as an object of its own each time, since the same thing can be asked for twice. */
  const [asked, setAsked] = useState<Readonly<Record<string, Asked | undefined>>>({});
  const [tray, changeTray] = useReducer(reduceTray, []);
  const [copies, setCopies] = useState<readonly Copy[]>([]);
  /** The half of the clipboard that is open. */
  const [clipboard, setClipboard] = useState<ClipboardTab | null>(null);
  /** The names of folders that were dropped, which cannot be sent. */
  const [folders, setFolders] = useState<readonly string[]>([]);
  /** Where files would go in each app, for the apps that have said. */
  const [takes, setTakes] = useState<Readonly<Record<string, Takes | null>>>({});
  const addFiles = (files: File[], left: readonly string[] = []) => {
    setFolders(left);
    changeTray({ type: 'add', files });
    setClipboard('files');
  };
  const { over, dropProps } = useFileDrop({ multiple: true, onFiles: (files, refused) => addFiles(files, refused.map((one) => one.file.name)) });
  const addDropped = useEffectEvent(addFiles);
  // Beside the area too, on the bar or on a drawer over it.
  useEffect(() => listenForFiles(document, (files, left) => addDropped(files, left)), []);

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
      <Button size="icon" variant="quiet" className="max-lg:hidden" aria-label={to ? `${label} to ${nameOf(to)}` : label} disabled={!to} onClick={() => go(by)}>
        <Icon size="sm" />
      </Button>
    );
  };
  const minimise = (id: string) => {
    flushSync(() => send({ type: 'minimise', id }));
    focus(dockId(id), taskId(id));
  };
  const close = (id: string) => {
    const next = frontWindow(here.filter((w) => w.id !== id));
    flushSync(() => {
      // It was laid out with this window in it.
      setSpread(null);
      send({ type: 'close', id });
      // Opened again it is a new page, which has not been asked for anything.
      setAsked((all) => ({ ...all, [id]: undefined }));
      setTakes((all) => ({ ...all, [id]: null }));
      setTrail((now) => leave(now, id));
    });
    if (next) focus(titleId(next.id));
    else focus(dockId(id), iconId(id));
  };
  const hang = (name: WallpaperName) => {
    setWallpaper(name);
    const url = new URL(location.href);
    url.searchParams.set('wallpaper', name);
    history.replaceState(null, '', url);
  };
  const measure = () => ({ width: area!.clientWidth, height: area!.clientHeight });
  /** The overview shows the windows as they were placed when it was opened, so it goes first. */
  const arrange = (action: DesktopAction) => {
    setSpread(null);
    send(action);
  };
  /** A window that is moved by hand, or to a half, takes its workspace out of tiles. */
  const onWindow = (action: WindowAction) => {
    if (tiles.has(action.id) && (action.type === 'place' || (action.type === 'snap' && action.snap && action.snap !== 'full'))) {
      send({ type: 'float', area: measure() });
    }
    send(action);
  };
  const snap = (id: string, to: Snap | null) => {
    show(id);
    onWindow({ type: 'snap', id, snap: to });
  };
  const items = { onSnap: snap, onMinimise: minimise, onClose: close };
  const sendFiles = ({ id, name: app, into, give }: Taker) => {
    // First, so that the desktop is no longer `inert` when the window takes focus.
    flushSync(() => setClipboard(null));
    give(waiting(tray));
    changeTray({ type: 'send', to: `${into} in ${app}` });
    open(id);
  };
  const takers = APPS.flatMap(({ id, name: app }): Taker[] => {
    const to = windows.some((w) => w.id === id) && takes[id];
    return to ? [{ id, name: app, ...to }] : [];
  });
  const left = waiting(tray).length;
  const tile = () => arrange({ type: tiled ? 'float' : 'tile' });
  const toggleSpread = () => setSpread(spread ? null : spreadOut(asPlaced(desktop, measure()), measure(), !matchMedia('(min-width: 48rem)').matches));

  /** For the keyboard, which goes on into the window that is now in front, so that its app hears what is typed next. */
  const act = (action: DesktopAction | null) => {
    if (!action) return;
    const next = flushSync(() => {
      setSpread(null);
      return send(action);
    });
    const to = frontWindow(windowsHere(next));
    if (to) focus(frameId(to.id));
    else focus(workspaceId(next.at), SHOW_ALL);
  };
  const goTo = (way: Direction): DesktopAction | null => {
    const to = neighbour(desktop, measure(), way);
    return to ? { type: 'raise', id: to.id } : null;
  };
  /** Changes places with the next tile. A window that floats goes to that half, to full size or back to its own. */
  const move = (way: Direction): DesktopAction | null => {
    if (!front) return null;
    if (!tiled) return { type: 'snap', id: front.id, snap: PLACE[way] };
    const to = neighbour(desktop, measure(), way);
    return to ? { type: 'swap', id: front.id, with: to.id } : null;
  };
  const ways: Direction[] = ['left', 'right', 'up', 'down'];
  /** What each key does, by its id in `KEYS`. One that is not here cannot be used now. */
  const does: Record<string, (() => void) | false | undefined> = {
    keys: () => setPalette(true),
    overview: here.length > 0 && toggleSpread,
    desktop: front && (() => act({ type: 'show-desktop' })),
    clipboard: () => setClipboard('copied'),
    tile: here.length > 0 && (() => act({ type: tiled ? 'float' : 'tile' })),
    wider: tiles.size > 1 && (() => act({ type: 'split', by: WIDER })),
    narrower: tiles.size > 1 && (() => act({ type: 'split', by: -WIDER })),
    full: front && (() => act({ type: 'snap', id: front.id, snap: front.snap === 'full' ? null : 'full' })),
    minimise: front && (() => act({ type: 'minimise', id: front.id })),
    close: front && (() => {
      const next = frontWindow(here.filter((w) => w.id !== front.id));
      close(front.id);
      if (next) focus(frameId(next.id));
      else focus(workspaceId(at), SHOW_ALL);
    }),
    ...Object.fromEntries(ways.flatMap((way) => [
      [way, here.length > 0 && (() => act(goTo(way)))],
      [`move-${way}`, front && (() => act(move(way)))],
    ])),
    ...Object.fromEntries(workspaces.flatMap((_, to) => [
      [`go-${to + 1}`, () => act({ type: 'go', to })],
      [`send-${to + 1}`, front && to !== at && (() => act({ type: 'send', id: front.id, to }))],
    ])),
  };
  // Not under a dialog or the index, whose page behind them nobody can see change.
  const listening = !palette && clipboard === null && !shell?.open;
  const press = (key: string) => {
    const id = KEYS.find((one) => one.hotkey === key)?.id;
    if (id && listening) (does[id] || undefined)?.();
  };
  useHotkeys(KEYS.map(({ hotkey }) => ({
    hotkey,
    callback: (event) => { if (!event.repeat) press(hotkey); },
    options: { ignoreInputs: givesWay(hotkey), enabled: listening },
  })));
  // A step later: until the list has gone, focus goes back to what had it before.
  const command = (one: Omit<Command, 'onSelect'>, run: () => void): Command => ({ ...one, onSelect: () => void setTimeout(run) });
  const keyed = KEYS.filter(({ id }) => id !== 'keys').map(({ id, hotkey, label, group }) => command(
    { id, label, group, shortcut: [formatForDisplay(hotkey)], disabled: !does[id] },
    () => (does[id] || undefined)?.(),
  ));
  const commands: Command[] = [
    ...keyed.filter((one) => one.group !== 'Desktop'),
    // Before the desktop's own, so that "board" and Enter is the board and not the clipboard.
    ...APPS.map(({ id, name: app, Icon }) => command({ id: `open-${id}`, label: `Open ${app}`, group: 'Apps', icon: <Icon size="sm" /> }, () => {
      open(id);
      focus(frameId(id));
    })),
    ...keyed.filter((one) => one.group === 'Desktop'),
    ...theme.levels.map((level) => command({ id: `theme-${level}`, label: `${LEVELS[level].label} theme`, group: 'Look', keywords: 'dark light colours' }, () => theme.setLevel(level as ThemeLevel))),
    ...WALLPAPERS.map(({ value, label }) => command({ id: `wallpaper-${value}`, label: `${label} wallpaper`, group: 'Look', keywords: 'background' }, () => hang(value))),
  ];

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
          <Button id={SHOW_ALL} size="icon" variant="quiet" aria-label="Show all windows" aria-pressed={spread !== null} disabled={here.length === 0} onClick={toggleSpread}>
            <AppsIcon size="sm" />
          </Button>
          <ul aria-label="Workspaces" className="m-0 flex list-none gap-1 p-0 max-md:hidden">
            {workspaces.map(({ ids }, to) => (
              <li key={to}>
                <Button
                  id={workspaceId(to)}
                  size="icon"
                  variant={to === at ? 'primary' : 'quiet'}
                  aria-label={`Workspace ${to + 1}, ${ids.length === 1 ? '1 window' : `${ids.length} windows`}`}
                  aria-current={to === at ? 'true' : undefined}
                  onClick={() => arrange({ type: 'go', to })}
                  className="relative"
                >
                  {to + 1}
                  {ids.length > 0 && <span aria-hidden="true" className="absolute inset-x-2 bottom-1 h-0.5 bg-current" />}
                </Button>
              </li>
            ))}
          </ul>
          {/* Where there is no room for the dock. */}
          {here.map((w) => {
            const { name: app, Icon } = APPS.find((one) => one.id === w.id)!;
            return (
              <ContextMenu
                key={w.id}
                label={`${app} window`}
                trigger={(
                  <Button
                    id={taskId(w.id)}
                    size="sm"
                    variant={w === front ? 'primary' : 'quiet'}
                    aria-pressed={w === front}
                    onClick={() => (w === front && !spread ? minimise(w.id) : open(w.id))}
                    className="md:hidden"
                  >
                    <Icon size="sm" />
                    {app}
                  </Button>
                )}
              >
                <WindowItems window={w} {...items} />
              </ContextMenu>
            );
          })}
        </nav>
      )}
      actions={(
        <>
        <Menu align="end" trigger={<Button size="sm" variant="quiet" className="max-md:hidden">Window</Button>}>
          <WindowItems window={front} {...items} />
          <MenuSeparator />
          <MenuItem disabled={!front} onClick={tile}>{tiled ? 'Let them float' : 'Tile all'}</MenuItem>
          <MenuSeparator />
          {workspaces.map((_, to) => (
            <MenuItem key={to} disabled={!front || to === at} onClick={() => front && arrange({ type: 'send', id: front.id, to })}>{`To workspace ${to + 1}`}</MenuItem>
          ))}
        </Menu>
        <Button size="sm" variant="quiet" aria-label="Commands and keys" className="max-md:hidden" onClick={() => setPalette(true)}>
          {formatForDisplay('Alt+K')}
        </Button>
        <Button size="sm" variant="quiet" aria-label={`Clipboard, ${left} ${left === 1 ? 'file' : 'files'} waiting`} onClick={() => setClipboard(left > 0 ? 'files' : 'copied')}>
          <ClipboardIcon size="sm" />
          {left > 0 && <span className="text-accent-primary">{left}</span>}
        </Button>
        <ActionCentre wallpaper={wallpaper} onWallpaper={hang} notifications={notifications} onAction={notify} onOpenApp={open} />
        </>
      )}
      // With no site around it there is no corner control to leave room for.
      className="bg-surface-base [[data-embed]_&]:[&>header]:pl-4 [&>header]:pr-4"
    >
      <Start running={windows.map((w) => w.id)} recent={recentPlaces} onOpen={open} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* `isolate`: however many windows have been raised, a menu opened over them is still on top. */}
        <ContextMenu
          label="Desktop"
          trigger={(
            <div ref={setArea} {...dropProps} className="relative isolate min-h-0 flex-1 overflow-clip">
              <Wallpaper name={wallpaper} />
              <nav aria-label="Apps" className={cn('relative h-full overflow-y-auto p-3 md:hidden', spread && 'invisible')}>
                <ul className="m-0 grid list-none grid-cols-3 gap-1 p-0">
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
                    tile={tiles.get(w.id)}
                    away={!here.includes(w)}
                    transform={spread?.find((one) => one.id === w.id)?.transform}
                    onAction={onWindow}
                    {...items}
                  >
                    <App
                      app={app}
                      page={pageOf(app)}
                      asked={asked[w.id]}
                      onCopied={(copy) => setCopies((all) => keep(all, copy))}
                      onFiles={(files) => addFiles(files)}
                      onTakes={(to) => setTakes((all) => ({ ...all, [w.id]: to }))}
                      onKey={press}
                      onSaid={(said) => notify({ ...said, type: 'add', app: w.id, at: CLOCK })}
                      onOpen={open}
                      onRefused={({ item, before }) => setTrail((now) => refuse(now, before, { app: w.id, item }))}
                      onPlace={(place, answer) => setTrail((now) => (answer ? name(now, place) : visit(now, place)))}
                    />
                  </Window>
                );
              })}
              {!spread && (
                <Dock
                  windows={here}
                  front={front}
                  elsewhere={(id) => {
                    const one = workspaceOf(desktop, id);
                    return one === -1 || one === at ? undefined : one + 1;
                  }}
                  covered={here.some((w) => !w.minimised && (tiled || w.snap !== null))}
                  onPick={(id) => (id === front?.id ? minimise(id) : open(id))}
                  onAll={shell ? () => shell.setOpen(true) : undefined}
                  {...items}
                />
              )}
              {over && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-top flex items-center justify-center border-4 border-accent-primary">
                  <span className="border-2 border-edge-strong bg-surface-raised px-4 py-2 font-display font-bold">Drop to keep on the clipboard</span>
                </div>
              )}
              {spread && <Overview spread={spread} frontId={front?.id} onPick={open} onLeave={leaveSpread} />}
            </div>
          )}
        >
          <MenuItem onClick={() => setClipboard('copied')}>Clipboard</MenuItem>
          <MenuItem onClick={() => setClipboard('files')}>Add files</MenuItem>
          <MenuSeparator />
          <MenuItem disabled={!front} onClick={tile}>{tiled ? 'Let the windows float' : 'Tile all windows'}</MenuItem>
          <MenuItem disabled={here.length === 0} onClick={toggleSpread}>Show all windows</MenuItem>
          <MenuItem disabled={!front} onClick={() => arrange({ type: 'show-desktop' })}>Show the desktop</MenuItem>
          <MenuSeparator />
          <MenuRadioGroup label="Wallpaper" value={wallpaper} onValueChange={(next) => hang(next as WallpaperName)}>
            {WALLPAPERS.map(({ value, label }) => <MenuRadioItem key={value} value={value}>{label}</MenuRadioItem>)}
          </MenuRadioGroup>
        </ContextMenu>
        <CommandPalette open={palette} onOpenChange={setPalette} commands={commands} title="Commands and keys" placeholder="Find a command, an app or a key" />
        <Clipboard
          tab={clipboard}
          onTab={setClipboard}
          copies={copies}
          onCopy={(copy) => setCopies((all) => raise(all, copy))}
          onDrop={(text) => setCopies((all) => drop(all, text))}
          nameOf={nameOf}
          onOpen={({ app, item }) => {
            flushSync(() => setClipboard(null));
            open(app, item);
          }}
          tray={tray}
          folders={folders}
          takers={takers}
          onAdd={addFiles}
          onAction={changeTray}
          onSend={sendFiles}
        />
      </div>
    </ShellPage>
  );
}

/** Long enough that a drag, which sends on every frame, writes once: browsers limit how often an address may change. */
const SETTLE = 200;

/**
 * The windows, kept in `?open=` and `?workspaces=` as they are, so that a desktop can be linked to and comes back on a reload.
 * None on the server, which knows neither the address nor the theme they are drawn in.
 */
function useEverything(hydrated: boolean) {
  const [desktop, setDesktop] = useState(() => (hydrated ? fromAddress() : startWith([])));
  // The newest state, for a drag that sends again before React has drawn the last.
  const latest = useRef(desktop);
  const settling = useRef(0);

  // Left before it settled, the next page keeps its own address.
  useEffect(() => () => window.clearTimeout(settling.current), []);

  const send = useCallback((action: DesktopAction) => {
    const next = reduceDesktop(latest.current, action);
    latest.current = next;
    setDesktop(next);
    window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => {
      const url = new URL(location.href);
      url.searchParams.set('open', writeOpen(latest.current.windows));
      const placed = writeWorkspaces(latest.current);
      if (placed) url.searchParams.set('workspaces', placed);
      else url.searchParams.delete('workspaces');
      history.replaceState(null, '', url);
    }, SETTLE);
    return next;
  }, []);

  return [desktop, send] as const;
}

function fromAddress(): Everything {
  const address = new URLSearchParams(location.search);
  return readWorkspaces(address.get('workspaces'), readOpen(address.get('open'), APP_IDS) ?? openAll(FIRST_OPEN));
}

interface Asked {
  item: string;
  /** Where everything was then, to go back to if the app will not. */
  before: Trail;
}

interface AppProps {
  app: DesktopApp;
  /** What its window loads. */
  page: string;
  asked?: Asked;
  onCopied: (copy: Copy) => void;
  /** Files dropped on it that it had no use for. */
  onFiles: (files: File[]) => void;
  onTakes: (to: Takes | null) => void;
  /** One of the desktop's keys, pressed in it. */
  onKey: (key: string) => void;
  onSaid: (said: Extract<FromApp, { type: 'notify' }>) => void;
  onOpen: (id: string, item?: string) => void;
  onRefused: (asked: Asked) => void;
  /** What the app has gone to, and whether that is only what it was asked for. */
  onPlace: (place: Place, answer: boolean) => void;
}

/** One app, on its own. */
function App({ app, page, asked, onCopied, onFiles, onTakes, onKey, onSaid, onOpen, onRefused, onPlace }: AppProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const started = useRef(false);
  const { level } = useTheme();
  const [weight] = useWeight();
  // What the app has yet to answer, oldest first. An answer is not somewhere new.
  const awaited = useRef<Asked[]>([]);
  // Kept from the first render: a new `src` would load the app again and lose what is in it.
  const [src] = useState(() => {
    const { theme, weight: drawn } = document.documentElement.dataset;
    const url = new URL(page);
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
        onTakes(null);
        awaited.current = [];
        tell({ type: 'apps', hrefs: APPS.map(addressOf) });
        tell({ type: 'look', theme: level, weight });
        tell({ type: 'keys', keys: KEYS.map((one) => one.hotkey) });
        return ask();
      case 'key':
        return onKey(message.key);
      case 'notify':
        return onSaid(message);
      case 'copied':
        return onCopied({ text: message.text, from: { app: app.id, item: message.item, title: message.title } });
      case 'takes':
        return onTakes(message.into === null ? null : { into: message.into, give: (files) => post(frame.current!.contentWindow!, new URL(src).origin, { type: 'files', files }) });
      case 'files':
        return onFiles(message.files);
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

  return <iframe ref={frame} id={frameId(app.id)} src={src} title={app.name} className="block size-full border-0" />;
}
