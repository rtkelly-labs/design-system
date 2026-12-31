'use client';

import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { Button, CloseIcon, CollapseIcon, ContextMenu, ExpandIcon, MinusIcon, cn } from '@rtkelly-labs/design-system';
import type { Icon as IconType } from '@rtkelly-labs/design-system';
import { useDrag } from './useDrag';
import { WindowItems } from './WindowItems';
import type { WindowItemsProps } from './WindowItems';
import type { Screen } from './screen';
import { MIN_HEIGHT, MIN_WIDTH, drawnRect, settle, snapAt } from './windows';
import type { DesktopWindow, Rect, Snap } from './windows';
import type { WindowAction } from './workspaces';

const STEP = 24;

/** What the arrow keys do to a window from its title bar: move it, or size it with Shift. */
const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

const sized = (rect: Rect, dx: number, dy: number): Rect => ({
  ...rect,
  width: Math.max(MIN_WIDTH, rect.width + dx),
  height: Math.max(MIN_HEIGHT, rect.height + dy),
});

/** The id of a window's title bar, which is where focus goes when the window opens. */
export const titleId = (id: string) => `window-title-${id}`;

export interface WindowProps {
  window: DesktopWindow;
  title: string;
  Icon: IconType;
  /** In front of the others. */
  active: boolean;
  screen: Screen;
  /** Where it is drawn. Without one it is hidden, and not loaded again when it is back. */
  drawn?: Rect;
  /** Set while every window is in view: what makes this one small and puts it in its place. */
  transform?: string;
  onAction: (action: WindowAction) => void;
  onSnap: WindowItemsProps['onSnap'];
  onMinimise: WindowItemsProps['onMinimise'];
  onClose: WindowItemsProps['onClose'];
  children: ReactNode;
}

/**
 * One window. Its parent is the desktop: positioned, and the area it moves in.
 *
 * The title is a button, so that everything the pointer does has a key: the
 * arrows move the window and Shift with them sizes it. Halves and full size are
 * in the desktop's Window menu too, and on a right click.
 *
 * What is in a window behind the others is `inert`. A click there reaches the
 * window and raises it, where an iframe would keep the click, and Tab does not
 * go into a page that is covered. On a phone the app has the whole screen, with
 * nothing round it.
 */
