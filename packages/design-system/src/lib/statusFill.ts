import type { AccentToken, FilledIntent } from './theme';

/**
 * Warning and danger, drawn as a ground with the word printed on it (ADR 0010, decision 7), for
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

/** The intent a mark is filled in, or `undefined` when it is drawn as an ink. */
export function filledIntent(accent: AccentToken | string | undefined): FilledIntent | undefined {
  return accent === 'warning' || accent === 'danger' ? accent : undefined;
}
