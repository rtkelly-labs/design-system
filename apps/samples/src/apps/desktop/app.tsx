'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import {
  AppShell,
  AppsIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BellIcon,
  Button,
  ClipboardIcon,
  CommandPalette,
  ContextMenu,
  DesktopIcon,
  DisplayPanel,
  LEVELS,
  Menu,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  ShellPage,
  SlidersIcon,
  cn,
  isThemeLevel,
  useA11y,
  useFileDrop,
  useAppShell,
  useTheme,
} from '@rtkelly-labs/design-system';
import type { AppShellGroup, AppShellSetting, Command, ThemeLevel } from '@rtkelly-labs/design-system';
import { formatForDisplay, useHotkeys } from '@tanstack/react-hotkeys';
import { post, readFromApp } from '../../samples/bridge';
import type { FromApp, FromDesktop } from '../../samples/bridge';
import { listenForFiles } from '../../samples/files';
import { givesWay } from '../../samples/keys';
import { listenForLinks, readAppLink } from '../../samples/links';
import { useEmbedded } from '../../samples/useEmbedded';
import { PageSettingContext, usePageSetting } from '../../samples/usePageSetting';
import { useWeight, useWeightSetting } from '../../samples/useWeight';
import { ActionCentre } from './ActionCentre';
import type { AppBar } from './Start';
import { APPS, APP_IDS, CLOCK, DISPLAY, EARLIER, FIRST_OPEN, addressOf, titleOf } from './data';
import type { DesktopApp } from './data';
import { Clipboard } from './Clipboard';
import type { ClipboardTab, Taker, Takes } from './Clipboard';
import { byHand, commandsOf } from './commands';
import { drop, keep, raise } from './copies';
import type { Copy } from './copies';
import { Dock, dockId } from './Dock';
import { KEYS } from './keys';
import { Overview } from './Overview';
import { reduceNotifications } from './notifications';
import { Start, tabId } from './Start';
import { BAR, isUpright, screenOf } from './screen';
import { layoutNow, useScreen } from './useScreen';
import { NOWHERE, lastIn, leave, name, recent, refuse, step, visit } from './trail';
import type { Place, Trail } from './trail';
import { reduceTray, waiting } from './tray';
import { WALLPAPERS, Wallpaper, readWallpaper } from './Wallpaper';
import type { WallpaperName } from './Wallpaper';
import { Window, titleId } from './Window';
import { WindowItems } from './WindowItems';
import { frontWindow, openAll, readOpen, spreadOut, writeOpen } from './windows';
import type { Snap } from './windows';
import { asPlaced, isTiled, placesOf, readWorkspaces, reduceDesktop, startWith, windowsHere, windowsIn, writeWorkspaces } from './workspaces';
import type { Desktop as Everything, DesktopAction, WindowAction } from './workspaces';

const never = () => () => {};
const iconId = (id: string) => `icon-${id}`;
const nameOf = ({ app, item, title }: Place) => title ?? item ?? APPS.find((one) => one.id === app)!.name;
const SHOW_ALL = 'show-all';
const frameId = (id: string) => `frame-${id}`;
const workspaceId = (at: number) => `workspace-${at + 1}`;
/** The first of these that is on the screen: which there are goes by the layout. */
const focus = (...ids: string[]) => ids.map((id) => document.getElementById(id)).find((one) => one?.checkVisibility())?.focus();

/**
 * Every sample as a window on one desktop.
 *
 * Each window is an iframe of a sample with `?embed=window`, because the samples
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
  const embedded = useEmbedded();
  const sited = useAppShell() !== null && !embedded;
  const [own, setOwn] = useState<AppShellSetting | null>(null);
  const weight = useWeightSetting();
  const desktop = <Desktop key={String(hydrated)} hydrated={hydrated} sited={sited} pageOf={pageOf} />;
  // On a phone the shell's menu is the dock, so with no site around it the desktop has a shell of its own.
  return sited ? desktop : (
    <AppShell
      label="Desktop menu"
      groups={NO_PAGES}
      shortcut={false}
      settings={own ? [weight, own] : [weight]}
      className="[&:not(:has([data-phone]))>[data-slot=app-shell-corner]]:hidden"
    >
      <PageSettingContext value={setOwn}>{desktop}</PageSettingContext>
    </AppShell>
  );
}

/** The bar of a phone on its side, which has width to spare and no height: down the edge, under the corner. */
const ON_ITS_SIDE = 'landscape:flex-row landscape:[&>header]:h-full landscape:[&>header]:w-14 landscape:[&>header]:flex-col landscape:[&>header]:px-0 '
  + 'landscape:[&>header]:pt-17 landscape:[&>header]:border-b-0! landscape:[&>header]:border-r strong:landscape:[&>header]:border-r-2 landscape:[&_h1]:sr-only landscape:[&>header>*]:ml-0';

