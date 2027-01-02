'use client';

import { type KeyboardEvent, type MouseEvent, useId, useState } from 'react';
import { inlineKey } from '../lib/direction';

const BACK = { x: 'ArrowLeft', y: 'ArrowUp' };
const ON = { x: 'ArrowRight', y: 'ArrowDown' };

/** Where a key goes from one mark of a line to another, by place. Undefined for a key that is not for going along it. */
export function stepAlong(key: string, at: number, last: number, way: 'x' | 'y'): number | undefined {
  const to = { [BACK[way]]: at - 1, [ON[way]]: at + 1, Home: 0, End: last }[key];
  return to === undefined ? undefined : Math.max(0, Math.min(last, to));
}

export type Cell = readonly [row: number, column: number];

/** As `stepAlong`, in rows and columns. Home and End go to the ends of a row, Page Up and Page Down to the ends of a column. */
export function stepInGrid(key: string, [row, column]: Cell, [rows, columns]: Cell): Cell | undefined {
  const across = stepAlong(key, column, columns - 1, 'x');
  if (across !== undefined) return [row, across];
  const down = stepAlong({ PageUp: 'Home', PageDown: 'End' }[key] ?? key, row, rows - 1, 'y');
  return down === undefined ? undefined : [down, column];
}

/** Where the pointer is in a drawing laid out `width` wide, whatever size it is shown at. */
export function pointIn(event: MouseEvent<SVGSVGElement>, width: number) {
  const box = event.currentTarget.getBoundingClientRect();
  const ratio = box.width > 0 ? width / box.width : 1;
  return { x: (event.clientX - box.left) * ratio, y: (event.clientY - box.top) * ratio };
}

interface Marks<Key, Mark> {
  /** The mark with a key, or undefined when it is not drawn any more. */
  find: (key: Key) => Mark | undefined;
  /** Where the keyboard starts: what matters most. It has to be drawn. */
  rest: Key;
  /** The `id` of its element. */
  idOf: (mark: Mark) => string;
  /** Where a key of the keyboard goes from a mark. Undefined for one that goes nowhere. */
  go: (key: string, from: Mark) => Key | undefined;
  /** Enter and Space. */
  select?: (mark: Mark) => void;
}

/**
 * Reading a chart one mark at a time, with the pointer or the keyboard. The chart is one tab stop, and a screen reader
 * hears the mark the keyboard is at. What a mark is, and what is next to it, is the chart's own.
 *
 * It keeps a key and not a mark, so that it stays with the same one when the data changes. `among` is not a hook, so it
 * can come after a chart has found that it has nothing to draw.
 */
export function useChartCursor<Key, Mark = Key>() {
  const id = useId();
  const [active, setActive] = useState<Key>();
  const [hover, setHover] = useState<Key>();
  const [focused, setFocused] = useState(false);

  const among = ({ find, rest, idOf, go, select }: Marks<Key, Mark>) => {
    const held = (key: Key | undefined) => (key === undefined ? undefined : find(key));
    /** Where the keyboard is, or will start. */
    const at = held(active) ?? find(rest)!;
    const reached = focused ? at : undefined;
    // Its mark has gone. It stays with the one it goes to, as it would if it had been moved there.
    if (focused && active !== undefined && held(active) === undefined && find(rest) !== undefined) setActive(() => rest);
    return {
      at,
      /** Where the keyboard is, while it is in the chart. */
      reached,
      /** What is read out: what the pointer is at, or else the keyboard. */
      shown: held(hover) ?? reached,
      /** What goes on the element that holds the marks, with `role="grid"`. */
      grid: {
        tabIndex: 0,
        'aria-describedby': `${id}-summary`,
        'aria-activedescendant': focused ? idOf(at) : undefined,
        onFocus: () => {
          setFocused(true);
          // It stays there, though something else may matter most when the data changes.
          if (held(active) === undefined) setActive(() => rest);
        },
        onBlur: () => setFocused(false),
        onMouseLeave: () => setHover(undefined),
        onKeyDown: (event: KeyboardEvent) => {
          // The next mark is at the left where a chart follows a right-to-left page.
          const to = go(inlineKey(event), at);
          if (to !== undefined) setActive(() => to);
          else if (select && (event.key === 'Enter' || event.key === ' ')) select(at);
          else return;
          // The keyboard was used last, so it is what is read out.
          setHover(undefined);
          event.preventDefault();
        },
      },
    };
  };
  return { id, hover, among, /** Moves the keyboard to a mark. */ moveTo: (key: Key) => setActive(() => key), /** What the pointer is at. */ point: (key: Key | undefined) => setHover(() => key) };
}
