import type { AccentToken, FilledIntent, Intent } from './theme';

/**
 * Warning and danger, drawn as a ground with the word printed on it (DESIGN.md §6), for
 * any mark — a badge, a status mark, a toast's title. The fill is the colour treatment and holds at
 * either weight; a strong molecule adds the `border.strong` frame and the small offset shadow on
 * top. The quiet frame is the fill's own colour, so the mark keeps its box.
 *
 * Literal class strings, one per intent, because Tailwind reads the source text.
 */
export const STATUS_FILL: Readonly<Record<FilledIntent, string>> = {
  warning:
    'border-status-ground-warning bg-status-ground-warning text-status-ink-warning strong:border-edge-strong strong:shadow-hard-sm',
  danger:
    'border-status-ground-danger bg-status-ground-danger text-status-ink-danger strong:border-edge-strong strong:shadow-hard-sm',
};

/** Whether an accent says how something is, and not only how much it stands out. */
export function isIntent(accent: AccentToken | string | undefined): accent is Intent {
  return accent === 'info' || accent === 'success' || accent === 'warning' || accent === 'danger';
}

/** The intent a mark is filled in, or `undefined` when it is drawn as an ink. */
export function filledIntent(accent: AccentToken | string | undefined): FilledIntent | undefined {
  return accent === 'warning' || accent === 'danger' ? accent : undefined;
}
