'use client';

import { useReaderTextBoost } from '../components/A11yProvider';
import { TYPE_ROLES } from '../theme/type';
import { useMeasuredWidth } from './useMeasuredWidth';

/** How wide a chart is until it is measured, and always where nothing can be: a print, or a server render. */
const UNMEASURED = 640;

/**
 * On the drawing: its text keeps its own size, because the whole of it is drawn larger. The type role is here
 * as well, because text with no role of its own would inherit a size that already has the boost in it.
 *
 * Each label runs the way its own words do, though the chart is pinned left to right (ADR 0025). It is what
 * `dir="auto"` does for HTML, and it leaves `textAnchor` alone.
 */
export const CHART_TEXT = 'type-note tabular-nums [--ds-text-boost:0rem] [&_text]:[unicode-bidi:plaintext]';

/**
 * How much larger to draw a chart, so that its labels are the size the reader asked for. The chart lays
 * itself out for that much less space, as it does on a narrow screen, and `chartFrame` draws it in the space it
 * had. Its labels keep the room they were given, and nothing in it has to know the size of its text.
 */
export const useChartZoom = (): number => 1 + useReaderTextBoost() / (TYPE_ROLES.note.size.page[0] * 16);

/** The room a chart has: `ref` goes on the element that holds it, and it lays itself out `width` wide. */
export function useChartRoom() {
  const zoom = useChartZoom();
  const [ref, measured] = useMeasuredWidth(UNMEASURED);
  return { ref, zoom, width: Math.floor(measured / zoom) };
}

/** What goes on the `<svg>` of a chart laid out at `width` by `height`. */
export const chartFrame = (zoom: number, width: number, height: number) => ({
  width: width * zoom,
  height: height * zoom,
  viewBox: `0 0 ${width} ${height}`,
});
