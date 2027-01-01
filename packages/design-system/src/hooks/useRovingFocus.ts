'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { FocusEvent } from 'react';
import { focusFromKey } from '../lib/focusFromKey';

/**
 * Roving tabindex over items known by id: one item is in the tab order, and
 * the component's own keys move it with `moveTo`. For a composite whose items
 * are all drawn; `LogViewer` draws a window of its rows and keeps its own.
 *
 * `resolve` turns the last active id into the id that holds the tab stop now:
 * the same id while that item is shown, and a stand-in when it is not (a
 * parent, the selection, the first item).
 *
 * When the focused item is removed the browser drops focus to `<body>`, and
 * the next Tab starts from the top of the page. Focus is handed to the item
 * that now holds the tab stop. That is the only time a render moves focus:
 * focus that had already left, for another control or for the page, stays.
 */
export function useRovingFocus<E extends HTMLElement | SVGElement>(resolve: (activeId: string | null) => string | null) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const tabStop = resolve(activeId);
  const nodes = useRef(new Map<string, E>());
  const focused = useRef<E | null>(null);

  // In the commit that removes the item, not after it: an effect that waits for
  // the paint leaves a moment in which a key press goes to the page.
  useLayoutEffect(() => {
    const held = focused.current;
    if (!held || held.isConnected) return;
    focused.current = null;
    const { activeElement, body } = held.ownerDocument;
    if (tabStop === null || (activeElement && activeElement !== body)) return;
    nodes.current.get(tabStop)?.focus();
  });

  /**
   * Focus an item from a key press, which takes the tab stop with it. `undefined`, a step past an end, does nothing.
   * Where a press of the pointer may move it too, give a `focus` that asks for no ring.
   */
  const moveTo = (id: string | undefined, focus: (node: E) => void = focusFromKey) => {
    const node = id === undefined ? undefined : nodes.current.get(id);
    if (node) focus(node);
  };

  /**
   * Spread onto each item, beside `tabIndex={id === tabStop ? 0 : -1}`. A
   * component with its own focus or blur handler calls these from it.
   */
  const itemProps = (id: string) => ({
    ref: (node: E | null) => {
      if (node) nodes.current.set(id, node);
      else nodes.current.delete(id);
    },
    onFocus: (event: FocusEvent<E>) => {
      focused.current = event.currentTarget;
      setActiveId(id);
    },
    onBlur: (event: FocusEvent<E>) => {
      // Still the active element: the window lost focus, not the item.
      if (event.currentTarget.ownerDocument.activeElement !== event.currentTarget) focused.current = null;
    },
  });

  return { tabStop, moveTo, itemProps };
}

/** The item itself while it is shown, or its nearest ancestor that is. For a tree's `resolve`. */
export function nearestShown(id: string | null, isShown: (id: string) => boolean, parentOf: (id: string) => string | null | undefined): string | null {
  for (let at: string | null | undefined = id; at != null; at = parentOf(at)) if (isShown(at)) return at;
  return null;
}