export function Window({ window: win, title, Icon, active, screen, drawn, transform, onAction, onSnap, onMinimise, onClose, children }: WindowProps) {
  const box = useRef<HTMLElement>(null);
  const start = useRef<Rect>(win.rect);
  const keysId = useId();

  /** Where it would snap if it were let go now. */
  const [snapping, setSnapping] = useState<Snap | null>(null);

  const framed = screen.layout !== 'phone';
  /** Large enough for a finger. */
  const touch = screen.layout === 'tablet';
  const place = (rect: Rect) => onAction({ type: 'place', id: win.id, rect: settle(rect, screen) });
  /** What is taken hold of is drawn. */
  const now = drawn ?? win.rect;
  const snapUnder = (event: PointerEvent<HTMLElement>) => {
    const { left, top } = box.current!.offsetParent!.getBoundingClientRect();
    return snapAt(event.clientX - left, event.clientY - top, screen);
  };
  const toggleFull = () => onAction({ type: 'snap', id: win.id, snap: win.snap === 'full' ? null : 'full' });

  const move = useDrag({
    onStart: (event) => {
      start.current = now;
      if (!win.snap) return;
      // Let go of the edge at its own size, still under the pointer.
      const { left, width } = box.current!.getBoundingClientRect();
      const across = (event.clientX - left) / width;
      start.current = { ...win.rect, x: now.x + across * (now.width - win.rect.width), y: now.y };
    },
    onMove: (dx, dy, event) => {
      place({ ...start.current, x: start.current.x + dx, y: start.current.y + dy });
      setSnapping(snapUnder(event));
    },
    onEnd: (event) => {
      const snap = snapUnder(event);
      setSnapping(null);
      if (snap) onAction({ type: 'snap', id: win.id, snap });
    },
    onCancel: () => setSnapping(null),
  });
  const size = useDrag({
    onStart: () => {
      start.current = now;
    },
    onMove: (dx, dy) => place(sized(start.current, dx, dy)),
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    // With Alt it is one of the desktop's own keys.
    if (!arrow || event.altKey) return;
    event.preventDefault();
    const [dx, dy] = arrow;
    place(event.shiftKey ? sized(now, dx, dy) : { ...now, x: now.x + dx, y: now.y + dy });
  };

  const styleOf = ({ x, y, width, height }: Rect) => ({ left: x, top: y, width, height, zIndex: win.z });
  return (
    <>
    {snapping && (
      <div
        data-snapping={snapping}
        aria-hidden="true"
        style={styleOf(drawnRect({ ...win, snap: snapping }, screen))}
        className="pointer-events-none absolute border-4 border-accent-primary bg-surface-raised opacity-70"
      />
    )}
    <ContextMenu
      label={`${title} window`}
      trigger={(
        <section
          ref={box}
          inert={transform !== undefined}
          aria-label={title}
          data-active={active || undefined}
          onPointerDownCapture={() => !active && onAction({ type: 'raise', id: win.id })}
          onFocus={() => !active && onAction({ type: 'raise', id: win.id })}
          style={{ ...styleOf(now), transform }}
          className={cn(
            'absolute origin-top-left flex-col bg-surface-base',
            drawn ? 'flex' : 'hidden',
            'transition-transform duration-(--ds-duration-considered) ease-brutalist motion-reduce:transition-none',
            framed && 'border-2',
            framed && (active ? 'border-edge-strong shadow-hard-lg' : 'border-edge-default'),
          )}
        >
          {framed && (
            <div
              data-control-size="xs"
              className={cn(
                'flex shrink-0 items-center gap-control border-b-2 pr-1.5',
                touch ? 'h-12' : 'h-10',
                active ? 'border-edge-strong bg-surface-raised' : 'border-edge-default bg-surface-sunken text-content-muted',
              )}
            >
              <button
                type="button"
                id={titleId(win.id)}
                aria-describedby={keysId}
                onKeyDown={onKeyDown}
                onDoubleClick={toggleFull}
                {...move}
                className="relative flex h-7 min-w-0 flex-1 cursor-grab touch-none items-center gap-2 border-0 after:absolute after:inset-x-0 after:-inset-y-1.5 bg-transparent pl-3 text-left text-inherit select-none [--ds-focus-offset:-2px] active:cursor-grabbing"
              >
                <Icon size="sm" />
                <span className="truncate font-display text-sm font-bold">{title}</span>
              </button>
              <span id={keysId} hidden>Arrow keys move the window. Shift and an arrow key size it.</span>
              <Button size={touch ? 'icon-touch' : 'icon-xs'} variant="quiet" aria-label={`Minimise ${title}`} onClick={() => onMinimise(win.id)}>
                <MinusIcon size="sm" />
              </Button>
              <Button size={touch ? 'icon-touch' : 'icon-xs'} variant="quiet" aria-label={`${win.snap === 'full' ? 'Restore' : 'Maximise'} ${title}`} onClick={toggleFull}>
                {win.snap === 'full' ? <CollapseIcon size="sm" /> : <ExpandIcon size="sm" />}
              </Button>
              <Button size={touch ? 'icon-touch' : 'icon-xs'} variant="quiet" aria-label={`Close ${title}`} onClick={() => onClose(win.id)}>
                <CloseIcon size="sm" />
              </Button>
            </div>
          )}
          <div inert={!active} className="min-h-0 flex-1">{children}</div>
          {framed && <span {...size} aria-hidden="true" className={cn('absolute cursor-nwse-resize touch-none', touch ? '-right-3 -bottom-3 size-8' : '-right-1.5 -bottom-1.5 size-4')} />}
        </section>
      )}
    >
      <WindowItems window={win} onSnap={onSnap} onMinimise={onMinimise} onClose={onClose} />
    </ContextMenu>
    </>
  );
}
