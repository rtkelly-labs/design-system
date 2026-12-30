import type { KeyboardEvent, MouseEvent } from 'react';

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
