/**
 * Whether to keep still, for motion a script draws. A class answers the same
 * question with `motion-reduce:`. The page's own setting decides; with none,
 * the system does (ADR 0018).
 */

const QUERY = '(prefers-reduced-motion: reduce)';
const ATTRIBUTE = 'data-a11y-motion';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const chosen = document.documentElement.getAttribute(ATTRIBUTE);
  if (chosen === 'reduced') return true;
  return chosen !== 'full' && Boolean(window.matchMedia?.(QUERY)?.matches);
}

/** Call `onChange` when the answer may have changed. Returns how to stop. */
export function watchReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia?.(QUERY);
  query?.addEventListener?.('change', onChange);
  const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(onChange);
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: [ATTRIBUTE] });
  return () => {
    query?.removeEventListener?.('change', onChange);
    observer?.disconnect();
  };
}
