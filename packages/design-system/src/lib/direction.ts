/**
 * Whether text runs right to left at an element. Read when a key or a pointer
 * needs it, because the direction can come from any ancestor.
 */
export const isRtl = (element: Element): boolean => getComputedStyle(element).direction === 'rtl';

const OTHER: Record<string, string> = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };

/**
 * The key a handler acts on, written for left to right: `ArrowRight` is the
 * way the text runs, and `ArrowLeft` is back. Right to left the two arrows
 * change places, so a tab strip, a tree or a calendar steps the way it is drawn.
 * A chart, code, a log or a diff is pinned `dir="ltr"` and reads `event.key`.
 */
export const inlineKey = (event: { key: string; currentTarget: Element }): string =>
  (isRtl(event.currentTarget) && OTHER[event.key]) || event.key;
