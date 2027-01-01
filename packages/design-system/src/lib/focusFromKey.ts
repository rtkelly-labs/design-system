/**
 * Moves focus because a key was pressed, and says so.
 *
 * Safari draws no focus ring on what a script focuses after a click, though the arrow keys moved
 * it: once a handler has called `preventDefault`, the browser does not count the key. Not for
 * focus that a press of the pointer moves, which shows no ring anywhere.
 */
export function focusFromKey(node: HTMLElement | SVGElement | null | undefined, options?: FocusOptions) {
  node?.focus({ ...options, focusVisible: true });
}
