'use client';

import { useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { Button, CloseIcon, CollapseIcon, ContextMenu, ExpandIcon, MinusIcon, cn } from '@rtkelly-labs/design-system';
import type { Icon as IconType } from '@rtkelly-labs/design-system';
import { useDrag } from './useDrag';
import { WindowItems } from './WindowItems';
import type { WindowItemsProps } from './WindowItems';
import { MIN_HEIGHT, MIN_WIDTH, REACH, keepReachable, snapAt } from './windows';
import type { DesktopWindow, Rect, Snap } from './windows';
import { tileStyle } from './workspaces';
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
  /** Its place among the tiles, as parts of the desktop. Without one it is where its own `rect` is. */
  tile?: Rect;
  /** In another workspace: not seen, and not loaded again when it is. */
  away: boolean;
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
 * go into a page that is covered. Below `md` a window is the whole desktop.
 */
export function Window({ window: win, title, Icon, active, tile, away, transform, onAction, onSnap, onMinimise, onClose, children }: WindowProps) {
  const box = useRef<HTMLElement>(null);
  const start = useRef<Rect>(win.rect);
  const keysId = useId();

  /** Where it would snap if it were let go now. */
  const [snapping, setSnapping] = useState<Snap | null>(null);

  const area = () => {
    const desktop = box.current!.offsetParent!;
    return { width: desktop.clientWidth, height: desktop.clientHeight };
  };
  const place = (rect: Rect) => onAction({ type: 'place', id: win.id, rect: keepReachable(rect, area()) });
  /** As drawn, which a snapped window's own `rect` is not. */
  const drawn = (): Rect => {
    const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = box.current!;
    return { x, y, width, height };
  };
  const snapUnder = (event: PointerEvent<HTMLElement>) => {
    const { left, top } = box.current!.offsetParent!.getBoundingClientRect();
    return snapAt(event.clientX - left, event.clientY - top, area());
  };
  const toggleFull = () => onAction({ type: 'snap', id: win.id, snap: win.snap === 'full' ? null : 'full' });

  const move = useDrag({
    onStart: (event) => {
      const at = drawn();
      start.current = at;
      if (!win.snap) return;
      // Let go of the edge at its own size, still under the pointer.
      const { left, width } = box.current!.getBoundingClientRect();
      const across = (event.clientX - left) / width;
      start.current = { ...win.rect, x: at.x + across * (at.width - win.rect.width), y: at.y };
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
      start.current = drawn();
    },
    onMove: (dx, dy) => place(sized(start.current, dx, dy)),
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    // With Alt it is one of the desktop's own keys.
    if (!arrow || event.altKey) return;
    event.preventDefault();
    const [dx, dy] = arrow;
    const rect = drawn();
    place(event.shiftKey ? sized(rect, dx, dy) : { ...rect, x: rect.x + dx, y: rect.y + dy });
  };

  const { x, y, width, height } = win.rect;
  const placed = {
    zIndex: win.z,
    transform,
    // `keepReachable`'s limits again, for a browser made smaller since.
    '--x': `min(${x}px, 100% - ${REACH.x}px)`,
    '--y': `min(${y}px, 100% - ${REACH.y}px)`,
    '--w': `${width}px`,
    '--h': `${height}px`,
    ...(tile && tileStyle(tile)),
  } as CSSProperties;
  return (
    <>
    {snapping && (
      <div
        data-snapping={snapping}
        aria-hidden="true"
        style={{ zIndex: win.z }}
        className={cn(
          'pointer-events-none absolute inset-y-0 border-4 border-accent-primary bg-surface-raised opacity-70',
          snapping === 'full' ? 'inset-x-0' : 'w-1/2',
          snapping === 'left' && 'left-0',
          snapping === 'right' && 'right-0',
        )}
      />
    )}
    <ContextMenu
      label={`${title} window`}
      trigger={(
        <section
          ref={box}
          inert={transform !== undefined}
          aria-labelledby={titleId(win.id)}
          data-active={active || undefined}
          onPointerDownCapture={() => !active && onAction({ type: 'raise', id: win.id })}
          onFocus={() => !active && onAction({ type: 'raise', id: win.id })}
          style={placed}
          className={cn(
            'absolute flex origin-top-left flex-col border-2 bg-surface-base',
            'transition-transform duration-(--ds-duration-considered) ease-brutalist motion-reduce:transition-none',
            active ? 'border-edge-strong shadow-hard-lg' : 'border-edge-default',
            !win.snap && 'top-(--y) left-(--x) h-(--h) w-(--w)',
            win.snap === 'left' && 'inset-y-0 left-0 w-1/2',
            win.snap === 'right' && 'inset-y-0 right-0 w-1/2',
            win.snap === 'full' && 'inset-0',
            'max-md:inset-0 max-md:size-auto max-md:border-0 max-md:shadow-none',
            (away || (win.minimised && !transform)) && 'hidden',
          )}
        >
          <div
            data-control-size="xs"
            className={cn(
              'flex h-10 shrink-0 items-center gap-control border-b-2 pr-1.5',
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
              className="relative flex h-7 min-w-0 flex-1 cursor-grab touch-none items-center gap-2 border-0 after:absolute after:inset-x-0 after:-inset-y-1.5 bg-transparent pl-3 text-left text-inherit select-none [--ds-focus-offset:-2px] active:cursor-grabbing max-md:pointer-events-none"
            >
              <Icon size="sm" />
              <span className="truncate font-display text-sm font-bold">{title}</span>
            </button>
            <span id={keysId} hidden>Arrow keys move the window. Shift and an arrow key size it.</span>
            <Button size="icon-xs" variant="quiet" aria-label={`Minimise ${title}`} onClick={() => onMinimise(win.id)}>
              <MinusIcon size="sm" />
            </Button>
            <Button size="icon-xs" variant="quiet" aria-label={`${win.snap === 'full' ? 'Restore' : 'Maximise'} ${title}`} onClick={toggleFull} className="max-md:hidden">
              {win.snap === 'full' ? <CollapseIcon size="sm" /> : <ExpandIcon size="sm" />}
            </Button>
            <Button size="icon-xs" variant="quiet" aria-label={`Close ${title}`} onClick={() => onClose(win.id)}>
              <CloseIcon size="sm" />
            </Button>
          </div>
          <div inert={!active} className="min-h-0 flex-1">{children}</div>
          <span {...size} aria-hidden="true" className="absolute -right-1.5 -bottom-1.5 size-4 cursor-nwse-resize touch-none max-md:hidden" />
        </section>
      )}
    >
      <WindowItems window={win} onSnap={onSnap} onMinimise={onMinimise} onClose={onClose} />
    </ContextMenu>
    </>
  );
}