const NO_PAGES: readonly AppShellGroup[] = [];

const DENSITIES = { system: 'Automatic', compact: 'Compact', standard: 'Standard', roomy: 'Roomy' } as const;

interface DesktopProps {
  /** What a window loads for an app, where that is not the address links to it have. */
  pageOf?: (app: DesktopApp) => string;
}

function Desktop({ hydrated, sited, pageOf }: Required<DesktopProps> & { hydrated: boolean; sited: boolean }) {
  const { layout, screen, ref: area } = useScreen();
  const phone = layout === 'phone';
  const [desktop, send] = useEverything(hydrated);
  const { windows, splits, at } = desktop;
  const here = windowsHere(desktop);
  const places = screen && placesOf(desktop, screen);
  const tiled = isTiled(desktop);
  const menu = useAppShell()!;
  const theme = useTheme();
  const reader = useA11y();
  const weight = useWeightSetting();
  const [palette, setPalette] = useState(false);
  const [notifications, notify] = useReducer(reduceNotifications, EARLIER);
  const [wallpaper, setWallpaper] = useState(() => readWallpaper(hydrated ? new URLSearchParams(location.search).get('wallpaper') : null));
  /** Whether every window is in view at once. */
  const [overview, setOverview] = useState(false);
  const spread = overview && screen && !phone && here.length > 0 ? spreadOut(asPlaced(desktop, screen), screen) : null;
  // Left with nothing picked, so focus goes back to what opened it and not to the page.
  const leaveOverview = useCallback(() => {
    setOverview(false);
    focus(SHOW_ALL);
  }, []);
  const front = frontWindow(here);
  const [trail, setTrail] = useState(NOWHERE);
  /** What each app was asked to show last, as an object of its own each time, since the same thing can be asked for twice. */
  const [asked, setAsked] = useState<Readonly<Record<string, Asked | undefined>>>({});
  const [tray, changeTray] = useReducer(reduceTray, []);
  const [copies, setCopies] = useState<readonly Copy[]>([]);
  /** Whether what the apps have said is open. */
  const [centre, setCentre] = useState(false);
  /** The half of the clipboard that is open. */
  const [clipboard, setClipboard] = useState<ClipboardTab | null>(null);
  /** The names of folders that were dropped, which cannot be sent. */
  const [folders, setFolders] = useState<readonly string[]>([]);
  /** What each app has in a bar of its own, which on a phone is drawn here. */
  const [bars, setBars] = useState<Readonly<Record<string, AppBar | null>>>({});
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
      setOverview(false);
      send({ type: 'open', id });
      // The app is not loaded again, so it keeps its filters and its drafts.
      if (item) setAsked((all) => ({ ...all, [id]: { item, before: trail } }));
    });
    focus(titleId(id), frameId(id));
  }, [send, trail]);
  const open = useCallback((id: string, item?: string) => {
    show(id, item);
    setTrail((now) => visit(now, item ? { app: id, item } : lastIn(now, id)));
  }, [show, setTrail]);
  // The settings page is an app here. A step later, when the panel its link is in has closed and given focus back.
  useEffect(() => listenForLinks(document, () => [addressOf(DISPLAY)], () => setTimeout(() => {
    menu.setOpen(false);
    open(DISPLAY.id);
  }), true), [menu, open]);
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
    focus(dockId(id), iconId(id));
  };
  const apply = (action: DesktopAction) => flushSync(() => {
    setOverview(false);
    if (action.type === 'close') {
      // Opened again it is a new page, which has not been asked for anything.
      setAsked((all) => ({ ...all, [action.id]: undefined }));
      setTakes((all) => ({ ...all, [action.id]: null }));
      setBars((all) => ({ ...all, [action.id]: null }));
      setTrail((now) => leave(now, action.id));
    }
    return send(action);
  });
  const close = (id: string) => {
    const next = frontWindow(windowsHere(apply({ type: 'close', id })));
    if (next) focus(titleId(next.id), frameId(next.id));
    else focus(dockId(id), iconId(id));
  };
  /** From the menu, which stays for the others, and is gone with the last. */
  const closeTab = (id: string) => {
    const { windows: left } = apply({ type: 'close', id });
    if (left.length > 0) focus(tabId((frontWindow(left) ?? left[0]!).id));
    else menu.setOpen(false);
  };
  const hang = useCallback((name: string) => {
    setWallpaper(name as WallpaperName);
    const url = new URL(location.href);
    url.searchParams.set('wallpaper', name);
    history.replaceState(null, '', url);
  }, []);
  const paper = useMemo<AppShellSetting>(() => ({ label: 'Wallpaper', value: wallpaper, choices: WALLPAPERS, onValueChange: hang }), [wallpaper, hang]);
  usePageSetting(paper);
  const arrange = (action: DesktopAction) => {
    setOverview(false);
    send(action);
  };
  const onWindow = (action: WindowAction) => byHand(desktop, action, screen!).forEach(send);
  const snap = (id: string, to: Snap | null) => {
    show(id);
    onWindow({ type: 'snap', id, snap: to });
  };
  const items = { onSnap: phone ? undefined : snap, onMinimise: minimise, onClose: close };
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
  const filesLeft = `${left} ${left === 1 ? 'file' : 'files'} waiting`;
  const openClipboard = useCallback(() => setClipboard(waiting(tray).length > 0 ? 'files' : 'copied'), [tray, setClipboard]);
  const showDesktop = useCallback(() => send({ type: 'show-desktop' }), [send]);
  const unread = notifications.filter((one) => one.unread).length;
  const tile = () => arrange({ type: tiled ? 'float' : 'tile' });
  const toggleOverview = () => setOverview(!spread);

  /** For the keyboard, which goes on into the window that is now in front, so that its app hears what is typed next. */
  const act = (action: DesktopAction | null) => {
    if (!action) return;
    const next = apply(action);
    const to = frontWindow(windowsHere(next));
    if (to) focus(frameId(to.id));
    else focus(workspaceId(next.at), iconId(APPS[0]!.id));
  };
  /** What each key does, by its id in `KEYS`. One that is not here cannot be used now. */
  const does: Readonly<Record<string, (() => void) | undefined>> = {
    keys: () => setPalette(true),
    clipboard: () => setClipboard('copied'),
    ...(!phone && here.length > 0 && { overview: toggleOverview }),
    ...Object.fromEntries(Object.entries(screen ? commandsOf(desktop, screen) : {}).map(([id, command]) => [id, () => act(command())])),
  };
  // Not under a dialog or the index, whose page behind them nobody can see change.
  const listening = !palette && !centre && clipboard === null && !menu.open;
  const press = (key: string) => {
    const id = KEYS.find((one) => one.hotkey === key)?.id;
    if (id && listening) does[id]?.();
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
    () => does[id]?.(),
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
    ...Object.entries(DENSITIES).map(([value, label]) => command({ id: `density-${value}`, label: `${label} density`, group: 'Look', keywords: 'space size touch' }, () => {
      const density = value as keyof typeof DENSITIES;
      reader.set('density', density);
      // The desktop as well, had it been given one of its own.
      if (reader.page) reader.setPage({ ...reader.page, density });
    })),
    ...WALLPAPERS.map(({ value, label }) => command({ id: `wallpaper-${value}`, label: `${label} wallpaper`, group: 'Look', keywords: 'background' }, () => hang(value))),
  ];

  const recentPlaces = useMemo(() => recent(trail), [trail]);

  return (
    <ShellPage
      title={phone && front ? bars[front.id]?.title ?? titleOf(APPS.find((one) => one.id === front.id)!) : 'Desktop'}
      layout="panes"
      context={!phone && (
        <nav aria-label="Open windows" data-control-size="sm" className="flex items-center gap-control">
          {goButton(-1, 'Back', ArrowLeftIcon)}
          {goButton(1, 'Forward', ArrowRightIcon)}
          <Button size="icon" variant="quiet" aria-label="Show the desktop" disabled={!front} onClick={() => {
            setOverview(false);
            send({ type: 'show-desktop' });
          }}>
            <DesktopIcon size="sm" />
          </Button>
          <Button id={SHOW_ALL} size="icon" variant="quiet" aria-label="Show all windows" aria-pressed={spread !== null} disabled={here.length === 0} onClick={toggleOverview}>
            <AppsIcon size="sm" />
          </Button>
          <ul aria-label="Workspaces" className="m-0 flex list-none gap-1 p-0">
            {splits.map((_, to) => {
              const { length } = windowsIn(desktop, to);
              return (
                <li key={to}>
                  <Button
                    id={workspaceId(to)}
                    size="icon"
                    variant={to === at ? 'primary' : 'quiet'}
                    aria-label={`Workspace ${to + 1}, ${length === 1 ? '1 window' : `${length} windows`}`}
                    aria-current={to === at ? 'true' : undefined}
                    onClick={() => arrange({ type: 'go', to })}
                    className="relative"
                  >
                    {to + 1}
                    {length > 0 && <span aria-hidden="true" className="absolute inset-x-2 bottom-1 h-0.5 bg-current" />}
                  </Button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      actions={(
        <>
          {!phone && (
            <>
              <Menu align="end" trigger={<Button size="sm" variant="quiet">Window</Button>}>
                <WindowItems window={front} {...items} />
                <MenuSeparator />
                <MenuItem disabled={!front} onClick={tile}>{tiled ? 'Let them float' : 'Tile all'}</MenuItem>
                <MenuSeparator />
                {splits.map((_, to) => (
                  <MenuItem key={to} disabled={!front || to === at} onClick={() => front && arrange({ type: 'send', id: front.id, to })}>{`To workspace ${to + 1}`}</MenuItem>
                ))}
              </Menu>
              <Button size="sm" variant="quiet" aria-label="Commands and keys" onClick={() => setPalette(true)}>
                {/* Not until the browser has it: the server cannot know a Mac, which writes it another way. */}
                {hydrated ? formatForDisplay('Alt+K') : 'Alt+K'}
              </Button>
              <Button size="sm" variant="quiet" aria-label={`Clipboard, ${filesLeft}`} onClick={openClipboard}>
                <ClipboardIcon size="sm" />
                {left > 0 && <span className="text-accent-primary">{left}</span>}
              </Button>
              <DisplayPanel align="end" settings={[weight, paper]} trigger={<Button size="icon" variant="quiet" aria-label="Display"><SlidersIcon size="sm" /></Button>} />
            </>
          )}
          <Button size={phone ? 'md' : 'sm'} variant="quiet" className={cn(phone && 'landscape:w-11 landscape:px-0')} aria-label={`Notifications, ${unread} unread. ${CLOCK}`} onClick={() => setCentre(true)}>
            <BellIcon size="sm" />
            {unread > 0 && <span className="text-accent-primary">{unread}</span>}
            {/* A phone has a clock of its own. */}
            {!phone && <span className="tabular-nums">{CLOCK}</span>}
          </Button>
        </>
      )}
      className={cn('bg-surface-base [&>header]:pr-4', phone ? ON_ITS_SIDE : !sited && '[&>header]:pl-4')}
      data-phone={phone ? '' : undefined}
    >
      <Start
        phone={phone}
        windows={windows}
        front={front}
        bar={front && bars[front.id]}
        recent={recentPlaces}
        files={left}
        onOpen={open}
        onClose={closeTab}
        onClipboard={openClipboard}
        onDesktop={showDesktop}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* `isolate`: however many windows have been raised, a menu opened over them is still on top. */}
        <ContextMenu
          label="Desktop"
          trigger={(
            <div ref={area} {...dropProps} className="relative isolate min-h-0 flex-1 overflow-clip">
              <Wallpaper name={wallpaper} />
              {phone && !front && (
                <nav aria-label="Apps" className="relative h-full overflow-y-auto p-3">
                  <ul className="m-0 grid list-none grid-cols-3 gap-1 p-0 landscape:grid-cols-5">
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
              )}
              {spread && <div aria-hidden="true" className="absolute inset-0 bg-surface-sunken opacity-90" />}
              {screen && windows.map((w) => {
                const app = APPS.find((one) => one.id === w.id)!;
                const small = spread?.find((one) => one.id === w.id);
                return (
                  <Window
                    key={w.id}
                    window={w}
                    title={titleOf(app)}
                    Icon={app.Icon}
                    active={w === front}
                    screen={screen}
                    drawn={small?.from ?? places?.get(w.id)}
                    transform={small?.transform}
                    onAction={onWindow}
                    {...items}
                  >
                    <App
                      app={app}
                      page={pageOf(app)}
                      asked={asked[w.id]}
                      barred={phone}
                      onBar={(bar) => setBars((all) => ({ ...all, [w.id]: bar }))}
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
              {hydrated && !phone && !spread && (
                <Dock
                  windows={here}
                  front={front}
                  elsewhere={(id) => {
                    const one = windows.find((w) => w.id === id);
                    return one && one.workspace !== at ? one.workspace + 1 : undefined;
                  }}
                  covered={layout === 'desktop' && here.some((w) => !w.minimised && (tiled || w.snap !== null))}
                  onPick={(id) => (id === front?.id ? minimise(id) : open(id))}
                  onAll={sited ? () => menu.setOpen(true) : undefined}
                  {...items}
                />
              )}
              {over && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-top flex items-center justify-center border-4 border-accent-primary">
                  <span className="border-2 border-edge-strong bg-surface-raised px-4 py-2 font-display font-bold">Drop to keep on the clipboard</span>
                </div>
              )}
              {spread && <Overview spread={spread} frontId={front?.id} onPick={open} onLeave={leaveOverview} />}
            </div>
          )}
        >
          <MenuItem onClick={() => setClipboard('copied')}>Clipboard</MenuItem>
          <MenuItem onClick={() => setClipboard('files')}>Add files</MenuItem>
          <MenuSeparator />
          {!phone && (
            <>
              <MenuItem disabled={!front} onClick={tile}>{tiled ? 'Let the windows float' : 'Tile all windows'}</MenuItem>
              <MenuItem disabled={here.length === 0} onClick={toggleOverview}>Show all windows</MenuItem>
            </>
          )}
          <MenuItem disabled={!front} onClick={() => arrange({ type: 'show-desktop' })}>Show the desktop</MenuItem>
          <MenuSeparator />
          <MenuRadioGroup label="Wallpaper" value={wallpaper} onValueChange={hang}>
            {WALLPAPERS.map(({ value, label }) => <MenuRadioItem key={value} value={value}>{label}</MenuRadioItem>)}
          </MenuRadioGroup>
        </ContextMenu>
        <ActionCentre open={centre} onOpenChange={setCentre} notifications={notifications} onAction={notify} onOpenApp={open} />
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
  // An upright tablet has not the width for windows over each other, so it starts with one above another.
  if (!address.has('open') && layoutNow() === 'tablet' && isUpright(screenOf('tablet', { width: innerWidth, height: innerHeight - BAR }))) {
    return reduceDesktop(startWith(openAll(FIRST_OPEN.slice(-2))), { type: 'tile' });
  }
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
  /** Whether its bar is drawn by the desktop. */
  barred: boolean;
  onBar: (bar: AppBar | null) => void;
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
function App({ app, page, asked, barred, onBar, onCopied, onFiles, onTakes, onKey, onSaid, onOpen, onRefused, onPlace }: AppProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const started = useRef(false);
  const { level, setLevel } = useTheme();
  const [weight, setWeight] = useWeight();
  // What the app has yet to answer, oldest first. An answer is not somewhere new.
  const awaited = useRef<Asked[]>([]);
  // Kept from the first render: a new `src` would load the app again and lose what is in it.
  const [src] = useState(() => {
    const { theme, weight: drawn } = document.documentElement.dataset;
    const url = new URL(page);
    for (const [name, value] of Object.entries({ embed: 'window', level: theme, weight: drawn })) if (value) url.searchParams.set(name, value);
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
        onBar(null);
        awaited.current = [];
        tell({ type: 'apps', hrefs: APPS.map(addressOf) });
        tell({ type: 'look', theme: level, weight });
        tell({ type: 'bar', drawn: barred });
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
      case 'bar':
        return onBar({ title: message.title, items: message.items, pick: (id) => post(frame.current!.contentWindow!, new URL(src).origin, { type: 'pick', id }) });
      case 'files':
        return onFiles(message.files);
      case 'look':
        if (isThemeLevel(message.theme)) setLevel(message.theme);
        if (message.weight === 'strong' || message.weight === 'quiet') setWeight(message.weight);
        return;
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
    if (started.current) tell({ type: 'bar', drawn: barred });
  }, [barred]);
  useEffect(() => {
    if (started.current) ask();
  }, [asked]);

  return <iframe ref={frame} id={frameId(app.id)} src={src} title={app.name} className="block size-full border-0" />;
}
