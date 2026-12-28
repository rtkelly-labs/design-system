'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Monitor } from 'lucide-react';
import {
  Button,
  GeneratedBackground,
  LEVELS,
  Menu,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  ShellPage,
  terrainMeshBackground,
  useTheme,
} from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { APPS, APP_IDS, FIRST_OPEN } from './data';
import { Window, titleId } from './Window';
import { frontWindow, openAll, readOpen, reduceWindows, writeOpen } from './windows';
import type { Snap, WindowAction } from './windows';

const never = () => () => {};
const taskId = (id: string) => `task-${id}`;
const iconId = (id: string) => `icon-${id}`;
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
  const theme = useTheme();
  const area = useRef<HTMLDivElement>(null);
  const [windows, send] = useWindows(hydrated);
  const front = frontWindow(windows);

  // Focus follows what the person did, and goes nowhere when a link opens the windows.
  const open = (id: string) => {
    flushSync(() => send({ type: 'open', id }));
    focus(titleId(id));
  };
  const minimise = (id: string) => {
    flushSync(() => send({ type: 'minimise', id }));
    focus(taskId(id));
  };
  const close = (id: string) => {
    const next = frontWindow(windows.filter((w) => w.id !== id));
    flushSync(() => send({ type: 'close', id }));
    focus(next ? titleId(next.id) : iconId(id));
  };
  const tile = () => {
    const { clientWidth: width, clientHeight: height } = area.current!;
    send({ type: 'tile', area: { width, height } });
  };
  const snapItem = (label: string, snap: Snap | null) => (
    <MenuItem disabled={!front} onClick={() => front && send({ type: 'snap', id: front.id, snap })}>{label}</MenuItem>
  );

  return (
    <ShellPage
      title="Desktop"
      layout="panes"
      context={(
        <div className="flex gap-2">
          <Menu trigger={<Button size="sm" variant="quiet">Open</Button>}>
            {APPS.map((app) => <MenuItem key={app.id} onClick={() => open(app.id)}>{app.name}</MenuItem>)}
          </Menu>
          <Menu trigger={<Button size="sm" variant="quiet" className="max-md:hidden">Window</Button>}>
            {snapItem('Left half', 'left')}
            {snapItem('Right half', 'right')}
            {snapItem('Full size', 'full')}
            {snapItem('Own size', null)}
            <MenuSeparator />
            <MenuItem disabled={!front} onClick={tile}>Tile all</MenuItem>
          </Menu>
        </div>
      )}
      actions={(
        <Menu align="end" trigger={<Button size="sm" variant="quiet">Theme</Button>}>
          <MenuRadioGroup value={theme.level} onValueChange={(next) => theme.setLevel(next as ThemeLevel)}>
            {theme.levels.map((level) => <MenuRadioItem key={level} value={level} closeOnClick>{LEVELS[level].label}</MenuRadioItem>)}
          </MenuRadioGroup>
        </Menu>
      )}
      // With no site around it there is no corner control to leave room for.
      className="bg-surface-base [[data-embed]_&]:[&>header]:pl-4 [&>header]:pr-4"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        {/* `isolate`: however many windows have been raised, a menu opened over them is still on top. */}
        <div ref={area} className="relative isolate min-h-0 flex-1 overflow-hidden">
          <GeneratedBackground background={terrainMeshBackground} />
          <nav aria-label="Apps" className="relative h-full overflow-y-auto p-3">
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
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {windows.map((w) => {
            const app = APPS.find((one) => one.id === w.id)!;
            return (
              <Window
                key={w.id}
                window={w}
                title={app.name}
                Icon={app.Icon}
                active={w === front}
                onAction={send}
                onMinimise={() => minimise(w.id)}
                onClose={() => close(w.id)}
              >
                <Sample slug={w.id} title={app.name} />
              </Window>
            );
          })}
        </div>
        <nav aria-label="Open windows" data-control-size="xs" className="flex h-11 shrink-0 items-center gap-control overflow-x-auto border-t-2 border-edge-strong bg-surface-base px-3">
          <Button size="icon-xs" variant="quiet" aria-label="Show the desktop" disabled={!front} onClick={() => send({ type: 'show-desktop' })}>
            <Monitor aria-hidden="true" className="size-4" />
          </Button>
          {windows.map((w) => (
            <Button
              key={w.id}
              id={taskId(w.id)}
              size="xs"
              variant={w === front ? 'primary' : 'quiet'}
              aria-pressed={w === front}
              onClick={() => (w === front ? minimise(w.id) : open(w.id))}
            >
              {APPS.find((one) => one.id === w.id)!.name}
            </Button>
          ))}
        </nav>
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

/** One sample, on its own. */
function Sample({ slug, title }: { slug: string; title: string }) {
  // Kept from the first render: a new `src` would load the app again and lose what is in it.
  const [src] = useState(() => {
    const { theme, weight } = document.documentElement.dataset;
    const query = new URLSearchParams({ embed: '1', ...(theme && { level: theme }), ...(weight && { weight }) });
    return `/${slug}/?${query}`;
  });
  return <iframe src={src} title={title} className="block size-full border-0" />;
}
