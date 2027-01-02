'use client';

import { useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, RefObject } from 'react';
import { focusFromKey } from '../lib/focusFromKey';

/**
 * Hides the browser's own calendar button: there is one calendar, not two.
 *
 * Firefox has no selector for its button. It paints it in the field's `color`,
 * so there that is transparent, and the text takes its colour from its fill.
 */
export const DATE_INPUT =
  'tabular-nums [&::-webkit-calendar-picker-indicator]:hidden '
  + 'supports-[-moz-appearance:none]:enabled:not-read-only:text-transparent '
  + 'supports-[-moz-appearance:none]:enabled:not-read-only:[-webkit-text-fill-color:var(--ds-text-primary)]';

/**
 * A native date input's handlers, for a field with this system's calendar
 * behind it: the browser's own is refused, but for a finger.
 */
export function dateInputProps(openCalendar: () => void) {
  return {
    // A phone opens its own picker on a tap, and it is the better one there.
    onClick: (event: MouseEvent<HTMLInputElement>) => {
      if ((event.nativeEvent as PointerEvent).pointerType !== 'touch') event.preventDefault();
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      const opens = event.altKey && event.key === 'ArrowDown';
      if (opens || event.key === ' ' || event.key === 'F4') event.preventDefault();
      if (opens) openCalendar();
    },
  };
}

/**
 * Gives focus back to what opened the calendar, in the commit that closes it.
 *
 * Base UI gives it back once the calendar has faded out. Until then the next key goes to a calendar
 * that is leaving, and opening it again before it has left loses focus to the page.
 */
export function useFocusBack(open: boolean, field: RefObject<HTMLElement | null>, popup: RefObject<HTMLElement | null>) {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const focused = field.current?.ownerDocument.activeElement as HTMLElement | null | undefined;
    if (!focused) return;
    if (open) opener.current = field.current!.contains(focused) ? focused : null;
    // Safari does not focus a button that is clicked, so nothing in the field may have had it.
    else if (popup.current?.contains(focused)) {
      const back = opener.current ?? field.current!.querySelector<HTMLElement>('button');
      // The ring goes back with it. Without one it is left to the browser, which can know of a key this does not.
      if (focused.matches(':focus-visible')) focusFromKey(back, { preventScroll: true });
      else back?.focus({ preventScroll: true });
    }
  }, [open, field, popup]);
}
