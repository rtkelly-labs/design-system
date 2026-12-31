'use client';

import { forwardRef, useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { recipe } from '../lib/recipe';
import { useMessages } from './LocaleProvider';
import { splitPane as splitPaneMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

const splitPane = recipe({
  slots: {
    root: '@container isolate w-full min-w-0 text-content-primary',
    panes: 'flex size-full min-w-0',
    // Positioned, so what is placed inside a pane scrolls with it and does not make the page longer.
    start: 'relative min-h-0 min-w-0 shrink-0 overflow-auto focus-visible:-outline-offset-2',
    end: 'relative min-h-0 min-w-0 flex-1 overflow-auto focus-visible:-outline-offset-2',
    handle:
      'group relative z-10 shrink-0 touch-none items-center justify-center bg-edge-default hover:bg-accent-primary data-[dragging]:bg-accent-primary print:hidden '
      // The line is thin and what can be pressed is not. It is over the panes, or they would take half of it.
      + 'before:absolute before:content-[""]',
    grip: 'pointer-events-none relative bg-edge-strong group-hover:bg-accent-primary group-data-[dragging]:bg-accent-primary',
  },
  variants: {
    orientation: {
      horizontal: {
        panes: 'flex-col gap-4 @2xl:flex-row @2xl:gap-0',
        // Stacked in a height that is set, a long first pane leaves half of it to the second.
        start: 'max-h-1/2 @2xl:max-h-none @2xl:basis-(--split-size)',
        handle: 'mx-1 hidden w-px cursor-col-resize before:inset-y-0 before:-inset-x-2 @2xl:flex',
        grip: 'h-8 w-1 shrink-0',
      },
      vertical: {
        panes: 'flex-col',
        start: 'basis-(--split-size)',
        handle: 'my-1 flex h-px cursor-row-resize before:inset-x-0 before:-inset-y-2',
        grip: 'h-1 w-8 shrink-0',
      },
    },
    dragging: { true: { panes: 'select-none' } },
  },
});

export interface SplitPaneProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The first pane, whose size the divider sets. */
  start: ReactNode;
  /** The second pane, which takes the room that is left. */
  end: ReactNode;
  /** What the divider resizes, such as `Files`. It is the divider's accessible name. */
  label: string;
  /** What the second pane holds, such as `Code`. It names that pane when it scrolls. The `after` message when left out: `After`, and the label. */
  endLabel?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'splitPane'>;
  /** `horizontal`, the default, puts the panes side by side. `vertical` puts one over the other, and needs a height on the root. */
  orientation?: 'horizontal' | 'vertical';
  /** How much of the room the first pane takes, in percent. Pass it to control the size. */
  size?: number;
  /** The first pane's size at first, in percent. Default 50. A double press on the divider goes back to it. */
  defaultSize?: number;
  /** Called with the new size, in percent, as it changes. Keep it to open at the same size next time. */
  onSizeChange?: (size: number) => void;
  /** The least the first pane can take, in percent. Default 15. */
  minSize?: number;
  /** The most the first pane can take, in percent. Default 85. */
  maxSize?: number;
}

/** The size as a custom property, which the panes' classes read. */
const sized = (size: number) => ({ '--split-size': `${size}%` }) as CSSProperties;

/**
 * Two panes with a divider between them that can be dragged.
 *
 * For a tool where how much room each side needs depends on the reader: a list of files beside the
 * code, a drawing over its details. Where the layout can be decided once, use `AppShell` or a grid.
 *
 * The divider takes focus. The arrow keys move it by 2%, or 10% with Shift, and Home and End take
 * it to its ends. In a narrow space, panes that are side by side stack, and the divider goes. A
 * pane with more in it than it can show takes focus too, so that the keyboard can scroll it.
 *
 * Put one inside another for three panes.
 *
 * @example
 * ```tsx
 * <SplitPane label="Files" defaultSize={25} start={<Files />} end={<Code />} />
 * ```
 */
export const SplitPane = forwardRef<HTMLDivElement, SplitPaneProps>(function SplitPane(
  { start, end, label, endLabel, labels, orientation = 'horizontal', size: sizeProp, defaultSize = 50, onSizeChange, minSize = 15, maxSize = 85, className, ...props },
  ref,
) {
  const messages = useMessages('splitPane', splitPaneMessages, labels);
  const id = useId();
  const panesRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [raw, setRaw] = useControllableState<number>(sizeProp, defaultSize, onSizeChange);
  const clamp = (value: number) => Math.round(Math.min(maxSize, Math.max(minSize, value)) * 10) / 10;
  const size = clamp(raw);
  const set = (value: number) => {
    const next = clamp(value);
    if (next !== size) setRaw(next);
  };
  const styles = splitPane({ orientation, dragging });
  const across = orientation === 'horizontal';

  /** Right to left, the first pane is on the right. Read when it is needed, because it can come from any ancestor. */
  const mirrored = () => across && panesRef.current !== null && getComputedStyle(panesRef.current).direction === 'rtl';

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Alt and an arrow is the browser's Back, and the others have their own uses too.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? 10 : 2;
    const [less, more] = !across ? ['ArrowUp', 'ArrowDown'] : mirrored() ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    switch (event.key) {
      case less: set(size - step); break;
      case more: set(size + step); break;
      case 'Home': set(minSize); break;
      case 'End': set(maxSize); break;
      default: return;
    }
    event.preventDefault();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // The divider keeps the pointer while it is down, however far ahead of it the pointer gets.
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* not every pointer can be captured */ }
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = dragging ? panesRef.current?.getBoundingClientRect() : undefined;
    if (!box || !box.width || !box.height) return;
    const along = across ? (event.clientX - box.left) / box.width : (event.clientY - box.top) / box.height;
    set((mirrored() ? 1 - along : along) * 100);
  };

  return (
    <div ref={ref} data-slot="split-pane" data-orientation={orientation} {...props} className={styles.root({ className })}>
      <div ref={panesRef} className={styles.panes()}>
        <Pane id={`${id}-start`} data-slot="split-pane-start" label={label} className={styles.start()} style={sized(size)}>
          {start}
        </Pane>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a separator that takes focus is a widget, the window splitter pattern; the rule only knows the one that does not */}
        <div
          role="separator"
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- as above
          tabIndex={0}
          data-slot="split-pane-divider"
          data-dragging={dragging || undefined}
          aria-label={label}
          aria-controls={`${id}-start`}
          // The line's own direction, which is the other one.
          aria-orientation={across ? 'vertical' : 'horizontal'}
          aria-valuenow={Math.round(size)}
          aria-valuemin={minSize}
          aria-valuemax={maxSize}
          aria-valuetext={`${Math.round(size)}%`}
          className={styles.handle()}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onDoubleClick={() => set(defaultSize)}
        >
          <span className={styles.grip()} />
        </div>
        <Pane data-slot="split-pane-end" label={endLabel ?? messages.after(label)} className={styles.end()}>{end}</Pane>
      </div>
    </div>
  );
});

SplitPane.displayName = 'SplitPane';

/**
 * A pane, which is a named region that takes focus while it scrolls. Not always, as `Table` does:
 * a pane often holds another `SplitPane`, and one that never scrolls would be a stop for nothing.
 */
function Pane({ label, ...props }: HTMLAttributes<HTMLDivElement> & { label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const pane = ref.current;
    if (!pane || typeof ResizeObserver === 'undefined') return undefined;
    const sizes = new ResizeObserver(() => setScrolls(pane.scrollHeight > pane.clientHeight || pane.scrollWidth > pane.clientWidth));
    const watch = () => { for (const child of pane.children) sizes.observe(child); };
    // What is in a pane can be replaced without the pane changing size.
    const contents = new MutationObserver(watch);
    sizes.observe(pane);
    watch();
    contents.observe(pane, { childList: true });
    return () => { sizes.disconnect(); contents.disconnect(); };
  }, []);
  return <div ref={ref} {...props} {...(scrolls ? { role: 'region', tabIndex: 0, 'aria-label': label } : undefined)} />;
}
