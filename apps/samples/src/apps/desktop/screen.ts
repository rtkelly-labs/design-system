import type { Area } from './windows.ts';

/**
 * The three ways the desktop is laid out, and the one place that says which.
 *
 * `desktop` has windows, and a dock that makes way for them. `tablet` has them
 * too, but wholly on the screen and above the dock, because a finger cannot
 * point at an edge to bring it back. `phone` is a page of an
 * app shell: one app, and a menu with the others in it.
 *
 * The windows themselves do not know: nothing is lost when a screen is turned.
 */
export type Layout = 'phone' | 'tablet' | 'desktop';

/** What there is for windows, and how they are laid out in it. */
export interface Screen extends Area {
  layout: Layout;
}

/** `touch` is a screen with nothing to point with. */
export function layoutOf({ width, height, touch }: Area & { touch: boolean }): Layout {
  // The second is a phone on its side. A tablet is wider, with its keyboard up too.
  if (width < 768 || (touch && width < 1000 && height < 480)) return 'phone';
  return touch || width < 1024 ? 'tablet' : 'desktop';
}

/** The height of the dock with the room under it. */
const DOCK = 80;
/** The height of the bar over the windows. */
export const BAR = 56;

/** Where the dock stays, windows have what is above it. */
export const screenOf = (layout: Layout, { width, height }: Area): Screen => (
  { layout, width, height: layout === 'tablet' ? Math.max(1, height - DOCK) : height }
);

/** Whether what is side by side on a wide screen is one above another. */
export const isUpright = ({ width, height }: Area) => height > width;
