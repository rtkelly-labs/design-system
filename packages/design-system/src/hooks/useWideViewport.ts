'use client';

import { useSyncExternalStore } from 'react';

// The width at which a sidebar stops being off-canvas and stays on the page.
// Tailwind's `lg` step, written as the same query so the CSS that shows the
// persistent sidebar and the script that suppresses the drawer agree on one
// number — a gap between them would leave a band of widths with both, or
// neither.
const WIDE_QUERY = '(min-width: 64rem)';

function canMatchMedia(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function';
}

function subscribeToWidth(onChange: () => void): () => void {
  if (!canMatchMedia()) return () => {};
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isWide(): boolean {
  return canMatchMedia() && window.matchMedia(WIDE_QUERY).matches;
}

// The server renders narrow: the persistent sidebar is shown by CSS alone, so
// the only thing a narrow first paint decides is that no drawer is open yet.
function isWideOnServer(): boolean {
  return false;
}

/** Whether the viewport is at `lg` or above, where a sidebar is on the page rather than in a drawer. */
export function useWideViewport(): boolean {
  return useSyncExternalStore(subscribeToWidth, isWide, isWideOnServer);
}
