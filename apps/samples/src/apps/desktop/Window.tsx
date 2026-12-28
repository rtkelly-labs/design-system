'use client';

import { useId, useRef } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button, cn } from '@rtkelly-labs/design-system';
import { useDrag } from './useDrag';
import { MIN_HEIGHT, MIN_WIDTH, REACH, keepReachable, snapAt } from './windows';
import type { DesktopWindow, Rect, WindowAction } from './windows';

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
  Icon: LucideIcon;
  /** In front of the others. */
  active: boolean;
  onAction: (action: WindowAction) => void;
  onMinimise: () => void;
  onClose: () => void;
  children: ReactNode;
}

/**
 * One window. Its parent is the desktop: positioned, and the area it moves in.
 *
 * The title is a button, so that everything the pointer does has a key: the
 * arrows move the window and Shift with them sizes it. Halves, tiles and full
 * size are in the desktop's Window menu too.
 *
 * What is in a window behind the others is `inert`. A click there reaches the
 * window and raises it, where an iframe would keep the click, and Tab does not
 * go into a page that is covered. Below `md` a window is the whole desktop.
 */
export function Window({ window: win, title, Icon, active, onAction, onMinimise, onClose, children }: WindowProps) {
  const box = useRef<HTMLElement>(null);
  const start = useRef<Rect>(win.rect);
  const keysId = useId();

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
    onMove: (dx, dy) => place({ ...start.current, x: start.current.x + dx, y: start.current.y + dy }),
    onEnd: (event) => {
      const desktop = box.current!.offsetParent!;
      const { left, top } = desktop.getBoundingClientRect();
      const snap = snapAt(event.clientX - left, event.clientY - top, area());
      if (snap) onAction({ type: 'snap', id: win.id, snap });
    },
  });
  const size = useDrag({
    onStart: () => {
      start.current = drawn();
    },
    onMove: (dx, dy) => place(sized(start.current, dx, dy)),
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    const [dx, dy] = arrow;
    const rect = drawn();
    place(event.shiftKey ? sized(rect, dx, dy) : { ...rect, x: rect.x + dx, y: rect.y + dy });
  };

  const { x, y, width, height } = win.rect;
  const placed = {
    zIndex: win.z,
    // `keepReachable`'s limits again, for a browser made smaller since.
    '--x': `min(${x}px, 100% - ${REACH.x}px)`,
    '--y': `min(${y}px, 100% - ${REACH.y}px)`,
    '--w': `${width}px`,
    '--h': `${height}px`,
  } as CSSProperties;
  return (
    <section
      ref={box}
      aria-labelledby={titleId(win.id)}
      data-active={active || undefined}
      onPointerDownCapture={() => !active && onAction({ type: 'raise', id: win.id })}
      onFocus={() => !active && onAction({ type: 'raise', id: win.id })}
      style={placed}
      className={cn(
        'absolute flex flex-col border-2 bg-surface-base',
        active ? 'border-edge-strong shadow-hard-lg' : 'border-edge-default',
        !win.snap && 'top-(--y) left-(--x) h-(--h) w-(--w)',
        win.snap === 'left' && 'inset-y-0 left-0 w-1/2',
        win.snap === 'right' && 'inset-y-0 right-0 w-1/2',
        win.snap === 'full' && 'inset-0',
        'max-md:inset-0 max-md:size-auto max-md:border-0 max-md:shadow-none',
        win.minimised && 'hidden',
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
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate font-display text-sm font-bold">{title}</span>
        </button>
        <span id={keysId} hidden>Arrow keys move the window. Shift and an arrow key size it.</span>
        <Button size="icon-xs" variant="quiet" aria-label={`Minimise ${title}`} onClick={onMinimise}>
          <Minus aria-hidden="true" className="size-4" />
        </Button>
        <Button size="icon-xs" variant="quiet" aria-label={`${win.snap === 'full' ? 'Restore' : 'Maximise'} ${title}`} onClick={toggleFull} className="max-md:hidden">
          {win.snap === 'full' ? <Minimize2 aria-hidden="true" className="size-3.5" /> : <Maximize2 aria-hidden="true" className="size-3.5" />}
        </Button>
        <Button size="icon-xs" variant="quiet" aria-label={`Close ${title}`} onClick={onClose}>
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <div inert={!active} className="min-h-0 flex-1">{children}</div>
      <span {...size} aria-hidden="true" className="absolute -right-1.5 -bottom-1.5 size-4 cursor-nwse-resize touch-none max-md:hidden" />
    </section>
  );
}
