import { useCallback, useState, useSyncExternalStore } from 'react';
import { layoutOf, screenOf } from './screen';
import type { Layout, Screen } from './screen';
import type { Area } from './windows';

const NO_POINTER = '(hover: none)';

function subscribe(onChange: () => void) {
  const pointer = window.matchMedia(NO_POINTER);
  window.addEventListener('resize', onChange);
  pointer.addEventListener('change', onChange);
  return () => {
    window.removeEventListener('resize', onChange);
    pointer.removeEventListener('change', onChange);
  };
}

/** For the browser only. */
export const layoutNow = (): Layout => layoutOf({ width: window.innerWidth, height: window.innerHeight, touch: window.matchMedia(NO_POINTER).matches });

/** How the desktop is laid out, and the room its windows have: `null` until what `ref` is on has been measured. */
export function useScreen(): { layout: Layout; screen: Screen | null; ref: (area: HTMLElement | null) => (() => void) | undefined } {
  const layout = useSyncExternalStore(subscribe, layoutNow, () => 'desktop' as const);
  const [area, setArea] = useState<Area | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return undefined;
    const measure = () => setArea({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  return { layout, screen: area && screenOf(layout, area), ref };
}
